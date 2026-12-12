import { getBillingConfig, resolveBillingState, type BillingConfig, type BillingState } from '@/lib/billing-config';
import type { AppLanguage } from '@/lib/language';
import {
  createFreeEntitlements,
  createPremiumEntitlements,
  isPremiumActive,
  type Entitlements,
  type PlanOffer,
  type SubscriptionPlan,
} from '@/lib/monetization';
import {
  fetchRevenueCatEntitlements,
  fetchRevenueCatOffers,
  listenToRevenueCat,
  purchaseRevenueCatPlan,
  restoreRevenueCatPurchases,
  showRevenueCatSubscriptionManagement,
} from '@/lib/revenuecat-client';

// One interface over the three ways a build can be billed: the development
// mock, RevenueCat, or nothing at all when billing is not configured.

export type SubscriptionDriver = {
  billing: BillingState;
  // Current access. Never rejects: on failure it answers with the best state
  // it can still stand behind.
  hydrate: () => Promise<Entitlements>;
  // Plans on sale. Rejects with an error code when prices cannot be loaded.
  loadOffers: (language: AppLanguage) => Promise<PlanOffer[]>;
  purchase: (plan: SubscriptionPlan) => Promise<Entitlements>;
  restore: () => Promise<Entitlements>;
  // Calls back when the store reports a change while the app is open.
  listen: (onChange: (entitlements: Entitlements) => void) => () => void;
  // Apple's subscription sheet. Null when the driver has none to open.
  manageSubscription: (() => Promise<void>) | null;
  // Development only: drop the mock subscription.
  resetToFree: (() => Promise<Entitlements>) | null;
};

export type EntitlementsCache = {
  read: () => Promise<Entitlements | null>;
  write: (entitlements: Entitlements) => Promise<void>;
  clear: () => Promise<void>;
};

const SAMPLE_PRICES: Record<SubscriptionPlan, number> = { monthly: 4.99, annual: 39.99 };
const SAMPLE_TRIAL_DAYS = 7;

function formatSamplePrice(amount: number, language: AppLanguage): string {
  try {
    return new Intl.NumberFormat(language === 'es' ? 'es-ES' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} EUR`;
  }
}

function noListener(): () => void {
  return () => {};
}

export function createMockSubscriptionDriver(cache: EntitlementsCache, billing: BillingState): SubscriptionDriver {
  async function store(entitlements: Entitlements): Promise<Entitlements> {
    await cache.write(entitlements).catch(() => {});
    return entitlements;
  }

  return {
    billing,
    async hydrate() {
      const cached = await cache.read().catch(() => null);
      return cached && cached.source === 'mock' && isPremiumActive(cached) ? cached : createFreeEntitlements();
    },
    async loadOffers(language) {
      return (['annual', 'monthly'] as const).map((plan) => ({
        plan,
        productId: `sample.${plan}`,
        priceString: formatSamplePrice(SAMPLE_PRICES[plan], language),
        pricePerMonthString: plan === 'annual' ? formatSamplePrice(SAMPLE_PRICES.annual / 12, language) : null,
        trial: plan === 'annual' ? { count: SAMPLE_TRIAL_DAYS, unit: 'day' } : null,
        isSample: true,
      }));
    },
    purchase(plan) {
      return store(createPremiumEntitlements({ plan, source: 'mock' }));
    },
    async restore() {
      const cached = await cache.read().catch(() => null);
      return cached && cached.source === 'mock' && isPremiumActive(cached) ? cached : createFreeEntitlements();
    },
    listen: noListener,
    manageSubscription: null,
    async resetToFree() {
      await cache.clear().catch(() => {});
      return createFreeEntitlements();
    },
  };
}

// Billing is not configured in this build: everyone is on the free tier and
// nothing can be bought.
export function createUnavailableSubscriptionDriver(billing: BillingState): SubscriptionDriver {
  return {
    billing,
    async hydrate() {
      return createFreeEntitlements();
    },
    async loadOffers() {
      throw new Error('billing_unavailable');
    },
    async purchase() {
      throw new Error('billing_unavailable');
    },
    async restore() {
      throw new Error('billing_unavailable');
    },
    listen: noListener,
    manageSubscription: null,
    resetToFree: null,
  };
}

export function createRevenueCatSubscriptionDriver(
  cache: EntitlementsCache,
  config: BillingConfig,
  billing: BillingState,
): SubscriptionDriver {
  async function store(entitlements: Entitlements): Promise<Entitlements> {
    await cache.write(entitlements).catch(() => {});
    return entitlements;
  }

  return {
    billing,
    async hydrate() {
      try {
        return await store(await fetchRevenueCatEntitlements(config));
      } catch {
        // The store could not be reached. A stored subscription still counts
        // until the end of the period it was paid for, and no longer.
        const cached = await cache.read().catch(() => null);
        return cached && cached.source === 'store' && isPremiumActive(cached) ? cached : createFreeEntitlements();
      }
    },
    loadOffers() {
      return fetchRevenueCatOffers(config);
    },
    async purchase(plan) {
      return store(await purchaseRevenueCatPlan(config, plan));
    },
    async restore() {
      return store(await restoreRevenueCatPurchases(config));
    },
    listen(onChange) {
      return listenToRevenueCat(config, (entitlements) => {
        void cache.write(entitlements).catch(() => {});
        onChange(entitlements);
      });
    },
    manageSubscription: showRevenueCatSubscriptionManagement,
    resetToFree: null,
  };
}

export function createSubscriptionDriver(
  cache: EntitlementsCache,
  config: BillingConfig = getBillingConfig(),
  billing: BillingState = resolveBillingState(config),
): SubscriptionDriver {
  if (billing.status === 'mock') {
    return createMockSubscriptionDriver(cache, billing);
  }
  if (billing.status === 'ready') {
    return createRevenueCatSubscriptionDriver(cache, config, billing);
  }
  return createUnavailableSubscriptionDriver(billing);
}
