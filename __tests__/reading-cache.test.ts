import AsyncStorage from '@react-native-async-storage/async-storage';

import { parseReadingCache, readReadingCache, writeReadingCache } from '@/lib/reading-cache';

import { API_BASE_URL, READING_EN, READING_ES } from './support/harness';

const SAVED_AT = '2026-12-11T12:30:00.000Z';

describe('reading cache', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('gives back the reading stored for a language', async () => {
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'es', reading: READING_ES, savedAt: SAVED_AT });

    const record = await readReadingCache(API_BASE_URL, 'es');

    expect(record).toEqual({
      version: 3,
      savedAt: SAVED_AT,
      apiBaseUrl: API_BASE_URL,
      language: 'es',
      reading: READING_ES,
    });
  });

  it('keeps one reading per language', async () => {
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'es', reading: READING_ES, savedAt: SAVED_AT });

    expect(await readReadingCache(API_BASE_URL, 'en')).toBeNull();

    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'en', reading: READING_EN, savedAt: SAVED_AT });

    expect((await readReadingCache(API_BASE_URL, 'en'))?.reading.regime.label).toBe('Mixed reading');
    expect((await readReadingCache(API_BASE_URL, 'es'))?.reading.regime.label).toBe('Lectura mixta');
  });

  it('never returns a reading that came from another backend', async () => {
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'es', reading: READING_ES, savedAt: SAVED_AT });

    expect(await readReadingCache('http://127.0.0.1:8787', 'es')).toBeNull();
  });

  it('ignores a record whose language does not match its key', async () => {
    await writeReadingCache({ apiBaseUrl: API_BASE_URL, language: 'en', reading: READING_EN, savedAt: SAVED_AT });
    const stored = await AsyncStorage.getItem('dineralflow.reading.v3.en');
    await AsyncStorage.setItem('dineralflow.reading.v3.es', stored ?? '');

    expect(await readReadingCache(API_BASE_URL, 'es')).toBeNull();
  });

  it('discards anything it cannot trust', () => {
    const valid = { version: 3, savedAt: SAVED_AT, apiBaseUrl: API_BASE_URL, language: 'es', reading: READING_ES };

    expect(parseReadingCache(JSON.stringify(valid))).toEqual(valid);
    expect(parseReadingCache(null)).toBeNull();
    expect(parseReadingCache('')).toBeNull();
    expect(parseReadingCache('{not json')).toBeNull();
    expect(parseReadingCache('null')).toBeNull();
    expect(parseReadingCache(JSON.stringify({ ...valid, version: 2 }))).toBeNull();
    expect(parseReadingCache(JSON.stringify({ ...valid, language: 'fr' }))).toBeNull();
    expect(parseReadingCache(JSON.stringify({ ...valid, savedAt: 1765456200000 }))).toBeNull();
    expect(parseReadingCache(JSON.stringify({ ...valid, apiBaseUrl: undefined }))).toBeNull();
    // A reading saved by the previous version of the app has another contract.
    expect(
      parseReadingCache(JSON.stringify({ ...valid, reading: { ...READING_ES, schema_version: 'v1' } })),
    ).toBeNull();
  });
});
