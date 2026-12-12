import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { getLocales } from 'expo-localization';
import { Pressable, Text } from 'react-native';

import { detectDeviceLanguage, LanguageProvider, useLanguage } from '@/lib/language';

const getLocalesMock = getLocales as jest.Mock;

function setDeviceLanguages(...codes: (string | null)[]) {
  getLocalesMock.mockReturnValue(codes.map((languageCode) => ({ languageCode, languageTag: languageCode })));
}

function Probe() {
  const { language, setLanguage } = useLanguage();

  return (
    <>
      <Text testID="language">{language}</Text>
      <Pressable testID="pick-en" onPress={() => setLanguage('en')} />
      <Pressable testID="pick-es" onPress={() => setLanguage('es')} />
    </>
  );
}

describe('language', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    setDeviceLanguages('en');
  });

  describe('device language', () => {
    it('follows the first language of the phone', () => {
      setDeviceLanguages('es', 'en');
      expect(detectDeviceLanguage()).toBe('es');

      setDeviceLanguages('en', 'es');
      expect(detectDeviceLanguage()).toBe('en');
    });

    it('takes the first language of the list that the app speaks', () => {
      // Catalan first, Spanish second: Spanish, not the English fallback.
      setDeviceLanguages('ca', 'es', 'en');
      expect(detectDeviceLanguage()).toBe('es');

      setDeviceLanguages('fr', 'de', 'en', 'es');
      expect(detectDeviceLanguage()).toBe('en');
    });

    it('falls back to English when the phone speaks neither', () => {
      setDeviceLanguages('fr', 'de');
      expect(detectDeviceLanguage()).toBe('en');

      setDeviceLanguages(null);
      expect(detectDeviceLanguage()).toBe('en');

      getLocalesMock.mockReturnValue([]);
      expect(detectDeviceLanguage()).toBe('en');
    });

    it('falls back to English when the phone cannot be asked', () => {
      getLocalesMock.mockImplementation(() => {
        throw new Error('native module missing');
      });
      expect(detectDeviceLanguage()).toBe('en');
    });
  });

  describe('provider', () => {
    it('starts in the language of the phone', async () => {
      setDeviceLanguages('es');
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      expect(await screen.findByTestId('language')).toHaveTextContent('es');
    });

    it('prefers the language picked in the app over the phone language', async () => {
      setDeviceLanguages('es');
      await AsyncStorage.setItem('dineralflow.language', 'en');
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      expect(await screen.findByTestId('language')).toHaveTextContent('en');
    });

    it('ignores a stored value it does not know', async () => {
      setDeviceLanguages('es');
      await AsyncStorage.setItem('dineralflow.language', 'fr');
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      expect(await screen.findByTestId('language')).toHaveTextContent('es');
    });

    it('shows nothing until the stored choice has been read', async () => {
      setDeviceLanguages('es');
      await AsyncStorage.setItem('dineralflow.language', 'en');
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      // Rendering in Spanish first would send a request in the wrong language.
      expect(screen.queryByTestId('language')).toBeNull();
      expect(await screen.findByTestId('language')).toHaveTextContent('en');
    });

    it('still starts when the storage cannot be read', async () => {
      setDeviceLanguages('es');
      (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );

      expect(await screen.findByTestId('language')).toHaveTextContent('es');
    });

    it('changes language at once and remembers the choice', async () => {
      setDeviceLanguages('es');
      render(
        <LanguageProvider>
          <Probe />
        </LanguageProvider>,
      );
      await screen.findByTestId('language');

      fireEvent.press(screen.getByTestId('pick-en'));

      expect(screen.getByTestId('language')).toHaveTextContent('en');
      await waitFor(async () => {
        expect(await AsyncStorage.getItem('dineralflow.language')).toBe('en');
      });
    });

    it('uses a fixed language when one is given', () => {
      setDeviceLanguages('en');
      render(
        <LanguageProvider initialLanguage="es">
          <Probe />
        </LanguageProvider>,
      );

      expect(screen.getByTestId('language')).toHaveTextContent('es');
    });
  });
});
