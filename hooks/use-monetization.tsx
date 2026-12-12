import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { BillingProvider, BillingStatus } from '@/lib/billing-config';
import { useLanguage } from '@/lib/language';
import {
  createFreeEntitlements,
  getAllowedHistoryWindows,
  isPremiumActive,
  type AccessTier,
  type Entitlements,
  type PlanOffer,
  type SubscriptionPlan,
} from '@/lib/monetization';
import { clearEntitlementsCache, readEntitlementsCache, writeEntitlementsCache } from '@/lib/monetization-cache';
import type { HistoryWindow } from '@/lib/reading-api';
import { createSubscriptionDriver, type SubscriptionDriver } from '@/lib/subscription-driver';

// What the last purchase or restore ended in, for the paywall to explain.
export type MonetizationNotice =
  | { kind: 'purchased' }
  | { kind: 'restored' }
  | { kind: 'nothing_to_restore' }
  | { kind: 'error'; code: string };

type OffersState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  offers: PlanOffer[];
  errorCode: string | null;
};

type MonetizationContextValue = {
  entitlements: Entitlements;
  accessTier: AccessTier;
  isPremium: boolean;
  // False until the store (or the mock) has answered for the first time.
  isReady: boolean;
  isProcessing: boolean;
  notice: MonetizationNotice | null;
  clearNotice: () => void;
  billingProvider: BillingProvider;
  billingStatus: BillingStatus;
  canPurchase: boolean;
  allowedHistoryWindows: HistoryWindow[];
  offers: PlanOffer[];
  offersStatus: OffersState['status'];
  offersErrorCode: string | null;
  loadOffers: () => void;
  purchase: (plan: SubscriptionPlan) => Promise<void>;
  restore: () => Promise<void>;
  manageSubscription: (() => Promise<void>) | null;
  resetToFree: (() => Promise<void>) | null;
};

const MonetizationContext = createContext<MonetizationContextValue | null>(null);

const NO_OFFERS: OffersState = { status: 'idle', offers: [], errorCode: null };

// A premium state whose paid period is over is shown as free.
function settle(entitlements: Entitlements): Entitlements {
  return entitlements.tier === 'premium' && !isPremiumActive(entitlements)
    ? createFreeEntitlements()
    : entitlements;
}

function errorCodeOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

type MonetizationProviderProps = {
  children: ReactNode;
  // Replaces the driver built from the environment. Meant for tests.
  driver?: SubscriptionDriver;
};

export function MonetizationProvider({ children, driver: injectedDriver }: MonetizationProviderProps) {
  const { language } = useLanguage();
  const [driver] = useState<SubscriptionDriver>(
    () =>
      injectedDriver ??
      createSubscriptionDriver({
        read: readEntitlementsCache,
        write: writeEntitlementsCache,
        clear: clearEntitlementsCache,
      }),
  );
  const [entitlements, setEntitlements] = useState<Entitlements>(() => createFreeEntitlements());
  const [isReady, setIsReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [notice, setNotice] = useState<MonetizationNotice | null>(null);
  const [offersState, setOffersState] = useState<OffersState>(NO_OFFERS);

  useEffect(() => {
    let mounted = true;

    void driver.hydrate().then((hydrated) => {
      if (mounted) {
        setEntitlements(settle(hydrated));
        setIsReady(true);
      }
    });

    const stopListening = driver.listen((updated) => {
      if (mounted) {
        setEntitlements(settle(updated));
      }
    });

    // Coming back to the app is when a renewal or an expiry is most likely to
    // have happened in the meantime.
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void driver.hydrate().then((hydrated) => {
          if (mounted) {
            setEntitlements(settle(hydrated));
          }
        });
      }
    });

    return () => {
      mounted = false;
      stopListening();
      subscription.remove();
    };
  }, [driver]);

  const loadOffers = useCallback(() => {
    setOffersState((previous) => ({ ...previous, status: 'loading', errorCode: null }));
    driver.loadOffers(language).then(
      (offers) => {
        setOffersState(
          offers.length > 0
            ? { status: 'ready', offers, errorCode: null }
            : { status: 'error', offers: [], errorCode: 'product_unavailable' },
        );
      },
      (error: unknown) => {
        setOffersState({ status: 'error', offers: [], errorCode: errorCodeOf(error, 'billing_failed') });
      },
    );
  }, [driver, language]);

  const purchase = useCallback(async (plan: SubscriptionPlan) => {
    setIsProcessing(true);
    setNotice(null);

    try {
      const next = settle(await driver.purchase(plan));
      setEntitlements(next);
      setNotice(next.tier === 'premium' ? { kind: 'purchased' } : { kind: 'error', code: 'purchase_not_active' });
    } catch (error) {
      const code = errorCodeOf(error, 'billing_failed');
      // Closing Apple's purchase sheet is a choice, not an error to report.
      if (code !== 'purchase_cancelled') {
        setNotice({ kind: 'error', code });
      }
    } finally {
      setIsProcessing(false);
    }
  }, [driver]);

  const restore = useCallback(async () => {
    setIsProcessing(true);
    setNotice(null);

    try {
      const next = settle(await driver.restore());
      setEntitlements(next);
      setNotice({ kind: next.tier === 'premium' ? 'restored' : 'nothing_to_restore' });
    } catch (error) {
      setNotice({ kind: 'error', code: errorCodeOf(error, 'billing_failed') });
    } finally {
      setIsProcessing(false);
    }
  }, [driver]);

  const driverReset = driver.resetToFree;
  const resetToFree = useMemo(
    () =>
      driverReset
        ? async () => {
            setNotice(null);
            setEntitlements(settle(await driverReset()));
          }
        : null,
    [driverReset],
  );

  const clearNotice = useCallback(() => setNotice(null), []);
  const accessTier = entitlements.tier;

  const value = useMemo<MonetizationContextValue>(
    () => ({
      entitlements,
      accessTier,
      isPremium: accessTier === 'premium',
      isReady,
      isProcessing,
      notice,
      clearNotice,
      billingProvider: driver.billing.provider,
      billingStatus: driver.billing.status,
      canPurchase: driver.billing.canPurchase,
      allowedHistoryWindows: getAllowedHistoryWindows(accessTier),
      offers: offersState.offers,
      offersStatus: offersState.status,
      offersErrorCode: offersState.errorCode,
      loadOffers,
      purchase,
      restore,
      manageSubscription: driver.manageSubscription,
      resetToFree,
    }),
    [
      accessTier,
      clearNotice,
      driver,
      entitlements,
      isProcessing,
      isReady,
      loadOffers,
      notice,
      offersState,
      purchase,
      resetToFree,
      restore,
    ],
  );

  return <MonetizationContext.Provider value={value}>{children}</MonetizationContext.Provider>;
}

export function useMonetization() {
  const context = useContext(MonetizationContext);

  if (!context) {
    throw new Error('useMonetization must be used inside MonetizationProvider');
  }

  return context;
}
