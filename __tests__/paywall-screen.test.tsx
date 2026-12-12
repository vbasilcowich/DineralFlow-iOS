import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking } from 'react-native';

import PaywallScreen from '@/app/paywall';
import { createFreeEntitlements, type Entitlements } from '@/lib/monetization';
import {
  createMockSubscriptionDriver,
  createUnavailableSubscriptionDriver,
  type EntitlementsCache,
} from '@/lib/subscription-driver';

import {
  createFakeDriver,
  createPremiumDriver,
  renderWithProviders,
  setEnv,
  STORE_OFFERS,
  storePremium,
} from './support/harness';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockParams: Record<string, string | string[] | undefined> = {};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

function memoryCache(): EntitlementsCache {
  let stored: Entitlements | null = null;
  return {
    read: async () => stored,
    write: async (entitlements) => {
      stored = entitlements;
    },
    clear: async () => {
      stored = null;
    },
  };
}

function developmentDriver() {
  return createMockSubscriptionDriver(memoryCache(), { provider: 'mock', status: 'mock', canPurchase: true });
}

// Titles of the features, in the order the screen lists them.
function featureTitles(): string[] {
  const card = screen.getByTestId('paywall-features');
  return ['Detalle por indicador', 'Archivo completo', 'Indicator detail', 'Full archive']
    .filter((title) => within(card).queryByText(title))
    .sort((left, right) => {
      const texts = within(card)
        .getAllByText(/./)
        .map((node) => node.props.children as string);
      return texts.indexOf(left) - texts.indexOf(right);
    });
}

