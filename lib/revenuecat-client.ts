import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  LOG_LEVEL,
  PACKAGE_TYPE,
  type CustomerInfo,
  type PurchasesError,
  type PurchasesOffering,
  type PurchasesPackage,
} from 'react-native-purchases';

import type { BillingConfig } from '@/lib/billing-config';
import {
  createFreeEntitlements,
  createPremiumEntitlements,
  type Entitlements,
  type PlanOffer,
  type SubscriptionPlan,
  type TrialUnit,
} from '@/lib/monetization';

// Everything the app asks of RevenueCat. The SDK is configured without an app
// user id, so each install is an anonymous customer: there are no accounts,
// and "restore purchases" brings the subscription back on a new device.

type RevenueCatConfig = Pick<
  BillingConfig,
  'revenueCatApiKeyIos' | 'revenueCatEntitlementId' | 'revenueCatOfferingId'
>;

const PLANS: SubscriptionPlan[] = ['annual', 'monthly'];

let configuredApiKey: string | null = null;
// Which plan each store product belongs to, learned from the offering.
const planByProductId = new Map<string, SubscriptionPlan>();

function requireConfigValue(value: string | null, label: string): string {
  if (!value) {
    throw new Error(`revenuecat_${label}_missing`);
  }
  return value;
}

async function ensureConfigured(config: RevenueCatConfig): Promise<void> {
  const apiKey = requireConfigValue(config.revenueCatApiKeyIos, 'api_key');
  if (configuredApiKey === apiKey && (await Purchases.isConfigured().catch(() => false))) {
    return;
  }

  await Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.INFO : LOG_LEVEL.WARN).catch(() => {});
  Purchases.configure({ apiKey });
  configuredApiKey = apiKey;
}

function planFromProductId(productId: string | null | undefined): SubscriptionPlan | null {
  if (!productId) {
    return null;
  }

  const known = planByProductId.get(productId);
  if (known) {
    return known;
  }

  // Before the offering has been loaded, fall back to the product's name.
  const normalized = productId.toLowerCase();
  if (normalized.includes('year') || normalized.includes('annual')) {
    return 'annual';
  }
  return normalized.includes('month') ? 'monthly' : null;
}

function toEntitlements(customerInfo: CustomerInfo, config: RevenueCatConfig): Entitlements {
  const entitlementId = requireConfigValue(config.revenueCatEntitlementId, 'entitlement_id');
  const entitlement = customerInfo.entitlements.active[entitlementId] ?? null;
  const updatedAt = customerInfo.requestDate ?? new Date().toISOString();

  if (!entitlement?.isActive) {
    return createFreeEntitlements(updatedAt);
  }

  return createPremiumEntitlements({
    plan: planFromProductId(entitlement.productIdentifier),
    source: 'store',
    updatedAt,
    expiresAt: entitlement.expirationDate ?? null,
    willRenew: entitlement.willRenew,
    inTrial: entitlement.periodType === 'TRIAL',
  });
}

async function getOffering(config: RevenueCatConfig): Promise<PurchasesOffering> {
  await ensureConfigured(config);

  const offerings = await Purchases.getOfferings();
  const offering =
    (config.revenueCatOfferingId ? offerings.all[config.revenueCatOfferingId] : null) ?? offerings.current;

  if (!offering) {
    throw new Error('offering_not_found');
  }
  return offering;
}

function getPackage(offering: PurchasesOffering, plan: SubscriptionPlan): PurchasesPackage | null {
  const packageType = plan === 'annual' ? PACKAGE_TYPE.ANNUAL : PACKAGE_TYPE.MONTHLY;
  return (
    (plan === 'annual' ? offering.annual : offering.monthly) ??
    offering.availablePackages.find((candidate) => candidate.packageType === packageType) ??
    null
  );
}

