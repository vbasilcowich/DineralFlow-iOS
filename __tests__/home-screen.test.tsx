import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import * as StoreReview from 'expo-store-review';
import { Linking, Share } from 'react-native';

import HomeScreen from '@/app/index';
import { LanguageSwitcher } from '@/components/language-switcher';
import { REVIEW_PROMPT_DELAY_MS } from '@/hooks/use-review-prompt';
import { COPY } from '@/lib/copy';
import type { Reading } from '@/lib/reading-api';
import { writeReadingCache } from '@/lib/reading-cache';
import { REVIEW_STORAGE_KEY } from '@/lib/review-prompt';

import {
  API_BASE_URL,
  captureAppState,
  createFakeDriver,
  createPremiumDriver,
  freezeClock,
  jsonResponse,
  mockApi,
  READING_EN,
  READING_ES,
  renderWithProviders,
  requestedUrls,
} from './support/harness';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');

  return {
    useRouter: () => mockRouter,
    // Rendered on its own, the screen is always the one in front.
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});

const NBSP = ' ';
const MINUS = '−';

describe('home screen', () => {
  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = API_BASE_URL;
    freezeClock();
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the reading in Spanish exactly as the server wrote it', async () => {
    const api = mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });

    expect(screen.getByTestId('home-loading')).toBeOnTheScreen();

    const hero = await screen.findByTestId('regime-hero');
    expect(within(hero).getByText('Lectura mixta')).toBeOnTheScreen();
    expect(within(hero).getByText('Sin dirección clara')).toBeOnTheScreen();
    expect(screen.getByTestId('regime-score')).toHaveTextContent('+9');
    expect(screen.getByTestId('regime-agreement')).toHaveTextContent(
      '5 de 8 señales apuntan en la misma dirección',
    );
    expect(within(hero).getByText('13 de 13 indicadores disponibles')).toBeOnTheScreen();
    expect(within(hero).getByText('3 ediciones seguidas, desde el 8 de diciembre')).toBeOnTheScreen();

    expect(screen.getByTestId('home-edition')).toHaveTextContent(
      'Edición del 11 de diciembre · Datos hasta el 10 de diciembre',
    );
    expect(screen.queryByTestId('home-loading')).toBeNull();
    expect(screen.queryByTestId('home-error')).toBeNull();
    expect(screen.queryByTestId('home-offline')).toBeNull();
    expect(screen.queryByTestId('home-old-edition')).toBeNull();

    // Sentences come from the server and are shown untouched.
    const brief = screen.getByTestId('brief-card');
    expect(within(brief).getByText(READING_ES.brief.summary)).toBeOnTheScreen();
    for (const bullet of READING_ES.brief.bullets) {
      expect(within(brief).getByText(bullet)).toBeOnTheScreen();
    }
    for (const caveat of READING_ES.brief.caveats) {
      expect(within(brief).getByText(caveat)).toBeOnTheScreen();
    }

    // Figures the app formats itself follow Spanish conventions.
    expect(screen.getByTestId('stress-average')).toHaveTextContent(`${MINUS}1,78`);
    expect(screen.getByTestId('rates-ten-year')).toHaveTextContent(`4,93${NBSP}%`);
    expect(within(screen.getByTestId('stress-card')).getByText(`Por encima del 61${NBSP}% de sus últimos 3 años`))
      .toBeOnTheScreen();

    const flows = screen.getByTestId('flows-card');
    expect(within(flows).getByText('Bolsa de EE. UU.')).toBeOnTheScreen();
    expect(within(flows).getByText('Tecnológicas de EE. UU.')).toBeOnTheScreen();

    expect(screen.getByTestId('source-ofr')).toBeOnTheScreen();
    expect(screen.getByTestId('source-treasury')).toBeOnTheScreen();
    expect(screen.getByTestId('source-cftc')).toBeOnTheScreen();
    expect(screen.getByText(READING_ES.disclaimer)).toBeOnTheScreen();

    expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/snapshot?lang=es`);
    await waitFor(() => {
      expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/history?window=7d&lang=es`);
    });
  });

  it('shows the reading in English with English number formats', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'en' });

    const hero = await screen.findByTestId('regime-hero');
    expect(within(hero).getByText('Mixed reading')).toBeOnTheScreen();
    expect(within(hero).getByText('No clear direction')).toBeOnTheScreen();
    expect(screen.getByTestId('regime-agreement')).toHaveTextContent('5 of 8 signals point the same way');
    expect(screen.getByTestId('home-edition')).toHaveTextContent('Edition of December 11 · Data through December 10');
    expect(screen.getByTestId('stress-average')).toHaveTextContent(`${MINUS}1.78`);
    expect(screen.getByTestId('rates-ten-year')).toHaveTextContent('4.93%');
    expect(screen.getByText(READING_EN.disclaimer)).toBeOnTheScreen();

    // Nothing Spanish is left anywhere, the archive included.
    await screen.findByTestId('history-edition-2026-12-11');
    expect(screen.queryAllByText('Lectura mixta')).toHaveLength(0);
    expect(screen.queryAllByText('Sin dirección clara')).toHaveLength(0);
  });

  it('keeps the detail of rates, positioning and signals for Premium and says so once', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es', driver: createFakeDriver() });

    await screen.findByTestId('regime-hero');
    const lock = await screen.findByTestId('premium-lock-indicator_detail');
    expect(within(lock).getByText('Detalle por indicador')).toBeOnTheScreen();
    expect(within(lock).getByText(COPY.es.locked.indicator_detail.body)).toBeOnTheScreen();

    expect(screen.queryByTestId('signals-card')).toBeNull();
    expect(screen.queryByTestId('flow-us_equities')).toBeNull();
    expect(screen.queryByText('Rendimiento real a 10 años')).toBeNull();

    fireEvent.press(screen.getByTestId('premium-lock-indicator_detail-cta'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/paywall', params: { feature: 'indicator_detail' } });
  });

  it('opens the stress detail to everyone, marked as a sample of Premium', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es', driver: createFakeDriver() });

    await screen.findByTestId('premium-lock-indicator_detail');
    const stress = screen.getByTestId('stress-card');
    expect(within(stress).getByText('Muestra del detalle Premium')).toBeOnTheScreen();
    expect(within(stress).getByText('Último valor')).toBeOnTheScreen();
    expect(within(stress).getByText('Componentes')).toBeOnTheScreen();
    expect(within(stress).getByText('Volatilidad')).toBeOnTheScreen();
    expect(within(stress).getByText('Por región')).toBeOnTheScreen();
    expect(within(stress).getByText('Estados Unidos')).toBeOnTheScreen();
    // What the lock offers is the rest, not what is already open.
    expect(COPY.es.locked.indicator_detail.body).not.toMatch(/componentes/i);
    expect(COPY.es.locked.indicator_detail.body).toMatch(/abierto como muestra/);
  });

  it('shows every indicator in full to a subscriber', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es', driver: createPremiumDriver() });

    await screen.findByTestId('regime-hero');
    const signals = await screen.findByTestId('signals-card');

    expect(screen.queryByTestId('premium-lock-indicator_detail')).toBeNull();
    for (const signal of READING_ES.signals) {
      expect(within(signals).getByTestId(`signal-${signal.key}`)).toBeOnTheScreen();
    }
    for (const flow of READING_ES.flows) {
      expect(screen.getByTestId(`flow-${flow.key}`)).toBeOnTheScreen();
    }

    const equities = screen.getByTestId('flow-us_equities');
    expect(within(equities).getByText(`+32,6${NBSP}%`)).toBeOnTheScreen();
    expect(within(equities).getByText('+4,6 · 4 semanas')).toBeOnTheScreen();
    expect(within(equities).getByText('Entrada')).toBeOnTheScreen();

    const stress = screen.getByTestId('stress-card');
    expect(within(stress).getByText('Componentes')).toBeOnTheScreen();
    expect(within(stress).getByText('Volatilidad')).toBeOnTheScreen();
    expect(within(stress).getByText('Estados Unidos')).toBeOnTheScreen();
    // To a subscriber nothing is a sample.
    expect(screen.queryByText('Muestra del detalle Premium')).toBeNull();

    const rates = screen.getByTestId('rates-card');
    expect(within(rates).getByText('Rendimiento real a 10 años')).toBeOnTheScreen();
    expect(within(rates).getByText(`2,80${NBSP}%`)).toBeOnTheScreen();
    expect(within(rates).getByText(`+15${NBSP}pb`)).toBeOnTheScreen();
  });

  it('does not announce a lock before the store has answered', async () => {
    mockApi();
    // The store never answers during this test.
    const driver = createFakeDriver({ hydrate: jest.fn(() => new Promise(() => {})) });
    renderWithProviders(<HomeScreen />, { language: 'es', driver });

    await screen.findByTestId('regime-hero');
    expect(screen.queryByTestId('premium-lock-indicator_detail')).toBeNull();
    expect(screen.queryByTestId('signals-card')).toBeNull();
    // The stress detail is there, with no mention of Premium yet.
    expect(within(screen.getByTestId('stress-card')).getByText('Componentes')).toBeOnTheScreen();
    expect(screen.queryByText('Muestra del detalle Premium')).toBeNull();
  });

  it('says what the regime means in plain words and explains each card on request', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const hero = await screen.findByTestId('regime-hero');
    expect(screen.getByTestId('regime-meaning')).toHaveTextContent(
      'Los datos no se decantan: parte del dinero busca rentabilidad y parte busca seguridad.',
    );
    expect(within(hero).getByText(READING_ES.regime.meaning as string)).toBeOnTheScreen();

    for (const card of ['hero', 'stress', 'rates', 'flows'] as const) {
      const toggle = screen.getByTestId(`explain-${card}`);
      // Folded until asked for.
      expect(toggle).toHaveTextContent('¿Qué significa?');
      expect(toggle).toBeCollapsed();
      expect(screen.queryByTestId(`explain-${card}-body`)).toBeNull();

      fireEvent.press(toggle);
      expect(toggle).toHaveTextContent('Ocultar la explicación');
      expect(toggle).toBeExpanded();
      const body = screen.getByTestId(`explain-${card}-body`);
      for (const paragraph of COPY.es.explain[card]) {
        expect(within(body).getByText(paragraph)).toBeOnTheScreen();
      }

      fireEvent.press(toggle);
      expect(screen.queryByTestId(`explain-${card}-body`)).toBeNull();
    }
  });

  it('says what changed since the previous edition and when the next one is expected', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const card = await screen.findByTestId('change-card');
    expect(within(card).getByText('Novedades')).toBeOnTheScreen();
    expect(
      within(card).getByText('Desde la edición del 10 de diciembre, la puntuación baja 4,2 puntos, de +12,9 a +8,7.'),
    ).toBeOnTheScreen();
    expect(
      within(card).getByText('Cambia de sentido una señal. Ahora apunta a la cautela: el nivel de estrés.'),
    ).toBeOnTheScreen();
    expect(
      within(card).getByText('Datos nuevos: estrés financiero (8 de diciembre) y tipos del Tesoro (10 de diciembre).'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('next-edition')).toHaveTextContent('Próxima edición prevista: 12 de diciembre');

    for (const source of ['ofr', 'treasury', 'cftc']) {
      expect(within(screen.getByTestId(`source-${source}`)).getByText('Próximo dato previsto: 12 de diciembre'))
        .toBeOnTheScreen();
    }
  });

  it('says the same in English', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'en' });

    const card = await screen.findByTestId('change-card');
    expect(within(card).getByText('What is new')).toBeOnTheScreen();
    expect(
      within(card).getByText('Since the December 10 edition, the score is down 4.2 points, from +12.9 to +8.7.'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('next-edition')).toHaveTextContent('Next edition expected: December 12');
    expect(within(screen.getByTestId('source-cftc')).getByText('Next data expected: December 12')).toBeOnTheScreen();
    expect(screen.getByTestId('regime-meaning')).toHaveTextContent(READING_EN.regime.meaning as string);
  });

  it('does not announce as still to come a date that has already passed', async () => {
    // Two days later the same edition is still the latest one.
    freezeClock(new Date('2026-12-13T13:00:00Z'));
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const card = await screen.findByTestId('change-card');
    expect(within(card).getByText(READING_ES.change?.summary as string)).toBeOnTheScreen();
    expect(screen.queryByTestId('next-edition')).toBeNull();
    expect(screen.queryByText(/Próximo dato previsto/)).toBeNull();
    expect(within(screen.getByTestId('source-ofr')).getByText('Último dato: 8 de diciembre')).toBeOnTheScreen();
  });

  it('still shows a reading from a Worker that does not send the newer blocks', async () => {
    const older = structuredClone(READING_ES) as Reading;
    delete older.change;
    delete older.next_edition;
    delete older.regime.meaning;
    for (const source of older.sources) {
      delete source.next_expected;
    }
    mockApi({ snapshot: () => jsonResponse(older) });
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const hero = await screen.findByTestId('regime-hero');
    expect(within(hero).getByText('Lectura mixta')).toBeOnTheScreen();
    expect(screen.queryByTestId('regime-meaning')).toBeNull();
    expect(screen.queryByTestId('change-card')).toBeNull();
    expect(screen.queryByText(/Próximo dato previsto/)).toBeNull();
    expect(screen.getByTestId('brief-card')).toBeOnTheScreen();
  });

  it('has nothing to compare the first edition with, but still says when the next one is due', async () => {
    mockApi({ snapshot: () => jsonResponse({ ...READING_ES, change: null }) });
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const card = await screen.findByTestId('change-card');
    expect(within(card).queryByText(/Desde la edición/)).toBeNull();
    expect(screen.getByTestId('next-edition')).toHaveTextContent('Próxima edición prevista: 12 de diciembre');
  });

  describe('sharing', () => {
    let share: jest.SpyInstance;

    beforeEach(() => {
      share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    });

    afterEach(() => {
      share.mockRestore();
      (StoreReview.storeUrl as jest.Mock).mockReturnValue(null);
    });

    it('shares the reading as a short text in the words of the server', async () => {
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'es' });
      // There is nothing to share before the reading arrives.
      expect(screen.queryByTestId('home-share')).toBeNull();

      await screen.findByTestId('regime-hero');
      fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));

      expect(share).toHaveBeenCalledTimes(1);
      expect(share).toHaveBeenCalledWith({
        message: [
          'Lectura del mercado · 11 de diciembre',
          'Lectura mixta (puntuación +9)',
          'Los datos no se decantan: parte del dinero busca rentabilidad y parte busca seguridad.',
          '5 de 8 señales apuntan en la misma dirección.',
          '',
          'DineralFlow describe datos públicos de mercado. No es asesoramiento de inversión.',
        ].join('\n'),
      });
    });

    it('adds the App Store page of the app once it has one', async () => {
      (StoreReview.storeUrl as jest.Mock).mockReturnValue('https://apps.apple.com/app/id0000000000');
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'en' });

      await screen.findByTestId('regime-hero');
      fireEvent.press(screen.getByRole('button', { name: 'Share' }));

      expect(share).toHaveBeenCalledWith({
        message: [
          'Market reading · December 11',
          'Mixed reading (score +9)',
          'The data is not leaning either way: some money is chasing returns and some is seeking safety.',
          '5 of 8 signals point the same way.',
          '',
          'DineralFlow describes public market data. It is not investment advice.',
          'https://apps.apple.com/app/id0000000000',
        ].join('\n'),
      });
    });

    it('stays quiet when the share sheet is closed or fails', async () => {
      share.mockRejectedValue(new Error('User did not share'));
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'es' });

      await screen.findByTestId('regime-hero');
      fireEvent.press(screen.getByTestId('home-share'));
      await act(async () => {});

      expect(screen.queryByTestId('home-error')).toBeNull();
      expect(screen.getByTestId('regime-hero')).toBeOnTheScreen();
    });
  });

  describe('rating prompt', () => {
    const isAvailable = StoreReview.isAvailableAsync as jest.Mock;
    const requestReview = StoreReview.requestReview as jest.Mock;
    const FOUR_EARLIER_DAYS = ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-10'];

    // Lets the pending storage reads finish, then moves the clock.
    async function wait(milliseconds: number) {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(milliseconds);
      });
    }

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date('2026-12-11T13:00:00Z') });
      isAvailable.mockResolvedValue(true);
    });

    afterEach(() => {
      isAvailable.mockResolvedValue(false);
    });

    it('asks for a rating on the fifth day a reading is opened, a few seconds in', async () => {
      await AsyncStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify({ days: FOUR_EARLIER_DAYS, askedAt: null }));
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'es' });
      await wait(0);
      expect(screen.getByTestId('regime-hero')).toBeOnTheScreen();

      await wait(REVIEW_PROMPT_DELAY_MS - 100);
      expect(requestReview).not.toHaveBeenCalled();

      await wait(200);
      expect(requestReview).toHaveBeenCalledTimes(1);
      // The count starts again and the date of the request is kept.
      expect(JSON.parse((await AsyncStorage.getItem(REVIEW_STORAGE_KEY)) as string)).toEqual({
        days: [],
        askedAt: '2026-12-11T13:00:06.000Z',
      });
    });

    it('does not ask a reader who has only just started', async () => {
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'es' });
      await wait(0);
      await wait(REVIEW_PROMPT_DELAY_MS * 2);

      expect(requestReview).not.toHaveBeenCalled();
      expect(JSON.parse((await AsyncStorage.getItem(REVIEW_STORAGE_KEY)) as string)).toEqual({
        days: ['2026-12-11'],
        askedAt: null,
      });
    });

    it('does not ask a reader who leaves the screen first', async () => {
      await AsyncStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify({ days: FOUR_EARLIER_DAYS, askedAt: null }));
      mockApi();
      const view = renderWithProviders(<HomeScreen />, { language: 'es' });
      await wait(1000);
      view.unmount();
      await wait(REVIEW_PROMPT_DELAY_MS * 2);

      expect(requestReview).not.toHaveBeenCalled();
    });

    it('counts a day on which the app is only brought back to the front', async () => {
      const appState = captureAppState();
      mockApi();
      renderWithProviders(<HomeScreen />, { language: 'es' });
      await wait(0);

      // The same time the next day: the app was never closed.
      jest.setSystemTime(new Date('2026-12-12T13:00:00Z'));
      await act(async () => {
        appState.emit('active');
      });
      await wait(0);
      appState.release();

      expect(JSON.parse((await AsyncStorage.getItem(REVIEW_STORAGE_KEY)) as string)).toEqual({
        days: ['2026-12-11', '2026-12-12'],
        askedAt: null,
      });
      expect(requestReview).not.toHaveBeenCalled();
    });

    it('does not count a day on which no reading could be shown', async () => {
      mockApi({ snapshot: () => jsonResponse({ detail: 'reading_not_available' }, 503) });
      renderWithProviders(<HomeScreen />, { language: 'es' });
      await wait(0);
      await wait(REVIEW_PROMPT_DELAY_MS * 2);

      expect(screen.getByTestId('home-error')).toBeOnTheScreen();
      expect(await AsyncStorage.getItem(REVIEW_STORAGE_KEY)).toBeNull();
      expect(requestReview).not.toHaveBeenCalled();
    });
  });

  it('explains that no reading has been published yet and loads it on retry', async () => {
    let published = false;
    mockApi({
      snapshot: () =>
        published ? jsonResponse(READING_ES) : jsonResponse({ detail: 'reading_not_available' }, 503),
    });
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const error = await screen.findByTestId('home-error');
    expect(within(error).getByText(/Todavía no se ha publicado ninguna lectura/)).toBeOnTheScreen();
    expect(within(error).getByText('Código: reading_not_available')).toBeOnTheScreen();
    expect(screen.queryByTestId('regime-hero')).toBeNull();
    expect(screen.queryByTestId('history-panel')).toBeNull();

    published = true;
    fireEvent.press(screen.getByTestId('home-retry'));

    expect(await screen.findByTestId('regime-hero')).toBeOnTheScreen();
    expect(screen.queryByTestId('home-error')).toBeNull();
  });

  it('refuses a payload from a Worker that still speaks the old contract', async () => {
    mockApi({
      snapshot: () =>
        jsonResponse({ schema_version: 'v1', regime: 'Risk-on', confidence: 72, source_mode: 'demo' }),
    });
    renderWithProviders(<HomeScreen />, { language: 'en' });

    const error = await screen.findByTestId('home-error');
    expect(within(error).getByText(/Update the app/)).toBeOnTheScreen();
    expect(within(error).getByText('Code: incompatible_reading')).toBeOnTheScreen();
    expect(screen.queryByTestId('regime-hero')).toBeNull();
  });

  it('shows the stored reading and says so when the server cannot be reached', async () => {
    await writeReadingCache({
      apiBaseUrl: API_BASE_URL,
      language: 'es',
      reading: READING_ES,
      savedAt: '2026-12-11T08:00:00.000Z',
    });
    mockApi({
      snapshot: () => {
        throw new TypeError('Network request failed');
      },
    });
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const hero = await screen.findByTestId('regime-hero');
    expect(within(hero).getByText('Lectura mixta')).toBeOnTheScreen();

    const offline = await screen.findByTestId('home-offline');
    expect(within(offline).getByText(/No hay conexión con el servidor/)).toBeOnTheScreen();
    expect(within(offline).getByText(/recibida el 11 de diciembre/)).toBeOnTheScreen();
    expect(screen.queryByTestId('home-error')).toBeNull();
  });

  it('warns when the latest edition is several days old', async () => {
    freezeClock(new Date('2026-12-20T13:00:00Z'));
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });

    const notice = await screen.findByTestId('home-old-edition');
    expect(within(notice).getByText(/La última edición es del 11 de diciembre/)).toBeOnTheScreen();
  });

  it('reloads the reading in the new language and never mixes the two', async () => {
    const api = mockApi();
    renderWithProviders(
      <>
        <HomeScreen />
        <LanguageSwitcher />
      </>,
      { language: 'es' },
    );

    expect(within(await screen.findByTestId('regime-hero')).getByText('Lectura mixta')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('language-en'));

    // The Spanish reading leaves the screen at once, before the English one arrives.
    expect(screen.queryByTestId('regime-hero')).toBeNull();
    expect(screen.queryAllByText('Lectura mixta')).toHaveLength(0);
    expect(screen.getByText('Market reading')).toBeOnTheScreen();
    expect(screen.getByTestId('home-loading')).toBeOnTheScreen();

    expect(within(await screen.findByTestId('regime-hero')).getByText('Mixed reading')).toBeOnTheScreen();
    await screen.findByTestId('history-edition-2026-12-11');
    expect(screen.queryAllByText('Sin dirección clara')).toHaveLength(0);
    expect(screen.queryAllByText('Lectura mixta')).toHaveLength(0);
    expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/snapshot?lang=en`);
    await waitFor(() => {
      expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/history?window=7d&lang=en`);
    });
  });

  it('opens the method and the legal texts from the footer', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es' });
    await screen.findByTestId('regime-hero');

    for (const name of ['Cómo se calcula la lectura', 'Fuentes', 'Aviso financiero', 'Términos', 'Privacidad']) {
      fireEvent.press(screen.getByRole('link', { name }));
    }

    expect(mockRouter.push.mock.calls.map(([href]) => href)).toEqual([
      '/method',
      '/legal/sources',
      '/legal/disclaimer',
      '/legal/terms',
      '/legal/privacy',
    ]);
  });

  it.each([
    ['es', 'Ayuda y contacto'],
    ['en', 'Help and contact'],
  ] as const)('opens the help page of the backend in the browser, in %s', async (language, name) => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language });
    await screen.findByTestId('regime-hero');

    fireEvent.press(screen.getByRole('link', { name }));

    expect((Linking.openURL as jest.Mock).mock.calls).toEqual([[`${API_BASE_URL}/support?lang=${language}`]]);
    // It leaves the app: nothing is pushed on top of the reading.
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('opens the page of a source, and only if it is a web address', async () => {
    const tampered = structuredClone(READING_ES) as Reading;
    tampered.sources[1].url = 'javascript:alert(1)';
    mockApi({ snapshot: () => jsonResponse(tampered) });
    renderWithProviders(<HomeScreen />, { language: 'es' });
    await screen.findByTestId('regime-hero');

    fireEvent.press(screen.getByTestId(`source-${tampered.sources[1].key}`));
    expect(Linking.openURL).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId(`source-${tampered.sources[0].key}`));
    expect((Linking.openURL as jest.Mock).mock.calls).toEqual([[READING_ES.sources[0].url]]);
    expect(READING_ES.sources[0].url).toMatch(/^https:\/\//);
  });
});
