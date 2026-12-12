import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

// The short introduction shown the first time the app is opened. Whether it
// has been seen is kept on the device; it can be opened again from the
// method page.

export const WELCOME_STORAGE_KEY = 'dineralflow.welcome.v1';

type WelcomeContextValue = {
  // True until the device has said whether the introduction was already seen.
  isPending: boolean;
  isVisible: boolean;
  open: () => void;
  close: () => void;
};

const WelcomeContext = createContext<WelcomeContextValue>({
  isPending: false,
  isVisible: false,
  open: () => {},
  close: () => {},
});

export function WelcomeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'pending' | 'visible' | 'hidden'>('pending');

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(WELCOME_STORAGE_KEY)
      .then((seenAt) => {
        if (mounted) {
          setState((current) => (current === 'pending' ? (seenAt ? 'hidden' : 'visible') : current));
        }
      })
      .catch(() => {
        // If the device cannot say, the reader is not held back from the app.
        if (mounted) {
          setState((current) => (current === 'pending' ? 'hidden' : current));
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const value = useMemo<WelcomeContextValue>(
    () => ({
      isPending: state === 'pending',
      isVisible: state === 'visible',
      open: () => setState('visible'),
      close: () => {
        setState('hidden');
        void AsyncStorage.setItem(WELCOME_STORAGE_KEY, new Date().toISOString()).catch(() => {});
      },
    }),
    [state],
  );

  return <WelcomeContext.Provider value={value}>{children}</WelcomeContext.Provider>;
}

export function useWelcome() {
  return useContext(WelcomeContext);
}
