import { useCallback, useEffect, useState } from 'react';

import { getApiBaseUrl } from '@/lib/api-config';
import { useLanguage } from '@/lib/language';
import { fetchReadingHistory, type HistoryWindow, type ReadingHistory } from '@/lib/reading-api';

export type ReadingHistoryState = {
  status: 'loading' | 'ready' | 'error';
  // The archive of the requested window, or null while it loads or after a failure.
  history: ReadingHistory | null;
  errorCode: string | null;
};

const LOADING_STATE: ReadingHistoryState = { status: 'loading', history: null, errorCode: null };

// What was loaded, tagged with the request it answers.
type StoredState = ReadingHistoryState & { key: string };

// Loads the archive for `window` in the current language, and again whenever
// either of them changes. `latestEdition` is the date of the reading on
// screen: when a new edition arrives, the archive is read again to include it.
export function useReadingHistory(
  window: HistoryWindow,
  latestEdition: string | null = null,
): ReadingHistoryState & { retry: () => void } {
  const { language } = useLanguage();
  const apiBaseUrl = getApiBaseUrl();
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${apiBaseUrl}|${language}|${window}|${latestEdition ?? ''}|${attempt}`;
  const [stored, setStored] = useState<StoredState | null>(null);

  useEffect(() => {
    let active = true;

    fetchReadingHistory(window, language, apiBaseUrl).then(
      (history) => {
        if (active) {
          setStored({ key: requestKey, status: 'ready', history, errorCode: null });
        }
      },
      (error: unknown) => {
        if (active) {
          setStored({
            key: requestKey,
            status: 'error',
            history: null,
            errorCode: error instanceof Error ? error.message : 'unexpected_error',
          });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [apiBaseUrl, language, requestKey, window]);

  const retry = useCallback(() => {
    setAttempt((previous) => previous + 1);
  }, []);

  // An answer to an earlier request (another window or language) is never
  // shown as if it were the one asked for now.
  const state: ReadingHistoryState = stored && stored.key === requestKey ? stored : LOADING_STATE;

  return { status: state.status, history: state.history, errorCode: state.errorCode, retry };
}
