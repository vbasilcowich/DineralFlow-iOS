import { getApiBaseUrl } from '@/lib/api-config';
import { fetchReading, fetchReadingHistory, isReading, isReadingHistory } from '@/lib/reading-api';

import {
  API_BASE_URL,
  brokenJsonResponse,
  HISTORY_30D_EN,
  HISTORY_7D_ES,
  jsonResponse,
  mockFetch,
  READING_EN,
  READING_ES,
  setEnv,
} from './support/harness';

describe('api base url', () => {
  const original = process.env.EXPO_PUBLIC_API_BASE_URL;

  afterEach(() => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', original);
  });

  it('points at the local Worker when nothing is configured', () => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', undefined);
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8787');

    setEnv('EXPO_PUBLIC_API_BASE_URL', '   ');
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8787');
  });

  it('uses the configured address without trailing slashes', () => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', ' https://api.example.test// ');
    expect(getApiBaseUrl()).toBe('https://api.example.test');
  });
});

describe('reading api', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('asks for the reading in the given language and returns it untouched', async () => {
    const fetchMock = mockFetch(() => jsonResponse(READING_ES));

    const reading = await fetchReading('es', API_BASE_URL);

    expect(reading).toBe(READING_ES);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE_URL}/api/dashboard/snapshot?lang=es`);
    expect(init?.headers).toEqual({ accept: 'application/json' });
    // The request carries nothing that identifies the reader.
    expect(init?.method).toBeUndefined();
    expect(init?.body).toBeUndefined();
    expect(init?.credentials).toBeUndefined();
  });

  it('asks for the archive of a window in the given language', async () => {
    const fetchMock = mockFetch(() => jsonResponse(HISTORY_30D_EN));

    const history = await fetchReadingHistory('30d', 'en', API_BASE_URL);

    expect(history).toBe(HISTORY_30D_EN);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/dashboard/history?window=30d&lang=en`);
  });

  it('uses the configured backend by default', async () => {
    const original = process.env.EXPO_PUBLIC_API_BASE_URL;
    setEnv('EXPO_PUBLIC_API_BASE_URL', 'https://configured.example.test/');
    const fetchMock = mockFetch(() => jsonResponse(READING_EN));

    try {
      await fetchReading('en');
      expect(fetchMock.mock.calls[0][0]).toBe('https://configured.example.test/api/dashboard/snapshot?lang=en');
    } finally {
      setEnv('EXPO_PUBLIC_API_BASE_URL', original);
    }
  });

  it('accepts the captured payloads and nothing from another contract', () => {
    expect(isReading(READING_ES)).toBe(true);
    expect(isReading(READING_EN)).toBe(true);
    expect(isReadingHistory(HISTORY_7D_ES)).toBe(true);
    expect(isReadingHistory(HISTORY_30D_EN)).toBe(true);

    expect(isReading({ ...READING_ES, schema_version: 'v1' })).toBe(false);
    expect(isReading({ ...READING_ES, flows: null })).toBe(false);
    expect(isReading({ ...READING_ES, regime: 'Risk-on' })).toBe(false);
    expect(isReading(HISTORY_7D_ES)).toBe(false);
    expect(isReading(null)).toBe(false);
    expect(isReading([READING_ES])).toBe(false);
    expect(isReadingHistory(READING_ES)).toBe(false);
    expect(isReadingHistory({ ...HISTORY_7D_ES, schema_version: 'reading.v1' })).toBe(false);
  });

  it('reports a payload from the old Worker as incompatible', async () => {
    mockFetch(() => jsonResponse({ schema_version: 'v1', regime: 'Risk-on', confidence: 72 }));
    await expect(fetchReading('en', API_BASE_URL)).rejects.toThrow('incompatible_reading');

    mockFetch(() => jsonResponse({ window: '7d', points: [] }));
    await expect(fetchReadingHistory('7d', 'en', API_BASE_URL)).rejects.toThrow('incompatible_reading');
  });

  it('passes on the reason the Worker gives for a failure', async () => {
    mockFetch(() => jsonResponse({ detail: 'reading_not_available' }, 503));
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('reading_not_available');

    mockFetch(() => jsonResponse({ detail: 'invalid_window' }, 400));
    await expect(fetchReadingHistory('7d', 'es', API_BASE_URL)).rejects.toThrow('invalid_window');
  });

  it('falls back to the status code when the failure has no readable reason', async () => {
    mockFetch(() => brokenJsonResponse(502));
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('http_502');

    mockFetch(() => jsonResponse({ detail: '   ' }, 500));
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('http_500');

    mockFetch(() => jsonResponse({ error: 'nope' }, 404));
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('http_404');
  });

  it('reports a body that is not JSON', async () => {
    mockFetch(() => brokenJsonResponse(200));
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('invalid_response');
  });

  it('reports a connection failure', async () => {
    mockFetch(() => {
      throw new TypeError('Network request failed');
    });
    await expect(fetchReading('es', API_BASE_URL)).rejects.toThrow('network_error');
  });

  it('gives up after eight seconds', async () => {
    jest.useFakeTimers();
    // A server that never answers: the request only ends when it is aborted.
    const fetchMock = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('Aborted')));
        }),
    );

    const pending = fetchReading('es', API_BASE_URL);
    const outcome = expect(pending).rejects.toThrow('timeout');

    await jest.advanceTimersByTimeAsync(7999);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);

    await outcome;
  });
});
