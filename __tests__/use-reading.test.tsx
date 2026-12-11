import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useEffect, type ReactNode } from 'react';

import { useReading } from '@/hooks/use-reading';
import { LanguageProvider, useLanguage, type AppLanguage } from '@/lib/language';
import { readReadingCache, writeReadingCache } from '@/lib/reading-cache';

import {
  API_BASE_URL,
  captureAppState,
  jsonResponse,
  mockApi,
  mockFetch,
  READING_EN,
  READING_ES,
  requestedUrls,
} from './support/harness';

// Lets a test change the language from outside the tree.
let switchLanguage: (language: AppLanguage) => void = () => {};

function LanguageHandle() {
  const { setLanguage } = useLanguage();
  useEffect(() => {
    switchLanguage = setLanguage;
  }, [setLanguage]);
  return null;
}

function renderReading(language: AppLanguage = 'es') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageProvider initialLanguage={language}>
      <LanguageHandle />
      {children}
    </LanguageProvider>
  );
  return renderHook(() => useReading(), { wrapper });
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

const SAVED_AT = '2026-12-11T08:00:00.000Z';

describe('useReading', () => {
  beforeEach(async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = API_BASE_URL;
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('loads the reading and keeps a copy on the device', async () => {
    const api = mockApi();
    const { result } = renderReading('es');

    expect(result.current).toMatchObject({ status: 'loading', reading: null, origin: 'none', errorCode: null });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.reading).toBe(READING_ES);
    expect(result.current.origin).toBe('network');
    expect(result.current.errorCode).toBeNull();
    expect(result.current.isRefreshing).toBe(false);
    expect(Number.isNaN(Date.parse(result.current.receivedAt ?? ''))).toBe(false);
    expect(requestedUrls(api)).toEqual([`${API_BASE_URL}/api/dashboard/snapshot?lang=es`]);

    await waitFor(async () => {
      expect((await readReadingCache(API_BASE_URL, 'es'))?.reading).toEqual(READING_ES);
    });
  });

  it('shows the stored reading first and replaces it with the fresh one', async () => {
    const stored = { ...READING_ES, edition_date: '2026-12-10' };
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'es', reading: stored, savedAt: SAVED_AT });
    const answer = deferred<Response>();
    mockFetch(() => answer.promise);
    const { result } = renderReading('es');

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.reading?.edition_date).toBe('2026-12-10');
    expect(result.current.origin).toBe('cache');
    expect(result.current.receivedAt).toBe(SAVED_AT);
    // The check for a newer edition runs without a spinner.
    expect(result.current.isRefreshing).toBe(false);

    await act(async () => {
      answer.resolve(jsonResponse(READING_ES));
      await answer.promise;
    });

    await waitFor(() => expect(result.current.origin).toBe('network'));
    expect(result.current.reading?.edition_date).toBe('2026-12-11');
    expect(result.current.errorCode).toBeNull();
  });

  it('keeps the stored reading on screen when the server cannot be reached', async () => {
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'es', reading: READING_ES, savedAt: SAVED_AT });
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    const { result } = renderReading('es');

    await waitFor(() => expect(result.current.errorCode).toBe('network_error'));
    expect(result.current.status).toBe('ready');
    expect(result.current.reading).toEqual(READING_ES);
    expect(result.current.origin).toBe('cache');
    expect(result.current.receivedAt).toBe(SAVED_AT);
  });

  it('reports the failure when there is nothing to show', async () => {
    mockApi({ snapshot: () => jsonResponse({ detail: 'reading_not_available' }, 503) });
    const { result } = renderReading('es');

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({
      reading: null,
      origin: 'none',
      receivedAt: null,
      errorCode: 'reading_not_available',
      isRefreshing: false,
    });
  });

  it('does not use a reading stored for another backend or another language', async () => {
    await writeReadingCache({
      apiBaseUrl: 'https://old.example.test',
      language: 'es',
      reading: READING_ES,
      savedAt: SAVED_AT,
    });
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'en', reading: READING_EN, savedAt: SAVED_AT });
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    const { result } = renderReading('es');

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.reading).toBeNull();
  });

  it('goes back to loading when the reader retries after a failure', async () => {
    let online = false;
    mockApi({
      snapshot: () => {
        if (!online) {
          throw new TypeError('Network request failed');
        }
        return jsonResponse(READING_ES);
      },
    });
    const { result } = renderReading('es');
    await waitFor(() => expect(result.current.status).toBe('error'));

    online = true;
    act(() => result.current.refresh());
    expect(result.current.status).toBe('loading');
    expect(result.current.errorCode).toBeNull();

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.reading).toBe(READING_ES);
  });

  it('shows a spinner only for a refresh the reader asked for', async () => {
    const api = mockApi();
    const { result } = renderReading('es');
    await waitFor(() => expect(result.current.status).toBe('ready'));

    const answer = deferred<Response>();
    api.mockImplementationOnce(() => answer.promise);
    act(() => result.current.refresh());

    expect(result.current.isRefreshing).toBe(true);
    expect(result.current.status).toBe('ready');
    expect(result.current.reading).toBe(READING_ES);

    await act(async () => {
      answer.resolve(jsonResponse({ ...READING_ES, edition_date: '2026-12-12' }));
      await answer.promise;
    });
    await waitFor(() => expect(result.current.isRefreshing).toBe(false));
    expect(result.current.reading?.edition_date).toBe('2026-12-12');
  });

  it('keeps the reading and explains itself when a refresh fails', async () => {
    const api = mockApi();
    const { result } = renderReading('es');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const receivedAt = result.current.receivedAt;

    api.mockImplementationOnce(async () => jsonResponse({ detail: 'internal_error' }, 500));
    act(() => result.current.refresh());

    await waitFor(() => expect(result.current.errorCode).toBe('internal_error'));
    expect(result.current.status).toBe('ready');
    expect(result.current.reading).toBe(READING_ES);
    expect(result.current.origin).toBe('network');
    expect(result.current.receivedAt).toBe(receivedAt);
    expect(result.current.isRefreshing).toBe(false);

    // The next refresh that works clears the warning.
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.errorCode).toBeNull());
  });

  it('never shows a reading in one language under the other', async () => {
    const english = deferred<Response>();
    const api = mockApi({
      snapshot: (language) => (language === 'en' ? english.promise : jsonResponse(READING_ES)),
    });
    const { result } = renderReading('es');
    await waitFor(() => expect(result.current.reading?.lang).toBe('es'));

    act(() => switchLanguage('en'));

    // The Spanish reading is gone at once; the English one has not arrived.
    expect(result.current.status).toBe('loading');
    expect(result.current.reading).toBeNull();

    await act(async () => {
      english.resolve(jsonResponse(READING_EN));
      await english.promise;
    });
    await waitFor(() => expect(result.current.reading?.lang).toBe('en'));
    expect(requestedUrls(api)).toEqual([
      `${API_BASE_URL}/api/dashboard/snapshot?lang=es`,
      `${API_BASE_URL}/api/dashboard/snapshot?lang=en`,
    ]);
  });

  it('ignores an answer that arrives after the language has changed', async () => {
    const spanish = deferred<Response>();
    mockApi({
      snapshot: (language) => (language === 'es' ? spanish.promise : jsonResponse(READING_EN)),
    });
    const { result } = renderReading('es');
    expect(result.current.status).toBe('loading');

    act(() => switchLanguage('en'));
    await waitFor(() => expect(result.current.reading?.lang).toBe('en'));

    // The slow Spanish answer finally arrives. It must change nothing.
    await act(async () => {
      spanish.resolve(jsonResponse(READING_ES));
      await spanish.promise;
    });
    expect(result.current.reading?.lang).toBe('en');
    expect(result.current.reading?.regime.label).toBe('Mixed reading');
    expect(await readReadingCache(API_BASE_URL, 'es')).toBeNull();
  });

  it('ignores an answer that arrives after the screen is gone', async () => {
    const answer = deferred<Response>();
    mockFetch(() => answer.promise);
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { result, unmount } = renderReading('es');
    expect(result.current.status).toBe('loading');

    unmount();
    await act(async () => {
      answer.resolve(jsonResponse(READING_ES));
      await answer.promise;
    });

    expect(await readReadingCache(API_BASE_URL, 'es')).toBeNull();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  describe('coming back to the app', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('checks for a new edition only after a quarter of an hour, and silently', async () => {
      const appState = captureAppState();
      let now = Date.parse('2026-12-11T13:00:00Z');
      jest.spyOn(Date, 'now').mockImplementation(() => now);
      const api = mockApi();
      const { result, unmount } = renderReading('es');

      try {
        await waitFor(() => expect(result.current.status).toBe('ready'));
        expect(api).toHaveBeenCalledTimes(1);

        // Back after five minutes: nothing to do.
        now += 5 * 60 * 1000;
        act(() => appState.emit('active'));
        expect(api).toHaveBeenCalledTimes(1);

        // Going to the background never triggers a request.
        now += 60 * 60 * 1000;
        act(() => appState.emit('background'));
        expect(api).toHaveBeenCalledTimes(1);

        const answer = deferred<Response>();
        api.mockImplementationOnce(() => answer.promise);
        act(() => appState.emit('active'));
        expect(api).toHaveBeenCalledTimes(2);
        expect(result.current.isRefreshing).toBe(false);
        expect(result.current.reading).toBe(READING_ES);

        await act(async () => {
          answer.resolve(jsonResponse({ ...READING_ES, edition_date: '2026-12-12' }));
          await answer.promise;
        });
        await waitFor(() => expect(result.current.reading?.edition_date).toBe('2026-12-12'));

        unmount();
        expect(appState.listeners()).toBe(0);
      } finally {
        appState.release();
      }
    });
  });
});
