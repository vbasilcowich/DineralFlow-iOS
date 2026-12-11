import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import HomeScreen from '@/app/index';
import { LanguageSwitcher } from '@/components/language-switcher';
import { writeReadingCache } from '@/lib/reading-cache';

import {
  API_BASE_URL,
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

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
}));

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

  it('keeps the detail of each indicator for Premium and says so once', async () => {
    mockApi();
    renderWithProviders(<HomeScreen />, { language: 'es', driver: createFakeDriver() });

    await screen.findByTestId('regime-hero');
    const lock = await screen.findByTestId('premium-lock-indicator_detail');
    expect(within(lock).getByText('Detalle por indicador')).toBeOnTheScreen();

    expect(screen.queryByTestId('signals-card')).toBeNull();
    expect(screen.queryByTestId('flow-us_equities')).toBeNull();
    expect(screen.queryByText('Componentes')).toBeNull();
    expect(screen.queryByText('Rendimiento real a 10 años')).toBeNull();

    fireEvent.press(screen.getByTestId('premium-lock-indicator_detail-cta'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/paywall', params: { feature: 'indicator_detail' } });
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
});
