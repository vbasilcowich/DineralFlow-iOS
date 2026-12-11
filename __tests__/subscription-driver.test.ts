import type { BillingConfig, BillingState } from '@/lib/billing-config';
import {
  createFreeEntitlements,
  createPremiumEntitlements,
  type Entitlements,
} from '@/lib/monetization';
import * as revenueCat from '@/lib/revenuecat-client';
import {
  createMockSubscriptionDriver,
  createRevenueCatSubscriptionDriver,
  createSubscriptionDriver,
  createUnavailableSubscriptionDriver,
  type EntitlementsCache,
} from '@/lib/subscription-driver';

import { STORE_OFFERS } from './support/harness';

jest.mock('@/lib/revenuecat-client', () => ({
  fetchRevenueCatEntitlements: jest.fn(),
  fetchRevenueCatOffers: jest.fn(),
  purchaseRevenueCatPlan: jest.fn(),
  restoreRevenueCatPurchases: jest.fn(),
  listenToRevenueCat: jest.fn(),
  showRevenueCatSubscriptionManagement: jest.fn(),
}));

const client = revenueCat as jest.Mocked<typeof revenueCat>;

const MOCK_BILLING: BillingState = { provider: 'mock', status: 'mock', canPurchase: true };
const READY_BILLING: BillingState = { provider: 'revenuecat', status: 'ready', canPurchase: true };

