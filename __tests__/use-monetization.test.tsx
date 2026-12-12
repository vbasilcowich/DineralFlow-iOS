import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { MonetizationProvider, useMonetization } from '@/hooks/use-monetization';
import { LanguageProvider, type AppLanguage } from '@/lib/language';
import { createFreeEntitlements, createPremiumEntitlements } from '@/lib/monetization';
import type { SubscriptionDriver } from '@/lib/subscription-driver';

import { captureAppState, createFakeDriver, STORE_OFFERS, storePremium } from './support/harness';

function renderMonetization(driver: SubscriptionDriver, language: AppLanguage = 'es') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageProvider initialLanguage={language}>
      <MonetizationProvider driver={driver}>{children}</MonetizationProvider>
    </LanguageProvider>
  );
  return renderHook(() => useMonetization(), { wrapper });
}

describe('monetization provider', () => {
  it('starts free and is ready once the store has answered', async () => {
    const driver = createFakeDriver();
    const { result } = renderMonetization(driver);

    expect(result.current.isReady).toBe(false);
    expect(result.current.isPremium).toBe(false);
    expect(result.current.allowedHistoryWindows).toEqual(['7d']);

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(result.current.accessTier).toBe('free');
    expect(result.current.billingProvider).toBe('revenuecat');
    expect(result.current.billingStatus).toBe('ready');
    expect(result.current.canPurchase).toBe(true);
    expect(result.current.notice).toBeNull();
  });

  it('opens Premium to an existing subscriber', async () => {
    const driver = createFakeDriver({ hydrate: jest.fn(async () => storePremium()) });
    const { result } = renderMonetization(driver);

    await waitFor(() => expect(result.current.isPremium).toBe(true));
    expect(result.current.entitlements).toMatchObject({ plan: 'annual', source: 'store' });
    expect(result.current.allowedHistoryWindows).toEqual(['7d', '30d', '90d']);
  });

  it('treats a subscription whose paid period is over as free', async () => {
    const expired = storePremium({ expiresAt: '2020-01-01T00:00:00.000Z' });
    const driver = createFakeDriver({ hydrate: jest.fn(async () => expired) });
    const { result } = renderMonetization(driver);

    await waitFor(() => expect(result.current.isReady).toBe(true));
    expect(result.current.isPremium).toBe(false);
    expect(result.current.entitlements.tier).toBe('free');
    expect(result.current.allowedHistoryWindows).toEqual(['7d']);
  });

  it('activates Premium after a purchase and thanks the buyer', async () => {
    const driver = createFakeDriver();
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      await result.current.purchase('monthly');
    });

    expect(driver.purchase).toHaveBeenCalledWith('monthly');
    expect(result.current.isPremium).toBe(true);
    expect(result.current.entitlements.plan).toBe('monthly');
    expect(result.current.notice).toEqual({ kind: 'purchased' });
    expect(result.current.isProcessing).toBe(false);
  });

  it('is busy while the purchase sheet is open', async () => {
    let finish: (value: ReturnType<typeof storePremium>) => void = () => {};
    const driver = createFakeDriver({
      purchase: jest.fn(
        () =>
          new Promise<ReturnType<typeof storePremium>>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.purchase('annual');
    });
    expect(result.current.isProcessing).toBe(true);
    expect(result.current.isPremium).toBe(false);

    await act(async () => {
      finish(storePremium());
      await pending;
    });
    expect(result.current.isProcessing).toBe(false);
    expect(result.current.isPremium).toBe(true);
  });

  it('says nothing when the buyer closes the purchase sheet', async () => {
    const driver = createFakeDriver({
      purchase: jest.fn(async () => {
        throw new Error('purchase_cancelled');
      }),
    });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      await result.current.purchase('annual');
    });

    expect(result.current.notice).toBeNull();
    expect(result.current.isPremium).toBe(false);
    expect(result.current.isProcessing).toBe(false);
  });

  it('explains a purchase that failed', async () => {
    const driver = createFakeDriver({
      purchase: jest.fn(async () => {
        throw new Error('store_problem');
      }),
    });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      await result.current.purchase('annual');
    });
    expect(result.current.notice).toEqual({ kind: 'error', code: 'store_problem' });

    act(() => result.current.clearNotice());
    expect(result.current.notice).toBeNull();
  });

  it('does not claim Premium when the store took the payment but reports no access', async () => {
    const driver = createFakeDriver({ purchase: jest.fn(async () => createFreeEntitlements()) });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      await result.current.purchase('annual');
    });

    expect(result.current.isPremium).toBe(false);
    expect(result.current.notice).toEqual({ kind: 'error', code: 'purchase_not_active' });
  });

  it('restores a subscription, or says there is none', async () => {
    const restore = jest
      .fn<ReturnType<SubscriptionDriver['restore']>, []>()
      .mockResolvedValueOnce(createFreeEntitlements())
      .mockResolvedValueOnce(storePremium())
      .mockRejectedValueOnce(new Error('network_error'));
    const driver = createFakeDriver({ restore });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    await act(async () => {
      await result.current.restore();
    });
    expect(result.current.notice).toEqual({ kind: 'nothing_to_restore' });
    expect(result.current.isPremium).toBe(false);

    await act(async () => {
      await result.current.restore();
    });
    expect(result.current.notice).toEqual({ kind: 'restored' });
    expect(result.current.isPremium).toBe(true);

    await act(async () => {
      await result.current.restore();
    });
    expect(result.current.notice).toEqual({ kind: 'error', code: 'network_error' });
    // A failed restore does not take away what was already active.
    expect(result.current.isPremium).toBe(true);
  });

  it('follows the changes the store reports while the app is open', async () => {
    const driver = createFakeDriver();
    const { result, unmount } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    act(() => driver.emit(storePremium()));
    expect(result.current.isPremium).toBe(true);

    // A refund or an expiry arrives the same way.
    act(() => driver.emit(createFreeEntitlements()));
    expect(result.current.isPremium).toBe(false);

    unmount();
    expect(() => driver.emit(storePremium())).not.toThrow();
  });

  it('asks the store again when the app comes back to the foreground', async () => {
    const appState = captureAppState();
    const hydrate = jest
      .fn<ReturnType<SubscriptionDriver['hydrate']>, []>()
      .mockResolvedValueOnce(storePremium())
      .mockResolvedValue(createFreeEntitlements());
    const driver = createFakeDriver({ hydrate });
    const { result, unmount } = renderMonetization(driver);

    try {
      await waitFor(() => expect(result.current.isPremium).toBe(true));

      act(() => appState.emit('background'));
      expect(hydrate).toHaveBeenCalledTimes(1);

      act(() => appState.emit('active'));
      await waitFor(() => expect(result.current.isPremium).toBe(false));
      expect(hydrate).toHaveBeenCalledTimes(2);

      expect(appState.listeners()).toBe(1);
      unmount();
      expect(appState.listeners()).toBe(0);
    } finally {
      appState.release();
    }
  });

  it('loads the plans on request, in the language of the app', async () => {
    const driver = createFakeDriver();
    const { result } = renderMonetization(driver, 'es');
    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.offersStatus).toBe('idle');
    expect(result.current.offers).toEqual([]);

    act(() => result.current.loadOffers());
    expect(result.current.offersStatus).toBe('loading');

    await waitFor(() => expect(result.current.offersStatus).toBe('ready'));
    expect(result.current.offers).toEqual(STORE_OFFERS);
    expect(driver.loadOffers).toHaveBeenCalledWith('es');
  });

  it('reports prices that cannot be loaded, and an offering without plans', async () => {
    const loadOffers = jest
      .fn<ReturnType<SubscriptionDriver['loadOffers']>, [AppLanguage]>()
      .mockRejectedValueOnce(new Error('network_error'))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(STORE_OFFERS);
    const driver = createFakeDriver({ loadOffers });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isReady).toBe(true));

    act(() => result.current.loadOffers());
    await waitFor(() => expect(result.current.offersStatus).toBe('error'));
    expect(result.current.offersErrorCode).toBe('network_error');

    act(() => result.current.loadOffers());
    await waitFor(() => expect(result.current.offersErrorCode).toBe('product_unavailable'));
    expect(result.current.offersStatus).toBe('error');

    act(() => result.current.loadOffers());
    await waitFor(() => expect(result.current.offersStatus).toBe('ready'));
    expect(result.current.offersErrorCode).toBeNull();
  });

  it('offers the way back to free only when the driver has one', async () => {
    const withoutReset = renderMonetization(createFakeDriver());
    await waitFor(() => expect(withoutReset.result.current.isReady).toBe(true));
    expect(withoutReset.result.current.resetToFree).toBeNull();

    const mockPremium = createPremiumEntitlements({ plan: 'annual', source: 'mock' });
    const driver = createFakeDriver({
      billing: { provider: 'mock', status: 'mock', canPurchase: true },
      hydrate: jest.fn(async () => mockPremium),
      resetToFree: jest.fn(async () => createFreeEntitlements()),
      manageSubscription: null,
    });
    const { result } = renderMonetization(driver);
    await waitFor(() => expect(result.current.isPremium).toBe(true));
    expect(result.current.manageSubscription).toBeNull();

    await act(async () => {
      await result.current.resetToFree?.();
    });
    expect(result.current.isPremium).toBe(false);
    expect(result.current.billingStatus).toBe('mock');
  });

  it('cannot be used outside its provider', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useMonetization())).toThrow(
      'useMonetization must be used inside MonetizationProvider',
    );

    error.mockRestore();
  });
});
