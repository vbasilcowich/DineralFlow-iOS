import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type AppLanguage = 'en' | 'es';

const STORAGE_KEY = 'dineralflow.language';
const FALLBACK_LANGUAGE: AppLanguage = 'en';

type LanguageContextValue = {
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: FALLBACK_LANGUAGE,
  setLanguage: () => {},
});

function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'es';
}

// The first language of the phone's own list that the app speaks. Someone
// whose phone is in Catalan with Spanish second gets Spanish, not English.
export function detectDeviceLanguage(): AppLanguage {
  try {
    for (const locale of getLocales()) {
      if (isAppLanguage(locale.languageCode)) {
        return locale.languageCode;
      }
    }
  } catch {
    // Without the native module (a test, for example) fall through.
  }
  return FALLBACK_LANGUAGE;
}

type LanguageProviderProps = {
  children: ReactNode;
  // Fixes the language and skips the stored choice. Meant for tests.
  initialLanguage?: AppLanguage;
};

export function LanguageProvider({ children, initialLanguage }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<AppLanguage>(() => initialLanguage ?? detectDeviceLanguage());
  const [isHydrated, setIsHydrated] = useState(initialLanguage !== undefined);

  useEffect(() => {
    if (isHydrated) {
      return;
    }

    let mounted = true;

    // A language picked in the app wins over the phone's language.
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (mounted && isAppLanguage(stored)) {
          setLanguageState(stored);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setIsHydrated(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, [isHydrated]);

  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage: (nextLanguage) => {
      setLanguageState(nextLanguage);
      void AsyncStorage.setItem(STORAGE_KEY, nextLanguage).catch(() => {});
    },
  }), [language]);

  // Wait for the stored choice so the first request already goes out in the
  // right language. It is a local read of a few milliseconds.
  if (!isHydrated) {
    return null;
  }

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
