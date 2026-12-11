import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';

import {
  askForReview,
  DAYS_BEFORE_ASKING,
  DAYS_BETWEEN_ASKS,
  noteReadingDay,
  REVIEW_STORAGE_KEY,
} from '@/lib/review-prompt';

const isAvailable = StoreReview.isAvailableAsync as jest.Mock;
const requestReview = StoreReview.requestReview as jest.Mock;

// Ten in the morning of a calendar day, on the clock of the machine.
const morning = (day: string) => new Date(`${day}T10:00:00`);
const FIVE_DAYS = ['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06', '2026-12-09'];

async function stored(): Promise<unknown> {
  const raw = await AsyncStorage.getItem(REVIEW_STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

describe('rating prompt', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    isAvailable.mockResolvedValue(true);
    await AsyncStorage.clear();
  });

  afterEach(() => {
    isAvailable.mockResolvedValue(false);
  });

  it('waits until a reading has been opened on five different days', async () => {
    expect(DAYS_BEFORE_ASKING).toBe(5);

    for (const day of FIVE_DAYS.slice(0, 4)) {
      expect(await noteReadingDay(morning(day))).toBe(false);
      // Opening the app again the same day does not count twice.
      expect(await noteReadingDay(new Date(`${day}T22:30:00`))).toBe(false);
    }
    expect(await stored()).toEqual({ days: FIVE_DAYS.slice(0, 4), askedAt: null });

    expect(await noteReadingDay(morning(FIVE_DAYS[4]))).toBe(true);
    // It stays due until the prompt has really been requested.
    expect(await noteReadingDay(new Date(`${FIVE_DAYS[4]}T18:00:00`))).toBe(true);
    expect(await noteReadingDay(morning('2026-12-10'))).toBe(true);
    expect(requestReview).not.toHaveBeenCalled();
  });

  it('starts the count again after asking and then rests for four months', async () => {
    for (const day of FIVE_DAYS) {
      await noteReadingDay(morning(day));
    }
    const askedAt = morning('2026-12-09');
    await askForReview(askedAt);

    expect(requestReview).toHaveBeenCalledTimes(1);
    expect(await stored()).toEqual({ days: [], askedAt: askedAt.toISOString() });

    // Five more days of use are not enough while it rests.
    for (const day of ['2026-12-10', '2026-12-11', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']) {
      expect(await noteReadingDay(morning(day))).toBe(false);
    }
    const dayMs = 24 * 60 * 60 * 1000;
    const almost = new Date(askedAt.getTime() + DAYS_BETWEEN_ASKS * dayMs - 60_000);
    const rested = new Date(askedAt.getTime() + DAYS_BETWEEN_ASKS * dayMs);
    expect(await noteReadingDay(almost)).toBe(false);
    expect(await noteReadingDay(rested)).toBe(true);
  });

  it('keeps only the days it needs', async () => {
    await AsyncStorage.setItem(
      REVIEW_STORAGE_KEY,
      JSON.stringify({ days: FIVE_DAYS, askedAt: morning('2026-12-09').toISOString() }),
    );
    await noteReadingDay(morning('2026-12-10'));
    await noteReadingDay(morning('2026-12-11'));

    expect(await stored()).toEqual({
      days: ['2026-12-05', '2026-12-06', '2026-12-09', '2026-12-10', '2026-12-11'],
      askedAt: morning('2026-12-09').toISOString(),
    });
  });

  it('does nothing where the system cannot show the prompt, and stays due', async () => {
    isAvailable.mockResolvedValue(false);
    for (const day of FIVE_DAYS) {
      await noteReadingDay(morning(day));
    }
    await askForReview(morning('2026-12-09'));

    expect(requestReview).not.toHaveBeenCalled();
    expect(await stored()).toEqual({ days: FIVE_DAYS, askedAt: null });
    expect(await noteReadingDay(morning('2026-12-09'))).toBe(true);
  });

  it.each(['{not json', 'null', '{"days":"all"}', '{"days":[1,2,3]}', '[]'])(
    'treats the unreadable record %s as none',
    async (raw) => {
      await AsyncStorage.setItem(REVIEW_STORAGE_KEY, raw);

      expect(await noteReadingDay(morning('2026-12-11'))).toBe(false);
      expect(await stored()).toEqual({ days: ['2026-12-11'], askedAt: null });
    },
  );

  it('ignores a date of the last request that it cannot read', async () => {
    await AsyncStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify({ days: FIVE_DAYS, askedAt: 'yesterday' }));

    expect(await noteReadingDay(morning('2026-12-09'))).toBe(true);
  });
});
