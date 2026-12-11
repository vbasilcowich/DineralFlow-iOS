import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import { COPY } from '@/lib/copy';

import { API_BASE_URL, mockApi, requestedUrls, setEnv, type FetchMock } from './support/harness';

// These tests run the real router over the real `app/` folder: the real
// layout, the real screens and the real bottom bar. Only the network is a
// stand-in. They check where each press takes the reader and what is left
// open underneath.

type App = ReturnType<typeof renderRouter> & { api: FetchMock };
type Element = ReturnType<typeof screen.getByTestId>;

async function openApp(initialUrl = '/'): Promise<App> {
  const api = mockApi();
  const app = renderRouter('./app', { initialUrl });
  await act(async () => {});
  return Object.assign(app, { api });
}

// The screens that are open, from the bottom of the stack to the one on top.
function openScreens(app: App): string[] {
  const root = app.getRouterState() as { routes: { state?: { routes: { name: string }[] } }[] } | undefined;
  return (root?.routes[0]?.state?.routes ?? []).map((route) => route.name);
}

async function press(element: Element) {
  fireEvent.press(element);
  await act(async () => {});
}

const pressDock = (place: 'home' | 'method' | 'premium') => press(screen.getByTestId(`dock-${place}-button`));
const pressBack = () => press(screen.getByTestId('back-button'));

// What Premium includes, in the order the paywall lists it.
function paywallFeatures(): string[] {
  const titles: string[] = [COPY.en.locked.indicator_detail.title, COPY.en.locked.full_archive.title];
  return within(screen.getByTestId('paywall-features'))
    .getAllByText(/./)
    .map((node) => String(node.props.children))
    .filter((text) => titles.includes(text));
}

