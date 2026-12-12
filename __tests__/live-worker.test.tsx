import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { fetchReading, fetchReadingHistory, type HistoryWindow, type Reading } from '@/lib/reading-api';

import { createPremiumDriver, renderWithProviders, setEnv } from './support/harness';

// A check of the app against a Worker that is really running, instead of the
// captured payloads. It is skipped unless the address of that Worker is given:
//
//   DINERALFLOW_LIVE_API=http://127.0.0.1:8787 npm run test:live
//
// Run it before deploying a change to the Worker or to the contract.
const LIVE_API = process.env.DINERALFLOW_LIVE_API?.trim().replace(/\/+$/, '') ?? '';
const live = LIVE_API ? describe : describe.skip;

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');

  return {
    useRouter: () => ({ push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});

// Text that only reaches the screen when a field the app reads is missing.
const BROKEN_TEXT = /undefined|NaN|\[object Object\]|\bnull\b/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function visibleTexts(): string[] {
  return screen
    .getAllByText(/./)
    .map((node) => (Array.isArray(node.props.children) ? node.props.children.join('') : String(node.props.children)));
}

live('app against a running Worker', () => {
  const originalBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

  beforeAll(() => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', LIVE_API);
  });

  afterAll(() => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', originalBaseUrl);
  });

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it.each(['es', 'en'] as const)('reads the latest edition in %s', async (language) => {
    const reading: Reading = await fetchReading(language, LIVE_API);

    expect(reading.lang).toBe(language);
    expect(reading.edition_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(['risk_on', 'mixed', 'risk_off']).toContain(reading.regime.key);
    expect(reading.regime.label.length).toBeGreaterThan(0);
    expect(Math.abs(reading.regime.score)).toBeLessThanOrEqual(100);
    expect(reading.coverage.expected).toBe(13);
    expect(reading.flows).toHaveLength(8);
    expect(reading.sources.map((source) => source.key).sort()).toEqual(['cftc', 'ofr', 'treasury']);
    expect(reading.agreement.supportive + reading.agreement.defensive + reading.agreement.neutral).toBe(
      reading.agreement.total,
    );
    expect(reading.brief.headline.length).toBeGreaterThan(0);
    expect(reading.disclaimer.length).toBeGreaterThan(0);

    // The plain sentence and the dates of what comes next.
    expect(reading.regime.meaning?.length).toBeGreaterThan(0);
    expect(reading.next_edition).toMatch(ISO_DATE);
    expect(reading.next_edition! > reading.edition_date).toBe(true);
    for (const source of reading.sources) {
      expect(source.next_expected).toMatch(ISO_DATE);
      expect(source.next_expected! >= reading.next_edition!).toBe(true);
    }
    // An edition stored by an earlier Worker carries no account of what changed.
    if (reading.change) {
      expect(reading.change.since < reading.edition_date).toBe(true);
      expect(reading.change.summary.length).toBeGreaterThan(0);
      expect(reading.change.notes.length).toBeGreaterThan(0);
      expect(reading.regime.score - reading.change.previous_score).toBeCloseTo(reading.change.score, 1);
    }
  });

  it.each(['7d', '30d', '90d'] as const)('reads the %s archive, which ends at the latest edition', async (window: HistoryWindow) => {
    const [reading, history] = await Promise.all([
      fetchReading('es', LIVE_API),
      fetchReadingHistory(window, 'es', LIVE_API),
    ]);

    expect(history.window).toBe(window);
    expect(history.stats.editions).toBe(history.points.length);
    expect(history.points.length).toBeGreaterThan(0);
    expect(history.points.at(-1)?.edition_date).toBe(reading.edition_date);
    expect(history.points.at(-1)?.score).toBe(reading.regime.score);
    const dates = history.points.map((point) => point.edition_date);
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(dates).size).toBe(dates.length);
  });

  it.each(['es', 'en'] as const)('draws the whole home screen in %s without a missing value', async (language) => {
    const reading = await fetchReading(language, LIVE_API);
    renderWithProviders(<HomeScreen />, { language, driver: createPremiumDriver() });

    const hero = await screen.findByTestId('regime-hero', {}, { timeout: 15000 });
    expect(within(hero).getByText(reading.regime.label)).toBeOnTheScreen();
    expect(within(hero).getByText(reading.brief.headline)).toBeOnTheScreen();
    await screen.findByTestId('signals-card');
    await screen.findByTestId(`history-edition-${reading.edition_date}`, {}, { timeout: 15000 });

    for (const flow of reading.flows) {
      expect(screen.getByTestId(`flow-${flow.key}`)).toBeOnTheScreen();
    }
    for (const source of reading.sources) {
      expect(screen.getByTestId(`source-${source.key}`)).toBeOnTheScreen();
    }

    expect(screen.getByTestId('regime-meaning')).toHaveTextContent(reading.regime.meaning ?? '');
    if (reading.change) {
      const card = screen.getByTestId('change-card');
      expect(within(card).getByText(reading.change.summary)).toBeOnTheScreen();
      for (const note of reading.change.notes) {
        expect(within(card).getByText(note)).toBeOnTheScreen();
      }
    }
    // Every note unfolded, so that its text is read below as well.
    for (const note of ['explain-hero', 'explain-stress', 'explain-rates', 'explain-flows']) {
      fireEvent.press(screen.getByTestId(note));
      expect(screen.getByTestId(`${note}-body`)).toBeOnTheScreen();
    }

    // The longest window too, with every edition listed.
    fireEvent.press(screen.getByTestId('history-window-90d'));
    await waitFor(() => expect(screen.getByTestId('history-window-90d')).toBeSelected());
    fireEvent.press(await screen.findByTestId('history-toggle', {}, { timeout: 15000 }));

    const texts = visibleTexts();
    expect(texts.length).toBeGreaterThan(150);
    for (const text of texts) {
      expect(text).not.toMatch(BROKEN_TEXT);
    }
  }, 30000);
});
