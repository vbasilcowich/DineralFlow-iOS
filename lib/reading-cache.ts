import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppLanguage } from '@/lib/language';
import { isReading, type Reading } from '@/lib/reading-api';

// The last reading received, kept per language so the app opens with content
// while it checks for a newer edition, and still shows something offline.

const CACHE_VERSION = 3;
const CACHE_KEY_PREFIX = 'dineralflow.reading.v3';

export type ReadingCacheRecord = {
  version: number;
  savedAt: string;
  apiBaseUrl: string;
  language: AppLanguage;
  reading: Reading;
};

function cacheKey(language: AppLanguage): string {
  return `${CACHE_KEY_PREFIX}.${language}`;
}

export function parseReadingCache(rawValue: string | null): ReadingCacheRecord | null {
  if (!rawValue) {
    return null;
  }

  try {
    const value = JSON.parse(rawValue) as Partial<ReadingCacheRecord> | null;
    if (
      !value ||
      value.version !== CACHE_VERSION ||
      typeof value.savedAt !== 'string' ||
      typeof value.apiBaseUrl !== 'string' ||
      (value.language !== 'en' && value.language !== 'es') ||
      !isReading(value.reading)
    ) {
      return null;
    }
    return value as ReadingCacheRecord;
  } catch {
    return null;
  }
}

export async function readReadingCache(
  apiBaseUrl: string,
  language: AppLanguage,
): Promise<ReadingCacheRecord | null> {
  const record = parseReadingCache(await AsyncStorage.getItem(cacheKey(language)));

  // A reading from another backend or in another language is never shown.
  if (!record || record.apiBaseUrl !== apiBaseUrl || record.language !== language) {
    return null;
  }
  return record;
}

export async function writeReadingCache(params: {
  apiBaseUrl: string;
  language: AppLanguage;
  reading: Reading;
  savedAt: string;
}): Promise<void> {
  const record: ReadingCacheRecord = { version: CACHE_VERSION, ...params };
  await AsyncStorage.setItem(cacheKey(params.language), JSON.stringify(record));
}