const TRIAL_UNITS: Record<string, TrialUnit> = { DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' };

function toOffer(plan: SubscriptionPlan, aPackage: PurchasesPackage, trialEligible: boolean): PlanOffer {
  const { product } = aPackage;
  const intro = product.introPrice;
  const unit = intro ? TRIAL_UNITS[intro.periodUnit] : undefined;
  // A trial is an introductory price of zero. Paid introductory prices are
  // not announced: the purchase sheet shows them and the plan keeps its
  // regular price here.
  const hasFreeTrial = Boolean(intro && intro.price === 0 && unit && intro.periodNumberOfUnits > 0);

  return {
    plan,
    productId: product.identifier,
    priceString: product.priceString,
    pricePerMonthString: plan === 'annual' ? product.pricePerMonthString ?? null : null,
    trial:
      trialEligible && hasFreeTrial && intro && unit
        ? { count: intro.periodNumberOfUnits * Math.max(1, intro.cycles), unit }
        : null,
    isSample: false,
  };
}

function toErrorCode(error: unknown): string {
  const purchasesError = error as Partial<PurchasesError> | undefined;
  const code = purchasesError?.code;
  const codes = Purchases.PURCHASES_ERROR_CODE;

  if (purchasesError?.userCancelled || code === codes.PURCHASE_CANCELLED_ERROR) {
    return 'purchase_cancelled';
  }
  if (code === codes.NETWORK_ERROR || code === codes.OFFLINE_CONNECTION_ERROR) {
    return 'network_error';
  }
  if (code === codes.PAYMENT_PENDING_ERROR) {
    return 'payment_pending';
  }
  if (code === codes.PURCHASE_NOT_ALLOWED_ERROR) {
    return 'purchase_not_allowed';
  }
  if (code === codes.PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR) {
    return 'product_unavailable';
  }
  if (code === codes.STORE_PROBLEM_ERROR) {
    return 'store_problem';
  }

  // Codes raised by this file (`offering_not_found`, ...) pass through.
  if (error instanceof Error && /^[a-z_]+$/.test(error.message)) {
    return error.message;
  }
  return 'billing_failed';
}

async function run<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw new Error(toErrorCode(error));
  }
}

export function fetchRevenueCatEntitlements(config: RevenueCatConfig): Promise<Entitlements> {
  return run(async () => {
    await ensureConfigured(config);
    return toEntitlements(await Purchases.getCustomerInfo(), config);
  });
}

export function fetchRevenueCatOffers(config: RevenueCatConfig): Promise<PlanOffer[]> {
  return run(async () => {
    const offering = await getOffering(config);
    const packages = PLANS.map((plan) => ({ plan, aPackage: getPackage(offering, plan) })).filter(
      (entry): entry is { plan: SubscriptionPlan; aPackage: PurchasesPackage } => entry.aPackage !== null,
    );

    for (const { plan, aPackage } of packages) {
      planByProductId.set(aPackage.product.identifier, plan);
    }

    // When eligibility cannot be confirmed the regular price is shown alone,
    // so nobody is promised a trial the store will not grant.
    const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(
      packages.map(({ aPackage }) => aPackage.product.identifier),
    ).catch(() => null);

    return packages.map(({ plan, aPackage }) =>
      toOffer(
        plan,
        aPackage,
        eligibility?.[aPackage.product.identifier]?.status ===
          INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE,
      ),
    );
  });
}

export function purchaseRevenueCatPlan(config: RevenueCatConfig, plan: SubscriptionPlan): Promise<Entitlements> {
  return run(async () => {
    const aPackage = getPackage(await getOffering(config), plan);
    if (!aPackage) {
      throw new Error('product_unavailable');
    }

    planByProductId.set(aPackage.product.identifier, plan);
    const purchase = await Purchases.purchasePackage(aPackage);
    return toEntitlements(purchase.customerInfo, config);
  });
}

export function restoreRevenueCatPurchases(config: RevenueCatConfig): Promise<Entitlements> {
  return run(async () => {
    await ensureConfigured(config);
    return toEntitlements(await Purchases.restorePurchases(), config);
  });
}

// Renewals, cancellations and refunds reach the app through this listener
// while it is open. Returns the function that stops listening.
export function listenToRevenueCat(
  config: RevenueCatConfig,
  onChange: (entitlements: Entitlements) => void,
): () => void {
  const listener = (customerInfo: CustomerInfo) => {
    try {
      onChange(toEntitlements(customerInfo, config));
    } catch {
      // A malformed update is ignored; the next sync corrects the state.
    }
  };

  let active = true;
  void ensureConfigured(config)
    .then(() => {
      if (active) {
        Purchases.addCustomerInfoUpdateListener(listener);
      }
    })
    .catch(() => {});

  return () => {
    active = false;
    try {
      Purchases.removeCustomerInfoUpdateListener(listener);
    } catch {
      // The SDK was never configured, so there is nothing to remove.
    }
  };
}

// Opens Apple's own sheet to change or cancel the subscription.
export function showRevenueCatSubscriptionManagement(): Promise<void> {
  return run(() => Purchases.showManageSubscriptions());
}

export function resetRevenueCatClientForTests() {
  configuredApiKey = null;
  planByProductId.clear();
}
