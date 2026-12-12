import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  createFreeEntitlements,
  createPremiumEntitlements,
  getAllowedHistoryWindows,
  isEntitlements,
  isPremiumActive,
  isPremiumFeature,
  PREMIUM_FEATURES,
} from '@/lib/monetization';
import { clearEntitlementsCache, readEntitlementsCache, writeEntitlementsCache } from '@/lib/monetization-cache';

const NOW = Date.parse('2026-12-11T12:00:00.000Z');

describe('entitlements', () => {
  it('starts everyone on the free tier', () => {
    expect(createFreeEntitlements('2026-12-11T12:00:00.000Z')).toEqual({
      tier: 'free',
      plan: null,
      source: 'default',
      updatedAt: '2026-12-11T12:00:00.000Z',
      expiresAt: null,
      willRenew: null,
      inTrial: false,
    });
  });

  it('describes a store subscription', () => {
    expect(
      createPremiumEntitlements({
        plan: 'annual',
        source: 'store',
        updatedAt: '2026-12-11T12:00:00.000Z',
        expiresAt: '2027-12-11T12:00:00.000Z',
        willRenew: true,
        inTrial: true,
      }),
    ).toEqual({
      tier: 'premium',
      plan: 'annual',
      source: 'store',
      updatedAt: '2026-12-11T12:00:00.000Z',
      expiresAt: '2027-12-11T12:00:00.000Z',
      willRenew: true,
      inTrial: true,
    });
  });

  it('stops counting a subscription once its paid period is over', () => {
    const until = (expiresAt: string | null) =>
      createPremiumEntitlements({ plan: 'monthly', source: 'store', expiresAt });

    expect(isPremiumActive(until('2026-12-11T12:00:01.000Z'), NOW)).toBe(true);
    expect(isPremiumActive(until('2026-12-11T12:00:00.000Z'), NOW)).toBe(false);
    expect(isPremiumActive(until('2026-12-01T00:00:00.000Z'), NOW)).toBe(false);
    // A date that cannot be read is not a reason to give access.
    expect(isPremiumActive(until('soon'), NOW)).toBe(false);
    // The development mock has no end date.
    expect(isPremiumActive(createPremiumEntitlements({ plan: 'annual', source: 'mock' }), NOW)).toBe(true);
    expect(isPremiumActive(createFreeEntitlements(), NOW)).toBe(false);
  });

  it('recognises a stored state and rejects anything else', () => {
    expect(isEntitlements(createFreeEntitlements())).toBe(true);
    expect(isEntitlements(createPremiumEntitlements({ plan: null, source: 'store' }))).toBe(true);

    const valid = createPremiumEntitlements({ plan: 'annual', source: 'store' });
    expect(isEntitlements({ ...valid, tier: 'gold' })).toBe(false);
    expect(isEntitlements({ ...valid, plan: 'weekly' })).toBe(false);
    expect(isEntitlements({ ...valid, source: 'backend' })).toBe(false);
    expect(isEntitlements({ ...valid, expiresAt: 1765454400000 })).toBe(false);
    expect(isEntitlements({ ...valid, willRenew: 'yes' })).toBe(false);
    expect(isEntitlements({ ...valid, inTrial: undefined })).toBe(false);
    expect(isEntitlements({ tier: 'premium' })).toBe(false);
    expect(isEntitlements(null)).toBe(false);
    expect(isEntitlements('premium')).toBe(false);
    // The shape the account-based versions of the app stored.
    expect(isEntitlements({ accessTier: 'premium', subscriptionPlan: 'annual', source: 'backend' })).toBe(false);
  });

  it('opens the longer archive windows only to Premium', () => {
    expect(getAllowedHistoryWindows('free')).toEqual(['7d']);
    expect(getAllowedHistoryWindows('premium')).toEqual(['7d', '30d', '90d']);
  });

  it('lists only the features the app really has', () => {
    expect(PREMIUM_FEATURES).toEqual(['indicator_detail', 'full_archive']);
    expect(isPremiumFeature('indicator_detail')).toBe(true);
    expect(isPremiumFeature('full_archive')).toBe(true);
    expect(isPremiumFeature('alerts')).toBe(false);
    expect(isPremiumFeature('confidence_breakdown')).toBe(false);
    expect(isPremiumFeature(undefined)).toBe(false);
    expect(isPremiumFeature(['full_archive'])).toBe(false);
  });
});

describe('entitlements cache', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('stores and returns the last known state', async () => {
    const entitlements = createPremiumEntitlements({
      plan: 'annual',
      source: 'store',
      expiresAt: '2027-12-11T12:00:00.000Z',
      willRenew: true,
    });

    expect(await readEntitlementsCache()).toBeNull();
    await writeEntitlementsCache(entitlements);
    expect(await readEntitlementsCache()).toEqual(entitlements);
    expect(await AsyncStorage.getItem('dineralflow:entitlements:v2')).toBe(JSON.stringify(entitlements));

    await clearEntitlementsCache();
    expect(await readEntitlementsCache()).toBeNull();
  });

  it('returns nothing when what is stored cannot be trusted', async () => {
    await AsyncStorage.setItem('dineralflow:entitlements:v2', '{broken');
    expect(await readEntitlementsCache()).toBeNull();

    await AsyncStorage.setItem('dineralflow:entitlements:v2', JSON.stringify({ tier: 'premium' }));
    expect(await readEntitlementsCache()).toBeNull();

    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
    expect(await readEntitlementsCache()).toBeNull();
  });
});