const CONFIG: BillingConfig = {
  provider: 'revenuecat',
  isDevelopmentBuild: false,
  executionEnvironment: 'bare',
  revenueCatApiKeyIos: 'appl_test_key',
  revenueCatEntitlementId: 'premium',
  revenueCatOfferingId: null,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function storeEntitlements(expiresInMs: number): Entitlements {
  return createPremiumEntitlements({
    plan: 'annual',
    source: 'store',
    expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
    willRenew: true,
  });
}

// A cache held in memory, as a test double for the one on the device.
function createMemoryCache(initial: Entitlements | null = null) {
  let stored = initial;
  const cache: EntitlementsCache = {
    read: jest.fn(async () => stored),
    write: jest.fn(async (entitlements: Entitlements) => {
      stored = entitlements;
    }),
    clear: jest.fn(async () => {
      stored = null;
    }),
  };
  return { cache, peek: () => stored };
}

describe('subscription drivers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('development mock', () => {
    it('starts free and remembers a test purchase', async () => {
      const { cache, peek } = createMemoryCache();
      const driver = createMockSubscriptionDriver(cache, MOCK_BILLING);

      expect((await driver.hydrate()).tier).toBe('free');

      const bought = await driver.purchase('annual');
      expect(bought).toMatchObject({ tier: 'premium', plan: 'annual', source: 'mock', expiresAt: null });
      expect(peek()).toEqual(bought);
      expect(await driver.hydrate()).toEqual(bought);
      expect(await driver.restore()).toEqual(bought);
    });

    it('goes back to free on request', async () => {
      const { cache, peek } = createMemoryCache();
      const driver = createMockSubscriptionDriver(cache, MOCK_BILLING);
      await driver.purchase('monthly');

      expect((await driver.resetToFree?.())?.tier).toBe('free');
      expect(peek()).toBeNull();
      expect((await driver.hydrate()).tier).toBe('free');
      expect((await driver.restore()).tier).toBe('free');
    });

    it('marks its prices as examples and formats them for the language', async () => {
      const driver = createMockSubscriptionDriver(createMemoryCache().cache, MOCK_BILLING);

      const spanish = await driver.loadOffers('es');
      expect(spanish.map((offer) => offer.plan)).toEqual(['annual', 'monthly']);
      expect(spanish.every((offer) => offer.isSample)).toBe(true);
      expect(spanish[0].priceString).toMatch(/^39,99\s€$/);
      expect(spanish[0].pricePerMonthString).toMatch(/^3,33\s€$/);
      expect(spanish[0].trial).toEqual({ count: 7, unit: 'day' });
      expect(spanish[1].priceString).toMatch(/^4,99\s€$/);
      expect(spanish[1].pricePerMonthString).toBeNull();
      expect(spanish[1].trial).toBeNull();

      const english = await driver.loadOffers('en');
      expect(english[0].priceString).toBe('€39.99');
      expect(english[1].priceString).toBe('€4.99');
    });

    it('does not take a real subscription left in the cache for its own', async () => {
      const { cache } = createMemoryCache(storeEntitlements(30 * DAY_MS));
      const driver = createMockSubscriptionDriver(cache, MOCK_BILLING);

      expect((await driver.hydrate()).tier).toBe('free');
    });

    it('works even when the device storage does not', async () => {
      const cache: EntitlementsCache = {
        read: jest.fn(async () => {
          throw new Error('unavailable');
        }),
        write: jest.fn(async () => {
          throw new Error('unavailable');
        }),
        clear: jest.fn(async () => {
          throw new Error('unavailable');
        }),
      };
      const driver = createMockSubscriptionDriver(cache, MOCK_BILLING);

      expect((await driver.hydrate()).tier).toBe('free');
      expect((await driver.purchase('annual')).tier).toBe('premium');
      expect((await driver.resetToFree?.())?.tier).toBe('free');
    });

    it('has no store to listen to and no subscription sheet to open', () => {
      const driver = createMockSubscriptionDriver(createMemoryCache().cache, MOCK_BILLING);

      expect(driver.manageSubscription).toBeNull();
      expect(() => driver.listen(jest.fn())()).not.toThrow();
    });
  });

  describe('without billing', () => {
    const billing: BillingState = { provider: 'mock', status: 'missing_configuration', canPurchase: false };

    it('keeps everyone on the free tier and sells nothing', async () => {
      const driver = createUnavailableSubscriptionDriver(billing);

      expect((await driver.hydrate()).tier).toBe('free');
      await expect(driver.loadOffers('es')).rejects.toThrow('billing_unavailable');
      await expect(driver.purchase('annual')).rejects.toThrow('billing_unavailable');
      await expect(driver.restore()).rejects.toThrow('billing_unavailable');
      expect(driver.manageSubscription).toBeNull();
      expect(driver.resetToFree).toBeNull();
    });
  });

  describe('revenuecat', () => {
    it('asks the store and keeps its answer for the next launch', async () => {
      const fromStore = storeEntitlements(30 * DAY_MS);
      client.fetchRevenueCatEntitlements.mockResolvedValue(fromStore);
      const { cache, peek } = createMemoryCache();
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);

      expect(await driver.hydrate()).toEqual(fromStore);
      expect(client.fetchRevenueCatEntitlements).toHaveBeenCalledWith(CONFIG);
      expect(peek()).toEqual(fromStore);
    });

    it('replaces a stored subscription when the store says it is over', async () => {
      const free = createFreeEntitlements();
      client.fetchRevenueCatEntitlements.mockResolvedValue(free);
      const { cache, peek } = createMemoryCache(storeEntitlements(30 * DAY_MS));
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);

      expect(await driver.hydrate()).toEqual(free);
      expect(peek()).toEqual(free);
    });

    it('trusts a stored subscription while offline, but only until its paid period ends', async () => {
      client.fetchRevenueCatEntitlements.mockRejectedValue(new Error('network_error'));

      const current = storeEntitlements(3 * DAY_MS);
      const withCurrent = createRevenueCatSubscriptionDriver(createMemoryCache(current).cache, CONFIG, READY_BILLING);
      expect(await withCurrent.hydrate()).toEqual(current);

      const expired = storeEntitlements(-1000);
      const withExpired = createRevenueCatSubscriptionDriver(createMemoryCache(expired).cache, CONFIG, READY_BILLING);
      expect((await withExpired.hydrate()).tier).toBe('free');
    });

    it('never turns a development test purchase into real access', async () => {
      client.fetchRevenueCatEntitlements.mockRejectedValue(new Error('network_error'));
      const mockPurchase = createPremiumEntitlements({ plan: 'annual', source: 'mock' });
      const driver = createRevenueCatSubscriptionDriver(createMemoryCache(mockPurchase).cache, CONFIG, READY_BILLING);

      expect((await driver.hydrate()).tier).toBe('free');
    });

    it('answers free when both the store and the storage fail', async () => {
      client.fetchRevenueCatEntitlements.mockRejectedValue(new Error('network_error'));
      const cache: EntitlementsCache = {
        read: jest.fn(async () => {
          throw new Error('unavailable');
        }),
        write: jest.fn(async () => {}),
        clear: jest.fn(async () => {}),
      };
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);

      expect((await driver.hydrate()).tier).toBe('free');
    });

    it('loads the prices from the store', async () => {
      client.fetchRevenueCatOffers.mockResolvedValue(STORE_OFFERS);
      const driver = createRevenueCatSubscriptionDriver(createMemoryCache().cache, CONFIG, READY_BILLING);

      expect(await driver.loadOffers('es')).toBe(STORE_OFFERS);
      expect(client.fetchRevenueCatOffers).toHaveBeenCalledWith(CONFIG);
    });

    it('stores the result of a purchase and of a restore', async () => {
      const bought = storeEntitlements(365 * DAY_MS);
      client.purchaseRevenueCatPlan.mockResolvedValue(bought);
      client.restoreRevenueCatPurchases.mockResolvedValue(bought);
      const { cache, peek } = createMemoryCache();
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);

      expect(await driver.purchase('annual')).toEqual(bought);
      expect(client.purchaseRevenueCatPlan).toHaveBeenCalledWith(CONFIG, 'annual');
      expect(peek()).toEqual(bought);

      await cache.clear();
      expect(await driver.restore()).toEqual(bought);
      expect(peek()).toEqual(bought);
    });

    it('lets a failed purchase fail without touching what is stored', async () => {
      client.purchaseRevenueCatPlan.mockRejectedValue(new Error('purchase_cancelled'));
      const { cache } = createMemoryCache();
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);

      await expect(driver.purchase('monthly')).rejects.toThrow('purchase_cancelled');
      expect(cache.write).not.toHaveBeenCalled();
    });

    it('stores and passes on the changes the store reports', () => {
      const stop = jest.fn();
      client.listenToRevenueCat.mockReturnValue(stop);
      const { cache, peek } = createMemoryCache();
      const driver = createRevenueCatSubscriptionDriver(cache, CONFIG, READY_BILLING);
      const onChange = jest.fn();

      const stopListening = driver.listen(onChange);
      const report = client.listenToRevenueCat.mock.calls[0][1];
      const renewed = storeEntitlements(365 * DAY_MS);
      report(renewed);

      expect(onChange).toHaveBeenCalledWith(renewed);
      expect(peek()).toEqual(renewed);

      stopListening();
      expect(stop).toHaveBeenCalledTimes(1);
    });

    it('opens the subscription sheet and cannot be reset to free by hand', () => {
      const driver = createRevenueCatSubscriptionDriver(createMemoryCache().cache, CONFIG, READY_BILLING);

      expect(driver.manageSubscription).toBe(client.showRevenueCatSubscriptionManagement);
      expect(driver.resetToFree).toBeNull();
    });
  });

  describe('choice of driver', () => {
    const cache = createMemoryCache().cache;

    it('uses the mock in a development build', async () => {
      const driver = createSubscriptionDriver(cache, { ...CONFIG, provider: 'mock', isDevelopmentBuild: true });

      expect(driver.billing).toEqual(MOCK_BILLING);
      expect((await driver.purchase('annual')).source).toBe('mock');
    });

    it('sells nothing in a release build that still has the mock selected', async () => {
      const driver = createSubscriptionDriver(cache, { ...CONFIG, provider: 'mock', isDevelopmentBuild: false });

      expect(driver.billing.canPurchase).toBe(false);
      await expect(driver.purchase('annual')).rejects.toThrow('billing_unavailable');
      expect((await driver.hydrate()).tier).toBe('free');
    });

    it('sells nothing when RevenueCat is selected without its keys or inside Expo Go', async () => {
      const withoutKey = createSubscriptionDriver(cache, { ...CONFIG, revenueCatApiKeyIos: null });
      expect(withoutKey.billing.status).toBe('missing_configuration');
      await expect(withoutKey.purchase('annual')).rejects.toThrow('billing_unavailable');

      const inExpoGo = createSubscriptionDriver(cache, { ...CONFIG, executionEnvironment: 'storeClient' });
      expect(inExpoGo.billing.status).toBe('requires_native_build');
      await expect(inExpoGo.loadOffers('en')).rejects.toThrow('billing_unavailable');
    });

    it('uses RevenueCat when it is fully configured', async () => {
      client.fetchRevenueCatEntitlements.mockResolvedValue(createFreeEntitlements());
      const driver = createSubscriptionDriver(cache, CONFIG);

      expect(driver.billing).toEqual(READY_BILLING);
      await driver.hydrate();
      expect(client.fetchRevenueCatEntitlements).toHaveBeenCalledWith(CONFIG);
    });
  });
});
