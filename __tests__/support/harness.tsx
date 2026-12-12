import { render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { MonetizationProvider } from '@/hooks/use-monetization';
import { LanguageProvider, type AppLanguage } from '@/lib/language';
import {
  createFreeEntitlements,
  createPremiumEntitlements,
  type Entitlements,
  type PlanOffer,
} from '@/lib/monetization';
import type { Reading, ReadingHistory } from '@/lib/reading-api';
import type { SubscriptionDriver } from '@/lib/subscription-driver';

import history30dEn from '../fixtures/history-30d.en.json';
import history30dEs from '../fixtures/history-30d.es.json';
import history7dEn from '../fixtures/history-7d.en.json';
import history7dEs from '../fixtures/history-7d.es.json';
import readingEn from '../fixtures/reading.en.json';
import readingEs from '../fixtures/reading.es.json';

// Payloads captured from the Worker running against the live public sources
// (edition of 11 December 2026). They are the contract the app is tested on.
// The blocks the Worker gained later (the plain sentence, what changed and the
// expected dates) were rebuilt for that same edition from its stored inputs,
// with the Worker's own code, and checked to leave every other field as it was.
export const READING_ES = readingEs as unknown as Reading;
export const READING_EN = readingEn as unknown as Reading;
export const HISTORY_7D_ES = history7dEs as unknown as ReadingHistory;
export const HISTORY_7D_EN = history7dEn as unknown as ReadingHistory;
export const HISTORY_30D_ES = history30dEs as unknown as ReadingHistory;
export const HISTORY_30D_EN = history30dEn as unknown as ReadingHistory;

// Midday on the date of the fixtures' edition.
export const FIXTURE_NOW = new Date('2026-12-11T13:00:00Z');

export const API_BASE_URL = 'https://api.example.test';

// Sets or removes an environment variable. Assigning `undefined` to
// `process.env` would store the text "undefined".
export function setEnv(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

export function brokenJsonResponse(status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new SyntaxError('Unexpected token < in JSON');
    },
  } as unknown as Response;
}

export type FetchMock = jest.Mock<Promise<Response>, [string, RequestInit?]>;

// Replaces `fetch` for one test and returns the mock.
export function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>): FetchMock {
  const mock: FetchMock = jest.fn(async (url: string, init?: RequestInit) => handler(url, init));
  (globalThis as { fetch: unknown }).fetch = mock;
  return mock;
}

type ApiRoutes = {
  // Answer for /api/dashboard/snapshot, per language.
  snapshot?: (language: string) => Response | Promise<Response>;
  // Answer for /api/dashboard/history, per window and language.
  history?: (window: string, language: string) => Response | Promise<Response>;
};

// A stand-in for the Worker: by default it answers with the captured payloads
// in the language that was asked for.
export function mockApi(routes: ApiRoutes = {}): FetchMock {
  const snapshot = routes.snapshot ?? ((language) => jsonResponse(language === 'es' ? READING_ES : READING_EN));
  const history =
    routes.history ??
    ((window, language) => {
      if (window === '7d') {
        return jsonResponse(language === 'es' ? HISTORY_7D_ES : HISTORY_7D_EN);
      }
      // No 90-day capture is kept: the 30-day one stands in for it.
      return jsonResponse({ ...(language === 'es' ? HISTORY_30D_ES : HISTORY_30D_EN), window });
    });

  return mockFetch((url) => {
    const language = /[?&]lang=([a-z]+)/.exec(url)?.[1] ?? '';
    if (url.includes('/api/dashboard/snapshot')) {
      return snapshot(language);
    }
    if (url.includes('/api/dashboard/history')) {
      return history(/[?&]window=([0-9a-z]+)/.exec(url)?.[1] ?? '', language);
    }
    return jsonResponse({ detail: 'not_found' }, 404);
  });
}

export function requestedUrls(mock: FetchMock): string[] {
  return mock.mock.calls.map(([url]) => url);
}

// Prices as the App Store formats them for a Spanish storefront.
export const STORE_OFFERS: PlanOffer[] = [
  {
    plan: 'annual',
    productId: 'dineralflow.premium.annual',
    priceString: '39,99 €',
    pricePerMonthString: '3,33 €',
    trial: { count: 7, unit: 'day' },
    isSample: false,
  },
  {
    plan: 'monthly',
    productId: 'dineralflow.premium.monthly',
    priceString: '4,99 €',
    pricePerMonthString: null,
    trial: null,
    isSample: false,
  },
];

export function storePremium(overrides: Partial<Entitlements> = {}): Entitlements {
  return {
    ...createPremiumEntitlements({
      plan: 'annual',
      source: 'store',
      updatedAt: '2026-12-11T12:00:00.000Z',
      expiresAt: '2027-12-11T12:00:00.000Z',
      willRenew: true,
    }),
    ...overrides,
  };
}

export type FakeDriver = SubscriptionDriver & {
  // Simulates the store reporting a change while the app is open.
  emit: (entitlements: Entitlements) => void;
};

// A subscription driver whose every answer a test can set.
export function createFakeDriver(overrides: Partial<SubscriptionDriver> = {}): FakeDriver {
  const listeners = new Set<(entitlements: Entitlements) => void>();

  return {
    billing: { provider: 'revenuecat', status: 'ready', canPurchase: true },
    hydrate: jest.fn(async () => createFreeEntitlements()),
    loadOffers: jest.fn(async () => STORE_OFFERS),
    purchase: jest.fn(async (plan) => storePremium({ plan })),
    restore: jest.fn(async () => createFreeEntitlements()),
    listen: jest.fn((onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    }),
    manageSubscription: jest.fn(async () => {}),
    resetToFree: null,
    ...overrides,
    emit: (entitlements) => {
      for (const listener of listeners) {
        listener(entitlements);
      }
    },
  };
}

export function createPremiumDriver(overrides: Partial<SubscriptionDriver> = {}): FakeDriver {
  return createFakeDriver({ hydrate: jest.fn(async () => storePremium()), ...overrides });
}

type ProviderOptions = {
  language?: AppLanguage;
  driver?: SubscriptionDriver;
};

export function Providers({
  children,
  language = 'es',
  driver,
}: ProviderOptions & { children: ReactNode }) {
  return (
    <LanguageProvider initialLanguage={language}>
      <MonetizationProvider driver={driver ?? createFakeDriver()}>{children}</MonetizationProvider>
    </LanguageProvider>
  );
}

export function renderWithProviders(ui: ReactElement, options: ProviderOptions = {}) {
  return render(<Providers {...options}>{ui}</Providers>);
}

// Captures what the app registers with AppState, so a test can send it to
// the background and bring it back. `release` puts the default mock back.
export function captureAppState() {
  const addEventListener = AppState.addEventListener as unknown as jest.Mock;
  const handlers = new Set<(state: AppStateStatus) => void>();

  addEventListener.mockImplementation((_type: string, handler: (state: AppStateStatus) => void) => {
    handlers.add(handler);
    return { remove: () => handlers.delete(handler) };
  });

  return {
    listeners: () => handlers.size,
    emit: (state: AppStateStatus) => {
      for (const handler of [...handlers]) {
        handler(state);
      }
    },
    release: () => {
      addEventListener.mockImplementation(() => ({ remove: jest.fn() }));
    },
  };
}

// Sets only the clock; timers keep running for real, so promises and
// `waitFor` behave as usual.
export function freezeClock(now: Date = FIXTURE_NOW) {
  jest.useFakeTimers({
    now,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}
