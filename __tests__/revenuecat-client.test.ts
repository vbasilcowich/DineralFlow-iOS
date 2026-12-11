import Purchases, { INTRO_ELIGIBILITY_STATUS, LOG_LEVEL } from 'react-native-purchases';

import {
  fetchRevenueCatEntitlements,
  fetchRevenueCatOffers,
  listenToRevenueCat,
  purchaseRevenueCatPlan,
  resetRevenueCatClientForTests,
  restoreRevenueCatPurchases,
  showRevenueCatSubscriptionManagement,
} from '@/lib/revenuecat-client';

const purchases = Purchases as unknown as {
  setLogLevel: jest.Mock;
  configure: jest.Mock;
  isConfigured: jest.Mock;
  getCustomerInfo: jest.Mock;
  getOfferings: jest.Mock;
  checkTrialOrIntroductoryPriceEligibility: jest.Mock;
  purchasePackage: jest.Mock;
  restorePurchases: jest.Mock;
  addCustomerInfoUpdateListener: jest.Mock;
  removeCustomerInfoUpdateListener: jest.Mock;
  showManageSubscriptions: jest.Mock;
};

const CONFIG = {
  revenueCatApiKeyIos: 'appl_test_key',
  revenueCatEntitlementId: 'premium',
  revenueCatOfferingId: null,
};

const ANNUAL_ID = 'dineralflow.premium.annual';
const MONTHLY_ID = 'dineralflow.premium.monthly';

function customerInfo(entitlement?: Record<string, unknown>) {
  return {
    requestDate: '2026-12-11T12:00:00Z',
    entitlements: {
      active: entitlement ? { premium: { isActive: true, ...entitlement } } : {},
      all: {},
    },
  };
}

const ACTIVE_ANNUAL = {
  productIdentifier: ANNUAL_ID,
  expirationDate: '2027-12-11T12:00:00Z',
  willRenew: true,
  periodType: 'NORMAL',
};

type IntroPrice = { price: number; periodUnit: string; periodNumberOfUnits: number; cycles: number };

function aPackage(plan: 'annual' | 'monthly', introPrice: IntroPrice | null = null) {
  const annual = plan === 'annual';
  return {
    identifier: annual ? '$rc_annual' : '$rc_monthly',
    packageType: annual ? 'ANNUAL' : 'MONTHLY',
    product: {
      identifier: annual ? ANNUAL_ID : MONTHLY_ID,
      priceString: annual ? '39,99 €' : '4,99 €',
      pricePerMonthString: annual ? '3,33 €' : '4,99 €',
      introPrice,
    },
  };
}

const FREE_WEEK: IntroPrice = { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7, cycles: 1 };

function offering(annualIntro: IntroPrice | null = FREE_WEEK) {
  const annual = aPackage('annual', annualIntro);
  const monthly = aPackage('monthly');
  return { identifier: 'default', annual, monthly, availablePackages: [annual, monthly] };
}

function eligibility(annual: number, monthly: number = INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) {
  return { [ANNUAL_ID]: { status: annual }, [MONTHLY_ID]: { status: monthly } };
}

