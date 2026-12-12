import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import * as ReactNative from 'react-native';
import { Linking, Text } from 'react-native';

import MethodScreen from '@/app/method';
import LegalDisclaimerScreen from '@/app/legal/disclaimer';
import LegalPrivacyScreen from '@/app/legal/privacy';
import LegalSourcesScreen from '@/app/legal/sources';
import LegalTermsScreen from '@/app/legal/terms';
import { FloatingAppDock } from '@/components/floating-app-dock';
import { Columns } from '@/components/screen';
import { COPY } from '@/lib/copy';
import { LanguageProvider, type AppLanguage } from '@/lib/language';

const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
};
let mockPathname = '/';

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePathname: () => mockPathname,
}));

function renderIn(language: AppLanguage, ui: ReactElement) {
  return render(<LanguageProvider initialLanguage={language}>{ui}</LanguageProvider>);
}

const DEFAULT_WINDOW = ReactNative.Dimensions.get('window');

// Resizes the window the way rotating the device or Split View does.
function setWindowWidth(width: number) {
  const size = { width, height: 900, scale: 2, fontScale: 1 };
  ReactNative.Dimensions.set({ window: size, screen: size });
}

describe('screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = '/';
  });

  afterEach(() => {
    act(() => {
      ReactNative.Dimensions.set({ window: DEFAULT_WINDOW, screen: DEFAULT_WINDOW });
    });
  });

  describe('method', () => {
    it.each(['es', 'en'] as const)('offers the introduction again in %s', (language) => {
      renderIn(language, <MethodScreen />);

      expect(screen.getByRole('button', { name: COPY[language].welcome.replay })).toBeOnTheScreen();
      // Outside the app shell there is no introduction to open: nothing happens.
      fireEvent.press(screen.getByTestId('method-replay-intro'));
      expect(screen.queryByTestId('welcome')).toBeNull();
    });

    it.each(['es', 'en'] as const)('explains every step of the calculation in %s', (language) => {
      renderIn(language, <MethodScreen />);
      const { method } = COPY[language];

      expect(screen.getByRole('header', { name: method.title })).toBeOnTheScreen();
      expect(screen.getByText(method.intro)).toBeOnTheScreen();
      for (const section of method.sections) {
        expect(screen.getByRole('header', { name: section.title })).toBeOnTheScreen();
        for (const paragraph of section.paragraphs) {
          expect(screen.getByText(paragraph)).toBeOnTheScreen();
        }
      }
    });

    it('is free to read: it mentions no lock and no price', () => {
      renderIn('es', <MethodScreen />);

      expect(screen.queryByText(/Premium/)).toBeNull();
      expect(screen.getByTestId('back-button')).toBeOnTheScreen();
    });
  });

  describe('legal texts', () => {
    const documents = [
      ['terms', LegalTermsScreen],
      ['privacy', LegalPrivacyScreen],
      ['sources', LegalSourcesScreen],
      ['disclaimer', LegalDisclaimerScreen],
    ] as const;

    it.each(documents)('shows the %s text in both languages', (name, Document) => {
      for (const language of ['es', 'en'] as const) {
        const view = renderIn(language, <Document />);
        const text = COPY[language].legal[name];

        expect(screen.getByRole('header', { name: text.title })).toBeOnTheScreen();
        expect(screen.getByText(text.body)).toBeOnTheScreen();
        for (const point of text.points) {
          expect(screen.getByText(point)).toBeOnTheScreen();
        }
        view.unmount();
      }
    });

    it('links the terms to the licence agreement of Apple, and nothing else to anywhere', () => {
      for (const language of ['es', 'en'] as const) {
        const view = renderIn(language, <LegalTermsScreen />);
        const [licence] = COPY[language].legal.terms.links ?? [];

        fireEvent.press(screen.getByRole('link', { name: licence.label }));
        expect((Linking.openURL as jest.Mock).mock.calls.at(-1)).toEqual([
          'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/',
        ]);
        view.unmount();
      }

      for (const [name, Document] of documents.filter(([name]) => name !== 'terms')) {
        const view = renderIn('es', <Document />);
        expect(COPY.es.legal[name].links).toBeUndefined();
        expect(screen.queryByRole('link')).toBeNull();
        view.unmount();
      }
    });

    it('describes an app without accounts, adverts or trackers', () => {
      renderIn('es', <LegalPrivacyScreen />);

      expect(screen.getByText(/DineralFlow no tiene cuentas/)).toBeOnTheScreen();
      expect(screen.getByText(/La app no tiene publicidad/)).toBeOnTheScreen();
      expect(screen.getByText(/RevenueCat/)).toBeOnTheScreen();
    });

    it('goes back, or to the reading when opened directly', () => {
      renderIn('es', <LegalTermsScreen />);

      fireEvent.press(screen.getByTestId('back-button'));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);

      mockRouter.canGoBack.mockReturnValueOnce(false);
      fireEvent.press(screen.getByTestId('back-button'));
      expect(mockRouter.replace).toHaveBeenCalledWith('/');
    });
  });

  describe('dock', () => {
    it('leads to the three places of the app and marks where the reader is', () => {
      renderIn('es', <FloatingAppDock />);

      expect(screen.getByTestId('dock-home-button')).toBeSelected();
      expect(screen.getByTestId('dock-method-button')).not.toBeSelected();
      expect(within(screen.getByTestId('dock-home-button')).getByText('Lectura')).toBeOnTheScreen();
      expect(within(screen.getByTestId('dock-method-button')).getByText('Método')).toBeOnTheScreen();
      expect(within(screen.getByTestId('dock-premium-button')).getByText('Premium')).toBeOnTheScreen();
      // No account entry: the app has none.
      expect(screen.queryByTestId('dock-account-button')).toBeNull();

      // From the reading, the other places open on top of it.
      fireEvent.press(screen.getByTestId('dock-method-button'));
      fireEvent.press(screen.getByTestId('dock-premium-button'));
      expect(mockRouter.push.mock.calls.map(([href]) => href)).toEqual(['/method', '/paywall']);
      expect(mockRouter.replace).not.toHaveBeenCalled();

      fireEvent.press(screen.getByTestId('dock-home-button'));
      expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    });

    it('does not navigate to the place the reader is already in', () => {
      mockPathname = '/paywall';
      renderIn('en', <FloatingAppDock />);

      expect(screen.getByTestId('dock-premium-button')).toBeSelected();
      expect(screen.getByTestId('dock-home-button')).not.toBeSelected();

      fireEvent.press(screen.getByTestId('dock-premium-button'));
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it('keeps the reading underneath and never piles screens up', () => {
      mockPathname = '/legal/terms';
      renderIn('es', <FloatingAppDock />);

      // From a screen that is not the reading, nothing is added on top: the
      // reader goes back to the place when it is open underneath, or it
      // takes the place of the screen on top. `__tests__/navigation.test.tsx`
      // checks the result with the real router.
      fireEvent.press(screen.getByTestId('dock-method-button'));
      fireEvent.press(screen.getByTestId('dock-premium-button'));
      fireEvent.press(screen.getByTestId('dock-home-button'));
      expect(mockRouter.dismissTo.mock.calls.map(([href]) => href)).toEqual(['/method', '/paywall', '/']);
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('switches the language of the whole app', () => {
      renderIn('es', <FloatingAppDock />);

      expect(screen.getByTestId('language-es')).toBeSelected();
      expect(screen.getByTestId('language-es')).toHaveProp('accessibilityLabel', 'Español');

      fireEvent.press(screen.getByTestId('language-en'));

      expect(screen.getByTestId('language-en')).toBeSelected();
      expect(screen.getByTestId('language-en')).toHaveProp('accessibilityLabel', 'English');
      expect(within(screen.getByTestId('dock-home-button')).getByText('Reading')).toBeOnTheScreen();
      expect(within(screen.getByTestId('dock-method-button')).getByText('Method')).toBeOnTheScreen();
    });
  });

  describe('layout', () => {
    const columns = (
      <Columns primary={<Text testID="primary">A</Text>} secondary={<Text testID="secondary">B</Text>} />
    );

    // True when the two blocks sit side by side: some container above them
    // lays its children out in a row.
    function sideBySide(): boolean {
      let node = screen.getByTestId('primary').parent;
      while (node) {
        const style = ReactNative.StyleSheet.flatten(node.props?.style) as { flexDirection?: string } | undefined;
        if (style?.flexDirection === 'row') {
          return within(node).queryByTestId('secondary') !== null;
        }
        node = node.parent;
      }
      return false;
    }

    it('stacks the content in one column on an iPhone', () => {
      setWindowWidth(393);
      render(columns);

      expect(sideBySide()).toBe(false);
      expect(screen.getByTestId('primary')).toBeOnTheScreen();
      expect(screen.getByTestId('secondary')).toBeOnTheScreen();
    });

    it('puts the content in two columns on an iPad', () => {
      setWindowWidth(820);
      render(columns);

      expect(sideBySide()).toBe(true);
    });

    it('goes back to one column in a narrow Split View', () => {
      setWindowWidth(507);
      render(columns);

      expect(sideBySide()).toBe(false);
    });

    it('uses two columns from 700 points of width', () => {
      setWindowWidth(699);
      const narrow = render(columns);
      expect(sideBySide()).toBe(false);
      narrow.unmount();

      setWindowWidth(700);
      render(columns);
      expect(sideBySide()).toBe(true);
    });

    it('rearranges itself when the window is resized', () => {
      setWindowWidth(1024);
      render(columns);
      expect(sideBySide()).toBe(true);

      // The app moves into a narrow Split View.
      act(() => setWindowWidth(375));
      expect(sideBySide()).toBe(false);

      act(() => setWindowWidth(1024));
      expect(sideBySide()).toBe(true);
    });
  });
});
