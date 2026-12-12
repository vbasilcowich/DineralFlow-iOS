import type { HistoryWindow } from '@/lib/reading-api';

// What a subscription unlocks. There are no accounts: access comes only from
// the App Store subscription of the Apple ID signed in on the device.

export type AccessTier = 'free' | 'premium';
export type SubscriptionPlan = 'monthly' | 'annual';
// 'store' is a real App Store subscription; 'mock' is the development driver.
export type EntitlementSource = 'default' | 'mock' | 'store';

// Only features the app really has. A feature is added here when it ships.
export type PremiumFeature = 'indicator_detail' | 'full_archive';

export const PREMIUM_FEATURES: PremiumFeature[] = ['indicator_detail', 'full_archive'];

export type Entitlements = {
  tier: AccessTier;
  plan: SubscriptionPlan | null;
  source: EntitlementSource;
  updatedAt: string;
  // Store subscriptions only: end of the paid period and whether it renews.
  expiresAt: string | null;
  willRenew: boolean | null;
  inTrial: boolean;
};

export type TrialUnit = 'day' | 'week' | 'month' | 'year';

// One plan as the paywall shows it.
export type PlanOffer = {
  plan: SubscriptionPlan;
  productId: string;
  // Price for the whole period, formatted by the App Store for the customer's
  // storefront. It is shown exactly as received.
  priceString: string;
  // Annual plan only: the same price per month, also formatted by the store.
  pricePerMonthString: string | null;
  // Free trial, present only when the store confirms this customer can use it.
  trial: { count: number; unit: TrialUnit } | null;
  // True for the invented prices of the development driver.
  isSample: boolean;
};

const FREE_HISTORY_WINDOWS: HistoryWindow[] = ['7d'];
const PREMIUM_HISTORY_WINDOWS: HistoryWindow[] = ['7d', '30d', '90d'];

export function createFreeEntitlements(updatedAt = new Date().toISOString()): Entitlements {
  return {
    tier: 'free',
    plan: null,
    source: 'default',
    updatedAt,
    expiresAt: null,
    willRenew: null,
    inTrial: false,
  };
}

export function createPremiumEntitlements(params: {
  plan: SubscriptionPlan | null;
  source: Exclude<EntitlementSource, 'default'>;
  updatedAt?: string;
  expiresAt?: string | null;
  willRenew?: boolean | null;
  inTrial?: boolean;
}): Entitlements {
  return {
    tier: 'premium',
    plan: params.plan,
    source: params.source,
    updatedAt: params.updatedAt ?? new Date().toISOString(),
    expiresAt: params.expiresAt ?? null,
    willRenew: params.willRenew ?? null,
    inTrial: params.inTrial ?? false,
  };
}

// A stored premium state stops counting once its paid period has ended, so a
// copy kept on the phone can never outlive the subscription.
export function isPremiumActive(entitlements: Entitlements, now: number = Date.now()): boolean {
  if (entitlements.tier !== 'premium') {
    return false;
  }
  if (!entitlements.expiresAt) {
    return true;
  }

  const expiresAt = Date.parse(entitlements.expiresAt);
  return Number.isNaN(expiresAt) ? false : expiresAt > now;
}

export function isEntitlements(value: unknown): value is Entitlements {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<Entitlements>;
  return (
    (candidate.tier === 'free' || candidate.tier === 'premium') &&
    (candidate.plan === null || candidate.plan === 'monthly' || candidate.plan === 'annual') &&
    (candidate.source === 'default' || candidate.source === 'mock' || candidate.source === 'store') &&
    typeof candidate.updatedAt === 'string' &&
    (candidate.expiresAt === null || typeof candidate.expiresAt === 'string') &&
    (candidate.willRenew === null || typeof candidate.willRenew === 'boolean') &&
    typeof candidate.inTrial === 'boolean'
  );
}

export function getAllowedHistoryWindows(tier: AccessTier): HistoryWindow[] {
  return tier === 'premium' ? PREMIUM_HISTORY_WINDOWS : FREE_HISTORY_WINDOWS;
}

export function isPremiumFeature(value: unknown): value is PremiumFeature {
  return typeof value === 'string' && PREMIUM_FEATURES.includes(value as PremiumFeature);
}