describe('revenuecat client', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetRevenueCatClientForTests();
    purchases.isConfigured.mockResolvedValue(true);
    purchases.getCustomerInfo.mockResolvedValue(customerInfo());
    purchases.getOfferings.mockResolvedValue({ all: {}, current: offering() });
    purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue(
      eligibility(INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE),
    );
    purchases.restorePurchases.mockResolvedValue(customerInfo());
    purchases.showManageSubscriptions.mockResolvedValue(undefined);
  });

  describe('set-up', () => {
    it('configures the SDK once, as an anonymous customer', async () => {
      await fetchRevenueCatEntitlements(CONFIG);
      await fetchRevenueCatEntitlements(CONFIG);
      await restoreRevenueCatPurchases(CONFIG);

      expect(purchases.configure).toHaveBeenCalledTimes(1);
      // No app user id: there are no accounts to tie a purchase to.
      expect(purchases.configure).toHaveBeenCalledWith({ apiKey: 'appl_test_key' });
      expect(purchases.setLogLevel).toHaveBeenCalledWith(LOG_LEVEL.INFO);
    });

    it('configures again if the SDK lost its configuration', async () => {
      await fetchRevenueCatEntitlements(CONFIG);
      purchases.isConfigured.mockResolvedValue(false);
      await fetchRevenueCatEntitlements(CONFIG);

      expect(purchases.configure).toHaveBeenCalledTimes(2);
    });

    it('refuses to work without an API key or an entitlement', async () => {
      await expect(fetchRevenueCatEntitlements({ ...CONFIG, revenueCatApiKeyIos: null })).rejects.toThrow(
        'revenuecat_api_key_missing',
      );
      expect(purchases.configure).not.toHaveBeenCalled();

      await expect(fetchRevenueCatEntitlements({ ...CONFIG, revenueCatEntitlementId: null })).rejects.toThrow(
        'revenuecat_entitlement_id_missing',
      );
    });
  });

  describe('entitlements', () => {
    it('reads a customer without a subscription as free', async () => {
      expect(await fetchRevenueCatEntitlements(CONFIG)).toEqual({
        tier: 'free',
        plan: null,
        source: 'default',
        updatedAt: '2026-12-11T12:00:00Z',
        expiresAt: null,
        willRenew: null,
        inTrial: false,
      });
    });

    it('reads an active entitlement with its plan, end date and renewal', async () => {
      purchases.getCustomerInfo.mockResolvedValue(customerInfo(ACTIVE_ANNUAL));

      expect(await fetchRevenueCatEntitlements(CONFIG)).toEqual({
        tier: 'premium',
        plan: 'annual',
        source: 'store',
        updatedAt: '2026-12-11T12:00:00Z',
        expiresAt: '2027-12-11T12:00:00Z',
        willRenew: true,
        inTrial: false,
      });
    });

    it('recognises a free trial and a subscription that will not renew', async () => {
      purchases.getCustomerInfo.mockResolvedValue(
        customerInfo({ ...ACTIVE_ANNUAL, periodType: 'TRIAL', willRenew: false }),
      );

      expect(await fetchRevenueCatEntitlements(CONFIG)).toMatchObject({
        tier: 'premium',
        inTrial: true,
        willRenew: false,
      });
    });

    it('ignores entitlements other than the configured one', async () => {
      purchases.getCustomerInfo.mockResolvedValue({
        requestDate: '2026-12-11T12:00:00Z',
        entitlements: { active: { other: { isActive: true, ...ACTIVE_ANNUAL } }, all: {} },
      });

      expect((await fetchRevenueCatEntitlements(CONFIG)).tier).toBe('free');
    });

    it('tells the plan from the product name until the offering is known', async () => {
      purchases.getCustomerInfo.mockResolvedValue(
        customerInfo({ ...ACTIVE_ANNUAL, productIdentifier: 'com.example.pro_monthly' }),
      );
      expect((await fetchRevenueCatEntitlements(CONFIG)).plan).toBe('monthly');

      purchases.getCustomerInfo.mockResolvedValue(
        customerInfo({ ...ACTIVE_ANNUAL, productIdentifier: 'com.example.pro_yearly' }),
      );
      expect((await fetchRevenueCatEntitlements(CONFIG)).plan).toBe('annual');

      purchases.getCustomerInfo.mockResolvedValue(
        customerInfo({ ...ACTIVE_ANNUAL, productIdentifier: 'com.example.pro' }),
      );
      expect(await fetchRevenueCatEntitlements(CONFIG)).toMatchObject({ tier: 'premium', plan: null });
    });

    it('learns which plan a product is from the offering', async () => {
      const annual = { ...aPackage('annual'), product: { ...aPackage('annual').product, identifier: 'sku_a1' } };
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: { identifier: 'default', annual, monthly: null, availablePackages: [annual] },
      });
      await fetchRevenueCatOffers(CONFIG);

      purchases.getCustomerInfo.mockResolvedValue(customerInfo({ ...ACTIVE_ANNUAL, productIdentifier: 'sku_a1' }));
      expect((await fetchRevenueCatEntitlements(CONFIG)).plan).toBe('annual');
    });
  });

  describe('offers', () => {
    it('shows the prices exactly as the App Store formats them', async () => {
      const offers = await fetchRevenueCatOffers(CONFIG);

      expect(offers).toEqual([
        {
          plan: 'annual',
          productId: ANNUAL_ID,
          priceString: '39,99 €',
          pricePerMonthString: '3,33 €',
          trial: { count: 7, unit: 'day' },
          isSample: false,
        },
        {
          plan: 'monthly',
          productId: MONTHLY_ID,
          priceString: '4,99 €',
          pricePerMonthString: null,
          trial: null,
          isSample: false,
        },
      ]);
      expect(purchases.checkTrialOrIntroductoryPriceEligibility).toHaveBeenCalledWith([ANNUAL_ID, MONTHLY_ID]);
    });

    it('announces no trial to a customer who has already used it', async () => {
      purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue(
        eligibility(INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE),
      );

      const [annual] = await fetchRevenueCatOffers(CONFIG);

      expect(annual.trial).toBeNull();
      expect(annual.priceString).toBe('39,99 €');
    });

    it('announces no trial when eligibility is unknown or cannot be checked', async () => {
      purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue(
        eligibility(INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_UNKNOWN),
      );
      expect((await fetchRevenueCatOffers(CONFIG))[0].trial).toBeNull();

      purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({});
      expect((await fetchRevenueCatOffers(CONFIG))[0].trial).toBeNull();

      purchases.checkTrialOrIntroductoryPriceEligibility.mockRejectedValue(new Error('store offline'));
      const offers = await fetchRevenueCatOffers(CONFIG);
      expect(offers[0].trial).toBeNull();
      expect(offers).toHaveLength(2);
    });

    it('does not present a paid introductory price as a free trial', async () => {
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: offering({ price: 9.99, periodUnit: 'MONTH', periodNumberOfUnits: 1, cycles: 3 }),
      });

      expect((await fetchRevenueCatOffers(CONFIG))[0].trial).toBeNull();
    });

    it('states the length of the trial in the unit the store uses', async () => {
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: offering({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 2, cycles: 1 }),
      });
      expect((await fetchRevenueCatOffers(CONFIG))[0].trial).toEqual({ count: 2, unit: 'week' });

      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: offering({ price: 0, periodUnit: 'FORTNIGHT', periodNumberOfUnits: 1, cycles: 1 }),
      });
      expect((await fetchRevenueCatOffers(CONFIG))[0].trial).toBeNull();
    });

    it('uses the named offering when one is configured and the current one otherwise', async () => {
      const promo = { ...offering(null), identifier: 'promo' };
      promo.annual.product.priceString = '29,99 €';
      purchases.getOfferings.mockResolvedValue({ all: { promo }, current: offering() });

      const fromPromo = await fetchRevenueCatOffers({ ...CONFIG, revenueCatOfferingId: 'promo' });
      expect(fromPromo[0].priceString).toBe('29,99 €');

      const fromMissing = await fetchRevenueCatOffers({ ...CONFIG, revenueCatOfferingId: 'gone' });
      expect(fromMissing[0].priceString).toBe('39,99 €');
    });

    it('finds the plans by package type when the offering has custom packages', async () => {
      const annual = aPackage('annual');
      const monthly = aPackage('monthly');
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: { identifier: 'default', annual: null, monthly: null, availablePackages: [monthly, annual] },
      });

      expect((await fetchRevenueCatOffers(CONFIG)).map((offer) => offer.plan)).toEqual(['annual', 'monthly']);
    });

    it('lists only the plans the offering has', async () => {
      const monthly = aPackage('monthly');
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: { identifier: 'default', annual: null, monthly, availablePackages: [monthly] },
      });

      expect((await fetchRevenueCatOffers(CONFIG)).map((offer) => offer.plan)).toEqual(['monthly']);
    });

    it('reports a missing offering', async () => {
      purchases.getOfferings.mockResolvedValue({ all: {}, current: null });

      await expect(fetchRevenueCatOffers(CONFIG)).rejects.toThrow('offering_not_found');
    });
  });

  describe('purchase and restore', () => {
    it('buys the package of the chosen plan and returns the new state', async () => {
      purchases.purchasePackage.mockResolvedValue({
        customerInfo: customerInfo({ ...ACTIVE_ANNUAL, periodType: 'TRIAL' }),
        productIdentifier: ANNUAL_ID,
      });

      const entitlements = await purchaseRevenueCatPlan(CONFIG, 'annual');

      expect(purchases.purchasePackage).toHaveBeenCalledTimes(1);
      expect(purchases.purchasePackage.mock.calls[0][0].product.identifier).toBe(ANNUAL_ID);
      expect(entitlements).toMatchObject({ tier: 'premium', plan: 'annual', source: 'store', inTrial: true });
    });

    it('reports a plan the offering does not have without opening the purchase sheet', async () => {
      const monthly = aPackage('monthly');
      purchases.getOfferings.mockResolvedValue({
        all: {},
        current: { identifier: 'default', annual: null, monthly, availablePackages: [monthly] },
      });

      await expect(purchaseRevenueCatPlan(CONFIG, 'annual')).rejects.toThrow('product_unavailable');
      expect(purchases.purchasePackage).not.toHaveBeenCalled();
    });

    it('turns the SDK errors into the codes the paywall explains', async () => {
      const codes = Purchases.PURCHASES_ERROR_CODE;
      const cases: [Record<string, unknown>, string][] = [
        [{ code: codes.PURCHASE_CANCELLED_ERROR, userCancelled: true }, 'purchase_cancelled'],
        [{ userCancelled: true }, 'purchase_cancelled'],
        [{ code: codes.NETWORK_ERROR }, 'network_error'],
        [{ code: codes.OFFLINE_CONNECTION_ERROR }, 'network_error'],
        [{ code: codes.PAYMENT_PENDING_ERROR }, 'payment_pending'],
        [{ code: codes.PURCHASE_NOT_ALLOWED_ERROR }, 'purchase_not_allowed'],
        [{ code: codes.PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR }, 'product_unavailable'],
        [{ code: codes.STORE_PROBLEM_ERROR }, 'store_problem'],
        [{ code: '999', message: 'Something new went wrong.' }, 'billing_failed'],
      ];

      for (const [error, expected] of cases) {
        purchases.purchasePackage.mockRejectedValueOnce(Object.assign(new Error('The SDK said no.'), error));
        await expect(purchaseRevenueCatPlan(CONFIG, 'monthly')).rejects.toThrow(expected);
      }

      purchases.purchasePackage.mockRejectedValueOnce('not even an error');
      await expect(purchaseRevenueCatPlan(CONFIG, 'monthly')).rejects.toThrow('billing_failed');
    });

    it('restores the purchases of the Apple account', async () => {
      purchases.restorePurchases.mockResolvedValue(customerInfo(ACTIVE_ANNUAL));
      expect(await restoreRevenueCatPurchases(CONFIG)).toMatchObject({ tier: 'premium', plan: 'annual' });

      purchases.restorePurchases.mockResolvedValue(customerInfo());
      expect((await restoreRevenueCatPurchases(CONFIG)).tier).toBe('free');

      purchases.restorePurchases.mockRejectedValue(
        Object.assign(new Error('offline'), { code: Purchases.PURCHASES_ERROR_CODE.NETWORK_ERROR }),
      );
      await expect(restoreRevenueCatPurchases(CONFIG)).rejects.toThrow('network_error');
    });

    it('opens the subscription sheet of the App Store', async () => {
      await showRevenueCatSubscriptionManagement();
      expect(purchases.showManageSubscriptions).toHaveBeenCalledTimes(1);

      purchases.showManageSubscriptions.mockRejectedValue(new Error('No window scene.'));
      await expect(showRevenueCatSubscriptionManagement()).rejects.toThrow('billing_failed');
    });
  });

  describe('updates from the store', () => {
    it('passes on changes while it listens and stops when asked', async () => {
      const onChange = jest.fn();
      const stop = listenToRevenueCat(CONFIG, onChange);
      await Promise.resolve();
      await new Promise((resolve) => setImmediate(resolve));

      expect(purchases.addCustomerInfoUpdateListener).toHaveBeenCalledTimes(1);
      const listener = purchases.addCustomerInfoUpdateListener.mock.calls[0][0];

      listener(customerInfo(ACTIVE_ANNUAL));
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tier: 'premium', plan: 'annual' }));

      listener(customerInfo());
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tier: 'free' }));

      // An update that cannot be read changes nothing.
      listener({ entitlements: null });
      expect(onChange).toHaveBeenCalledTimes(2);

      stop();
      expect(purchases.removeCustomerInfoUpdateListener).toHaveBeenCalledWith(listener);
    });

    it('never starts listening if it was stopped before the SDK was ready', async () => {
      const stop = listenToRevenueCat(CONFIG, jest.fn());
      stop();
      await new Promise((resolve) => setImmediate(resolve));

      expect(purchases.addCustomerInfoUpdateListener).not.toHaveBeenCalled();
    });

    it('does not fail when billing is not configured', async () => {
      const stop = listenToRevenueCat({ ...CONFIG, revenueCatApiKeyIos: null }, jest.fn());
      await new Promise((resolve) => setImmediate(resolve));

      expect(purchases.addCustomerInfoUpdateListener).not.toHaveBeenCalled();
      expect(() => stop()).not.toThrow();
    });
  });
});
