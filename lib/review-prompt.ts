import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

// Decides when to ask for an App Store rating: once the reader has opened a
// reading on several different days, and then not again for months. Apple
// still has the last word: it may not show the prompt, and never shows it more
// than three times a year.

export const REVIEW_STORAGE_KEY = 'dineralflow.review.v1';
export const DAYS_BEFORE_ASKING = 5;
export const DAYS_BETWEEN_ASKS = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

type ReviewRecord = {
  // Calendar days, on the phone's clock, on which a reading was shown.
  days: string[];
  askedAt: string | null;
};

function localDay(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function parseRecord(rawValue: string | null): ReviewRecord {
  try {
    const value = rawValue ? (JSON.parse(rawValue) as Partial<ReviewRecord> | null) : null;
    if (value && Array.isArray(value.days) && value.days.every((day) => typeof day === 'string')) {
      return { days: value.days, askedAt: typeof value.askedAt === 'string' ? value.askedAt : null };
    }
  } catch {
    // A record that cannot be read counts as none.
  }
  return { days: [], askedAt: null };
}

// Notes that a reading was shown today and says whether it is time to ask.
export async function noteReadingDay(now: Date = new Date()): Promise<boolean> {
  const record = parseRecord(await AsyncStorage.getItem(REVIEW_STORAGE_KEY));
  const today = localDay(now);
  const isNewDay = !record.days.includes(today);
  const days = (isNewDay ? [...record.days, today] : record.days).slice(-DAYS_BEFORE_ASKING);
  if (isNewDay) {
    await AsyncStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify({ days, askedAt: record.askedAt }));
  }

  const askedAt = record.askedAt ? Date.parse(record.askedAt) : Number.NaN;
  const hasRested = Number.isNaN(askedAt) || now.getTime() - askedAt >= DAYS_BETWEEN_ASKS * DAY_MS;
  return days.length >= DAYS_BEFORE_ASKING && hasRested;
}

// Asks the system for the rating prompt and starts the count again.
export async function askForReview(now: Date = new Date()): Promise<void> {
  if (!(await StoreReview.isAvailableAsync())) {
    return;
  }

  await AsyncStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify({ days: [], askedAt: now.toISOString() }));
  await StoreReview.requestReview();
}