describe('navigation', () => {
  const original = {
    api: process.env.EXPO_PUBLIC_API_BASE_URL,
    billing: process.env.EXPO_PUBLIC_BILLING_PROVIDER,
  };

  beforeEach(async () => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', API_BASE_URL);
    // The development driver: a reader who has not subscribed.
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', 'mock');
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
    setEnv('EXPO_PUBLIC_API_BASE_URL', original.api);
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', original.billing);
  });

  it('opens on the reading, with the bar at the bottom', async () => {
    const app = await openApp();

    expect(await screen.findByTestId('regime-hero')).toBeOnTheScreen();
    expect(app.getPathname()).toBe('/');
    expect(openScreens(app)).toEqual(['index']);
    expect(screen.getByTestId('dock-home-button')).toBeSelected();
    expect(screen.getByTestId('dock-method-button')).not.toBeSelected();
    expect(screen.getByTestId('dock-premium-button')).not.toBeSelected();
    // There is nowhere to go back to from the reading.
    expect(screen.queryByTestId('back-button')).toBeNull();
  });

  it('opens Method and Premium on top of the reading and goes back to it', async () => {
    const app = await openApp();

    await pressDock('method');
    expect(app.getPathname()).toBe('/method');
    expect(openScreens(app)).toEqual(['index', 'method']);
    expect(screen.getByRole('header', { name: COPY.en.method.title })).toBeOnTheScreen();
    expect(screen.getByTestId('dock-method-button')).toBeSelected();
    expect(screen.getByTestId('dock-home-button')).not.toBeSelected();

    await pressBack();
    expect(app.getPathname()).toBe('/');
    expect(openScreens(app)).toEqual(['index']);
    expect(screen.getByTestId('dock-home-button')).toBeSelected();

    await pressDock('premium');
    expect(app.getPathname()).toBe('/paywall');
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    expect(screen.getByRole('header', { name: COPY.en.paywall.title })).toBeOnTheScreen();
    expect(screen.getByTestId('dock-premium-button')).toBeSelected();

    await pressBack();
    expect(openScreens(app)).toEqual(['index']);
    expect(screen.getByTestId('regime-hero')).toBeOnTheScreen();
  });

  it('never piles screens up, however the bar is used', async () => {
    const app = await openApp();

    await pressDock('method');
    await pressDock('premium');
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    await pressDock('method');
    expect(openScreens(app)).toEqual(['index', 'method']);
    await pressDock('premium');
    await pressDock('method');
    await pressDock('premium');
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    expect(app.getPathname()).toBe('/paywall');

    // Pressing the place that is already open does nothing.
    const before = JSON.stringify(app.getRouterState());
    await pressDock('premium');
    expect(JSON.stringify(app.getRouterState())).toBe(before);

    // The reading is the one that was open from the start, not a new one.
    await pressDock('home');
    expect(openScreens(app)).toEqual(['index']);
    expect(app.getPathname()).toBe('/');
    expect(screen.getByTestId('regime-hero')).toBeOnTheScreen();

    await pressDock('home');
    expect(openScreens(app)).toEqual(['index']);
    // One request for the reading and one for its archive: nothing was
    // loaded again along the way.
    expect(requestedUrls(app.api).filter((url) => url.includes('/snapshot'))).toHaveLength(1);
  });

  it('goes back to the paywall that is open instead of opening a second one', async () => {
    const app = await openApp();

    await pressDock('premium');
    await press(screen.getByTestId('paywall-open-terms'));
    expect(app.getPathname()).toBe('/legal/terms');
    expect(openScreens(app)).toEqual(['index', 'paywall', 'legal/terms']);
    expect(screen.getByRole('header', { name: COPY.en.legal.terms.title })).toBeOnTheScreen();
    // A legal text is none of the three places of the bar.
    expect(screen.getByTestId('dock-premium-button')).not.toBeSelected();
    expect(screen.getByTestId('dock-home-button')).not.toBeSelected();

    await pressDock('premium');
    expect(app.getPathname()).toBe('/paywall');
    expect(openScreens(app)).toEqual(['index', 'paywall']);

    await press(screen.getByTestId('paywall-open-privacy'));
    expect(openScreens(app)).toEqual(['index', 'paywall', 'legal/privacy']);
    expect(screen.getByRole('header', { name: COPY.en.legal.privacy.title })).toBeOnTheScreen();

    // Back goes one step at a time: the paywall, then the reading.
    await pressBack();
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    await pressBack();
    expect(openScreens(app)).toEqual(['index']);

    // From a legal text opened from the paywall, Method takes its place.
    await pressDock('premium');
    await press(screen.getByTestId('paywall-open-terms'));
    await pressDock('method');
    expect(openScreens(app)).toEqual(['index', 'paywall', 'method']);
    await pressDock('premium');
    expect(openScreens(app)).toEqual(['index', 'paywall']);

    await press(screen.getByTestId('paywall-open-terms'));
    await pressDock('home');
    expect(openScreens(app)).toEqual(['index']);
    expect(app.getPathname()).toBe('/');
  });

  it.each([
    ['methodLink', '/method', 'method', COPY.en.method.title],
    ['legalSources', '/legal/sources', 'legal/sources', COPY.en.legal.sources.title],
    ['legalDisclaimer', '/legal/disclaimer', 'legal/disclaimer', COPY.en.legal.disclaimer.title],
    ['legalTerms', '/legal/terms', 'legal/terms', COPY.en.legal.terms.title],
    ['legalPrivacy', '/legal/privacy', 'legal/privacy', COPY.en.legal.privacy.title],
  ] as const)('opens the %s link at the foot of the reading and comes back', async (key, path, route, title) => {
    const app = await openApp();
    await screen.findByTestId('regime-hero');

    await press(screen.getByRole('link', { name: COPY.en.home[key] }));
    expect(app.getPathname()).toBe(path);
    expect(openScreens(app)).toEqual(['index', route]);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();

    await pressBack();
    expect(app.getPathname()).toBe('/');
    expect(openScreens(app)).toEqual(['index']);
    expect(screen.getByTestId('regime-hero')).toBeOnTheScreen();
  });

  it('opens the paywall on what the reader wanted to unlock', async () => {
    const app = await openApp();
    await screen.findByTestId('regime-hero');

    await press(screen.getByTestId('premium-lock-indicator_detail-cta'));
    expect(app.getPathnameWithParams()).toBe('/paywall?feature=indicator_detail');
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    expect(paywallFeatures()).toEqual([
      COPY.en.locked.indicator_detail.title,
      COPY.en.locked.full_archive.title,
    ]);

    await pressBack();
    await press(screen.getByTestId('history-window-90d'));
    expect(app.getPathnameWithParams()).toBe('/paywall?feature=full_archive');
    expect(openScreens(app)).toEqual(['index', 'paywall']);
    // The feature the reader pressed is the first one the paywall explains.
    expect(paywallFeatures()).toEqual([
      COPY.en.locked.full_archive.title,
      COPY.en.locked.indicator_detail.title,
    ]);
  });

  it('switches the language of every screen from the bar', async () => {
    const app = await openApp();
    await screen.findByTestId('regime-hero');
    expect(screen.getByRole('header', { name: COPY.en.home.title })).toBeOnTheScreen();

    await press(screen.getByTestId('language-es'));
    expect(await screen.findByRole('header', { name: COPY.es.home.title })).toBeOnTheScreen();
    expect(requestedUrls(app.api).some((url) => url.includes('/snapshot') && url.includes('lang=es'))).toBe(true);

    await pressDock('method');
    expect(screen.getByRole('header', { name: COPY.es.method.title })).toBeOnTheScreen();
    await pressDock('premium');
    expect(screen.getByRole('header', { name: COPY.es.paywall.title })).toBeOnTheScreen();
    await press(screen.getByTestId('paywall-open-privacy'));
    expect(screen.getByRole('header', { name: COPY.es.legal.privacy.title })).toBeOnTheScreen();
  });

  it.each([
    ['/method', 'method', '/method'],
    ['/paywall?feature=full_archive', 'paywall', '/paywall?feature=full_archive'],
    ['/legal/privacy', 'legal/privacy', '/legal/privacy'],
  ])('keeps the reading under %s when it is opened from a link', async (url, route, shown) => {
    const app = await openApp(url);

    expect(app.getPathnameWithParams()).toBe(shown);
    expect(openScreens(app)).toEqual(['index', route]);

    await pressBack();
    expect(app.getPathname()).toBe('/');
    expect(openScreens(app)).toEqual(['index']);
    expect(await screen.findByTestId('regime-hero')).toBeOnTheScreen();
  });

  it.each(['/nowhere', '/legal', '/legal/cookies', '/(tabs)', '/account', '/login'])(
    'takes the link %s, which leads to no page, to the reading',
    async (url) => {
      const app = await openApp(url);

      expect(app.getPathname()).toBe('/');
      expect(openScreens(app)).toEqual(['index']);
      expect(await screen.findByTestId('regime-hero')).toBeOnTheScreen();
      expect(screen.getByTestId('dock-home-button')).toBeSelected();
    },
  );
});