describe('paywall screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
  });

  describe('with the App Store', () => {
    it('shows each plan with the price the store charges and its period', async () => {
      const driver = createFakeDriver();
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      expect(screen.getByText('DineralFlow Premium')).toBeOnTheScreen();
      expect(screen.getByText('Más detalle sobre la misma lectura. Sin anuncios y sin crear una cuenta.'))
        .toBeOnTheScreen();

      const annual = await screen.findByTestId('paywall-plan-annual');
      expect(screen.getByTestId('paywall-price-annual')).toHaveTextContent('39,99 € al año');
      expect(within(annual).getByText('Anual')).toBeOnTheScreen();
      expect(within(annual).getByText('Equivale a 3,33 € al mes')).toBeOnTheScreen();
      expect(within(annual).getByText('7 días de prueba gratis')).toBeOnTheScreen();
      expect(within(annual).getByText('Después, 39,99 € al año.')).toBeOnTheScreen();
      expect(within(screen.getByTestId('paywall-buy-annual')).getByText('Empezar la prueba gratis')).toBeOnTheScreen();

      const monthly = screen.getByTestId('paywall-plan-monthly');
      expect(screen.getByTestId('paywall-price-monthly')).toHaveTextContent('4,99 € al mes');
      expect(within(monthly).queryByText(/prueba gratis/)).toBeNull();
      expect(within(monthly).queryByText(/Equivale/)).toBeNull();
      expect(within(screen.getByTestId('paywall-buy-monthly')).getByText('Suscribirme')).toBeOnTheScreen();

      // The renewal terms Apple asks for, and the trial terms because one is on offer.
      const plans = screen.getByTestId('paywall-plans');
      expect(within(plans).getByText(/se renueva automáticamente salvo que la canceles al menos 24 horas antes/))
        .toBeOnTheScreen();
      expect(within(plans).getByText(/Si cancelas al menos 24 horas antes de que termine la prueba/))
        .toBeOnTheScreen();

      expect(screen.queryByTestId('paywall-sample-notice')).toBeNull();
      expect(screen.queryByTestId('paywall-active')).toBeNull();
      expect(driver.loadOffers).toHaveBeenCalledWith('es');
    });

    it('mentions no trial when the store offers none', async () => {
      const driver = createFakeDriver({
        loadOffers: jest.fn(async () => STORE_OFFERS.map((offer) => ({ ...offer, trial: null }))),
      });
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      const annual = await screen.findByTestId('paywall-plan-annual');
      expect(within(annual).queryByText(/prueba/)).toBeNull();
      expect(within(screen.getByTestId('paywall-buy-annual')).getByText('Suscribirme')).toBeOnTheScreen();
      expect(screen.queryByText(/antes de que termine la prueba/)).toBeNull();
      expect(screen.getByText(/se renueva automáticamente/)).toBeOnTheScreen();
    });

    it('lists what Premium adds, starting with what the reader came for', async () => {
      mockParams = { feature: 'full_archive' };
      renderWithProviders(<PaywallScreen />, { language: 'es' });
      await screen.findByTestId('paywall-plan-annual');

      expect(featureTitles()).toEqual(['Archivo completo', 'Detalle por indicador']);
      expect(
        screen.getByText('La lectura diaria, sus claves, el detalle del estrés y las fuentes siguen siendo gratis.'),
      ).toBeOnTheScreen();
    });

    it('keeps the usual order for an unknown or missing feature', async () => {
      mockParams = { feature: ['alerts'] };
      renderWithProviders(<PaywallScreen />, { language: 'en' });
      await screen.findByTestId('paywall-plan-annual');

      expect(featureTitles()).toEqual(['Indicator detail', 'Full archive']);
      expect(screen.getByTestId('paywall-price-annual')).toHaveTextContent('39,99 € per year');
      expect(within(screen.getByTestId('paywall-plan-annual')).getByText('7-day free trial')).toBeOnTheScreen();
    });

    it('activates Premium after a purchase and shows when it renews', async () => {
      const driver = createFakeDriver({
        purchase: jest.fn(async (plan) =>
          storePremium({ plan, expiresAt: new Date(2027, 11, 11, 12).toISOString(), willRenew: true }),
        ),
      });
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      fireEvent.press(await screen.findByTestId('paywall-buy-annual'));

      const active = await screen.findByTestId('paywall-active');
      expect(driver.purchase).toHaveBeenCalledWith('annual');
      expect(within(active).getByText('Premium está activo')).toBeOnTheScreen();
      expect(within(active).getByText('Plan anual')).toBeOnTheScreen();
      expect(screen.getByTestId('paywall-renewal')).toHaveTextContent('Se renueva el 11 de diciembre de 2027');
      expect(within(screen.getByTestId('paywall-notice')).getByText('Gracias. Premium ya está activo.'))
        .toBeOnTheScreen();

      // Nothing more to sell to a subscriber, and no test controls.
      expect(screen.queryByTestId('paywall-plans')).toBeNull();
      expect(screen.queryByTestId('paywall-reset-free')).toBeNull();
      expect(within(active).queryByText(/modo de desarrollo/)).toBeNull();
    });

    it('lets one purchase run at a time', async () => {
      const driver = createFakeDriver({ purchase: jest.fn(() => new Promise<Entitlements>(() => {})) });
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      fireEvent.press(await screen.findByTestId('paywall-buy-monthly'));

      await waitFor(() => expect(screen.getByTestId('paywall-buy-annual')).toBeDisabled());
      expect(screen.getByTestId('paywall-buy-monthly')).toBeDisabled();
      expect(screen.getByTestId('paywall-restore-purchases')).toBeDisabled();

      fireEvent.press(screen.getByTestId('paywall-buy-annual'));
      expect(driver.purchase).toHaveBeenCalledTimes(1);
    });

    it('stays quiet when the purchase sheet is closed and explains a real failure', async () => {
      const purchase = jest
        .fn<Promise<Entitlements>, []>()
        .mockRejectedValueOnce(new Error('purchase_cancelled'))
        .mockRejectedValueOnce(new Error('payment_pending'))
        .mockRejectedValueOnce(new Error('something_new'));
      renderWithProviders(<PaywallScreen />, { language: 'es', driver: createFakeDriver({ purchase }) });

      fireEvent.press(await screen.findByTestId('paywall-buy-annual'));
      await waitFor(() => expect(screen.getByTestId('paywall-buy-annual')).not.toBeDisabled());
      expect(screen.queryByTestId('paywall-notice')).toBeNull();

      fireEvent.press(screen.getByTestId('paywall-buy-annual'));
      expect(await screen.findByText(/El pago está pendiente de aprobación/)).toBeOnTheScreen();

      fireEvent.press(screen.getByTestId('paywall-buy-annual'));
      expect(await screen.findByText('No se ha podido completar la operación. Vuelve a intentarlo.'))
        .toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-active')).toBeNull();
    });

    it('restores a subscription bought before', async () => {
      const restore = jest
        .fn<Promise<Entitlements>, []>()
        .mockResolvedValueOnce(createFreeEntitlements())
        .mockResolvedValueOnce(storePremium());
      renderWithProviders(<PaywallScreen />, { language: 'es', driver: createFakeDriver({ restore }) });

      fireEvent.press(await screen.findByTestId('paywall-restore-purchases'));
      expect(
        await screen.findByText('No hay ninguna suscripción activa que restaurar con esta cuenta de Apple.'),
      ).toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-active')).toBeNull();

      fireEvent.press(screen.getByTestId('paywall-restore-purchases'));
      expect(await screen.findByText('Compra restaurada. Premium está activo.')).toBeOnTheScreen();
      expect(screen.getByTestId('paywall-active')).toBeOnTheScreen();
    });

    it('says that the prices could not be loaded and tries again', async () => {
      const loadOffers = jest
        .fn<Promise<typeof STORE_OFFERS>, []>()
        .mockRejectedValueOnce(new Error('network_error'))
        .mockResolvedValueOnce(STORE_OFFERS);
      renderWithProviders(<PaywallScreen />, { language: 'es', driver: createFakeDriver({ loadOffers }) });

      const error = await screen.findByTestId('paywall-offers-error');
      expect(within(error).getByText(/No se han podido cargar los precios\. No hay conexión con la App Store/))
        .toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-plan-annual')).toBeNull();
      // Restoring does not depend on the prices.
      expect(screen.getByTestId('paywall-restore-purchases')).toBeOnTheScreen();

      fireEvent.press(screen.getByTestId('paywall-offers-retry'));
      expect(await screen.findByTestId('paywall-plan-annual')).toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-offers-error')).toBeNull();
    });

    it('shows a subscriber the state of the subscription and the way to manage it', async () => {
      const driver = createPremiumDriver({
        hydrate: jest.fn(async () =>
          storePremium({ plan: 'monthly', expiresAt: new Date(2027, 0, 11, 12).toISOString(), willRenew: false }),
        ),
      });
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      const active = await screen.findByTestId('paywall-active');
      expect(within(active).getByText('Plan mensual')).toBeOnTheScreen();
      expect(screen.getByTestId('paywall-renewal')).toHaveTextContent(
        'Termina el 11 de enero de 2027 y no se renovará',
      );
      expect(screen.queryByTestId('paywall-plans')).toBeNull();
      expect(driver.loadOffers).not.toHaveBeenCalled();

      fireEvent.press(screen.getByTestId('paywall-manage'));
      expect(driver.manageSubscription).toHaveBeenCalledTimes(1);
    });

    it('offers no plans until the store has said whether this is a subscriber', async () => {
      const driver = createFakeDriver({ hydrate: jest.fn(() => new Promise<Entitlements>(() => {})) });
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      expect(await screen.findByTestId('paywall-features')).toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-plans')).toBeNull();
      expect(screen.queryByTestId('paywall-active')).toBeNull();
      expect(driver.loadOffers).not.toHaveBeenCalled();
    });

    it('says until when a free trial runs', async () => {
      const driver = createPremiumDriver({
        hydrate: jest.fn(async () =>
          storePremium({ inTrial: true, expiresAt: new Date(2026, 11, 18, 12).toISOString() }),
        ),
      });
      renderWithProviders(<PaywallScreen />, { language: 'en', driver });

      await screen.findByTestId('paywall-active');
      expect(screen.getByTestId('paywall-renewal')).toHaveTextContent('Free trial until December 18, 2026');
      expect(screen.getByText('Annual plan')).toBeOnTheScreen();
    });

    it('opens the terms and the privacy policy', async () => {
      renderWithProviders(<PaywallScreen />, { language: 'es' });
      await screen.findByTestId('paywall-plan-annual');

      fireEvent.press(screen.getByTestId('paywall-open-terms'));
      fireEvent.press(screen.getByTestId('paywall-open-privacy'));

      expect(mockRouter.push.mock.calls.map(([href]) => href)).toEqual(['/legal/terms', '/legal/privacy']);
    });

    it('offers help next to the plans, on the page the backend serves', async () => {
      const original = process.env.EXPO_PUBLIC_API_BASE_URL;
      setEnv('EXPO_PUBLIC_API_BASE_URL', 'https://api.example.test');
      renderWithProviders(<PaywallScreen />, { language: 'es' });
      await screen.findByTestId('paywall-plan-annual');

      fireEvent.press(screen.getByRole('link', { name: 'Ayuda y contacto' }));
      setEnv('EXPO_PUBLIC_API_BASE_URL', original);

      expect((Linking.openURL as jest.Mock).mock.calls).toEqual([['https://api.example.test/support?lang=es']]);
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it('goes back to where the reader came from', async () => {
      renderWithProviders(<PaywallScreen />, { language: 'es' });
      await screen.findByTestId('paywall-plan-annual');

      fireEvent.press(screen.getByTestId('back-button'));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);

      // Opened from a link, with nothing underneath: go to the reading.
      mockRouter.canGoBack.mockReturnValueOnce(false);
      fireEvent.press(screen.getByTestId('back-button'));
      expect(mockRouter.replace).toHaveBeenCalledWith('/');
    });
  });

  describe('in development', () => {
    it('marks the prices as examples, and the subscription as a test', async () => {
      renderWithProviders(<PaywallScreen />, { language: 'es', driver: developmentDriver() });

      expect(await screen.findByTestId('paywall-sample-notice')).toHaveTextContent(
        'Modo de desarrollo: estos precios son de ejemplo y no se cobra nada.',
      );
      expect(screen.getByTestId('paywall-price-annual')).toHaveTextContent(/^39,99\s€ al año$/);
      expect(screen.getByTestId('paywall-price-monthly')).toHaveTextContent(/^4,99\s€ al mes$/);

      fireEvent.press(screen.getByTestId('paywall-buy-annual'));

      const active = await screen.findByTestId('paywall-active');
      expect(within(active).getByText('Suscripción de prueba (modo de desarrollo)')).toBeOnTheScreen();
      expect(within(active).getByText('Plan anual')).toBeOnTheScreen();
      // A test subscription has no end date and no App Store sheet.
      expect(screen.queryByTestId('paywall-renewal')).toBeNull();
      expect(screen.queryByTestId('paywall-manage')).toBeNull();

      fireEvent.press(screen.getByTestId('paywall-reset-free'));
      expect(await screen.findByTestId('paywall-plan-annual')).toBeOnTheScreen();
      expect(screen.queryByTestId('paywall-active')).toBeNull();
      expect(screen.queryByTestId('paywall-notice')).toBeNull();
    });
  });

  describe('without billing', () => {
    it('offers nothing to buy in a build that has no real billing', async () => {
      const driver = createUnavailableSubscriptionDriver({
        provider: 'mock',
        status: 'missing_configuration',
        canPurchase: false,
      });
      const loadOffers = jest.spyOn(driver, 'loadOffers');
      renderWithProviders(<PaywallScreen />, { language: 'es', driver });

      expect(await screen.findByTestId('paywall-unavailable')).toHaveTextContent(
        'Las compras no están disponibles en esta versión de la app.',
      );
      expect(screen.queryByTestId('paywall-plans')).toBeNull();
      expect(screen.queryByTestId('paywall-buy-annual')).toBeNull();
      expect(screen.queryByTestId('paywall-restore-purchases')).toBeNull();
      expect(loadOffers).not.toHaveBeenCalled();
      // What Premium is stays explained.
      expect(screen.getByTestId('paywall-features')).toBeOnTheScreen();
    });

    it('explains that Expo Go cannot buy', async () => {
      const driver = createUnavailableSubscriptionDriver({
        provider: 'revenuecat',
        status: 'requires_native_build',
        canPurchase: false,
      });
      renderWithProviders(<PaywallScreen />, { language: 'en', driver });

      expect(await screen.findByTestId('paywall-unavailable')).toHaveTextContent(
        'Purchases need a native build of the app. They do not work in Expo Go.',
      );
    });
  });
});
