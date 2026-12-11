import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getApiBaseUrl } from '@/lib/api-config';
import { useLanguage } from '@/lib/language';
import { fetchReading, type Reading } from '@/lib/reading-api';
import { readReadingCache, writeReadingCache } from '@/lib/reading-cache';

// Editions change at most every six hours, so coming back to the app only
// triggers a new request after this long.
const FOREGROUND_REFRESH_MS = 15 * 60 * 1000;

export type ReadingState = {
  status: 'loading' | 'ready' | 'error';
  reading: Reading | null;
  // Where the reading on screen came from.
  origin: 'none' | 'network' | 'cache';
  // When the reading on screen was received from the server.
  receivedAt: string | null;
  // Code of the last failed request. It stays set while an older reading is
  // still on screen, so the screen can say that it could not update.
  errorCode: string | null;
  // True only while a refresh the reader asked for is running. Refreshes the
  // app starts on its own (after showing the stored reading, or on coming
  // back to the app) are silent.
  isRefreshing: boolean;
};

const LOADING_STATE: ReadingState = {
  status: 'loading',
  reading: null,
  origin: 'none',
  receivedAt: null,
  errorCode: null,
  isRefreshing: false,
};

// What was loaded, tagged with the backend and language it was loaded for.
type StoredState = ReadingState & { key: string };

export function useReading(): ReadingState & { refresh: () => void } {
  const { language } = useLanguage();
  const apiBaseUrl = getApiBaseUrl();
  const requestKey = `${apiBaseUrl}|${language}`;
  const [stored, setStored] = useState<StoredState | null>(null);
  // Identifies the newest request, so an answer that arrives late (after a
  // language change, for example) is ignored.
  const requestRef = useRef(0);
  const lastAttemptRef = useRef(0);

  const load = useCallback(async (withCache: boolean) => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    lastAttemptRef.current = Date.now();
    const isCurrent = () => requestRef.current === requestId;

    if (withCache) {
      const cached = await readReadingCache(apiBaseUrl, language).catch(() => null);
      if (!isCurrent()) {
        return;
      }
      if (cached) {
        setStored({
          key: requestKey,
          status: 'ready',
          reading: cached.reading,
          origin: 'cache',
          receivedAt: cached.savedAt,
          errorCode: null,
          isRefreshing: false,
        });
      }
    }

    try {
      const reading = await fetchReading(language, apiBaseUrl);
      if (!isCurrent()) {
        return;
      }

      const receivedAt = new Date().toISOString();
      void writeReadingCache({ apiBaseUrl, language, reading, savedAt: receivedAt }).catch(() => {});
      setStored({
        key: requestKey,
        status: 'ready',
        reading,
        origin: 'network',
        receivedAt,
        errorCode: null,
        isRefreshing: false,
      });
    } catch (error) {
      if (!isCurrent()) {
        return;
      }

      const errorCode = error instanceof Error ? error.message : 'unexpected_error';
      setStored((previous) => {
        // Keep whatever reading is already on screen for this language.
        const shown = previous && previous.key === requestKey ? previous : null;
        return {
          key: requestKey,
          status: shown?.reading ? 'ready' : 'error',
          reading: shown?.reading ?? null,
          origin: shown?.origin ?? 'none',
          receivedAt: shown?.receivedAt ?? null,
          errorCode,
          isRefreshing: false,
        };
      });
    }
  }, [apiBaseUrl, language, requestKey]);

  const refresh = useCallback(() => {
    setStored((previous) => {
      if (!previous || previous.key !== requestKey) {
        return previous;
      }
      // With a reading on screen the refresh shows as a spinner above it;
      // with none (after a failed first load) the screen loads again.
      return previous.reading ? { ...previous, isRefreshing: true } : null;
    });
    void load(false);
  }, [load, requestKey]);

  useEffect(() => {
    void load(true);

    const requests = requestRef;
    return () => {
      // Whatever is still in flight belongs to a state that is gone.
      requests.current += 1;
    };
  }, [load]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && Date.now() - lastAttemptRef.current > FOREGROUND_REFRESH_MS) {
        void load(false);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [load]);

  // Until something has been loaded for this language, the screen is loading:
  // a reading in the other language is never shown in its place.
  const state: ReadingState = stored && stored.key === requestKey ? stored : LOADING_STATE;

  return {
    status: state.status,
    reading: state.reading,
    origin: state.origin,
    receivedAt: state.receivedAt,
    errorCode: state.errorCode,
    isRefreshing: state.isRefreshing,
    refresh,
  };
}
