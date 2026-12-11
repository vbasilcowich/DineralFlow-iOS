import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useEffect, type ReactNode } from 'react';

import { useReadingHistory } from '@/hooks/use-reading-history';
import { LanguageProvider, useLanguage, type AppLanguage } from '@/lib/language';
import type { HistoryWindow } from '@/lib/reading-api';

import {
  API_BASE_URL,
  HISTORY_30D_ES,
  HISTORY_7D_EN,
  HISTORY_7D_ES,
  jsonResponse,
  mockApi,
  requestedUrls,
} from './support/harness';

let switchLanguage: (language: AppLanguage) => void = () => {};

function LanguageHandle() {
  const { setLanguage } = useLanguage();
  useEffect(() => {
    switchLanguage = setLanguage;
  }, [setLanguage]);
  return null;
}

type Props = { window: HistoryWindow; latestEdition?: string | null };

function renderHistory(initialProps: Props, language: AppLanguage = 'es') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageProvider initialLanguage={language}>
      <LanguageHandle />
      {children}
    </LanguageProvider>
  );
  return renderHook(({ window, latestEdition }: Props) => useReadingHistory(window, latestEdition), {
    wrapper,
    initialProps,
  });
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

describe('useReadingHistory', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = API_BASE_URL;
    jest.clearAllMocks();
  });

  it('loads the archive of the window in the language of the app', async () => {
    const api = mockApi();
    const { result } = renderHistory({ window: '7d' });

    expect(result.current).toMatchObject({ status: 'loading', history: null, errorCode: null });

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.history).toBe(HISTORY_7D_ES);
    expect(requestedUrls(api)).toEqual([`${API_BASE_URL}/api/dashboard/history?window=7d&lang=es`]);
  });

  it('loads again when the window changes and shows nothing from the old one meanwhile', async () => {
    const thirtyDays = deferred<Response>();
    const api = mockApi({
      history: (window) => (window === '30d' ? thirtyDays.promise : jsonResponse(HISTORY_7D_ES)),
    });
    const { result, rerender } = renderHistory({ window: '7d' });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ window: '30d' });
    expect(result.current.status).toBe('loading');
    expect(result.current.history).toBeNull();

    await act(async () => {
      thirtyDays.resolve(jsonResponse(HISTORY_30D_ES));
      await thirtyDays.promise;
    });
    await waitFor(() => expect(result.current.history?.window).toBe('30d'));
    expect(requestedUrls(api)).toEqual([
      `${API_BASE_URL}/api/dashboard/history?window=7d&lang=es`,
      `${API_BASE_URL}/api/dashboard/history?window=30d&lang=es`,
    ]);
  });

  it('loads again in the new language', async () => {
    const api = mockApi();
    const { result } = renderHistory({ window: '7d' }, 'es');
    await waitFor(() => expect(result.current.history?.lang).toBe('es'));

    act(() => switchLanguage('en'));
    expect(result.current.history).toBeNull();

    await waitFor(() => expect(result.current.history).toBe(HISTORY_7D_EN));
    expect(requestedUrls(api)[1]).toBe(`${API_BASE_URL}/api/dashboard/history?window=7d&lang=en`);
  });

  it('reads the archive again when a new edition arrives', async () => {
    const api = mockApi();
    const { result, rerender } = renderHistory({ window: '7d', latestEdition: '2026-12-11' });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(api).toHaveBeenCalledTimes(1);

    // The same edition again: nothing to reload.
    rerender({ window: '7d', latestEdition: '2026-12-11' });
    expect(api).toHaveBeenCalledTimes(1);

    rerender({ window: '7d', latestEdition: '2026-12-12' });
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.status).toBe('ready'));
  });

  it('reports a failure and loads on retry', async () => {
    let online = false;
    const api = mockApi({
      history: () => (online ? jsonResponse(HISTORY_7D_ES) : jsonResponse({ detail: 'internal_error' }, 500)),
    });
    const { result } = renderHistory({ window: '7d' });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.errorCode).toBe('internal_error');
    expect(result.current.history).toBeNull();

    online = true;
    act(() => result.current.retry());
    expect(result.current.status).toBe('loading');

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.history).toBe(HISTORY_7D_ES);
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('ignores a late answer to a window that is no longer shown', async () => {
    const sevenDays = deferred<Response>();
    mockApi({
      history: (window) => (window === '7d' ? sevenDays.promise : jsonResponse(HISTORY_30D_ES)),
    });
    const { result, rerender } = renderHistory({ window: '7d' });

    rerender({ window: '30d' });
    await waitFor(() => expect(result.current.history?.window).toBe('30d'));

    await act(async () => {
      sevenDays.resolve(jsonResponse(HISTORY_7D_ES));
      await sevenDays.promise;
    });
    expect(result.current.history?.window).toBe('30d');
  });

  it('refuses an archive from another contract', async () => {
    mockApi({ history: () => jsonResponse({ window: '7d', points: [{ regime: 'Risk-on' }] }) });
    const { result } = renderHistory({ window: '7d' });

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.errorCode).toBe('incompatible_reading');
  });
});
