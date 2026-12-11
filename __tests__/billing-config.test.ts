import { getBillingConfig, resolveBillingState, type BillingConfig } from '@/lib/billing-config';

import { setEnv } from './support/harness';

const ENV_KEYS = [
  'EXPO_PUBLIC_BILLING_PROVIDER',
  'EXPO_PUBLIC_REVENUECAT_API_KEY_IOS',
  'EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID',
  'EXPO_PUBLIC_REVENUECAT_OFFERING_ID',
];

function config(overrides: Partial<BillingConfig> = {}): BillingConfig {
  return {
    provider: 'revenuecat',
    isDevelopmentBuild: false,
    executionEnvironment: 'bare',
    revenueCatApiKeyIos: 'appl_test_key',
    revenueCatEntitlementId: 'premium',
    revenueCatOfferingId: null,
    ...overrides,
  };
}

describe('billing configuration', () => {
  const original = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

  afterEach(() => {
    for (const key of ENV_KEYS) {
      setEnv(key, original[key]);
    }
  });

  it('reads the provider and the RevenueCat settings from the environment', () => {
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', ' revenuecat ');
    setEnv('EXPO_PUBLIC_REVENUECAT_API_KEY_IOS', ' appl_abc ');
    setEnv('EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID', 'premium');
    setEnv('EXPO_PUBLIC_REVENUECAT_OFFERING_ID', '');

    expect(getBillingConfig()).toMatchObject({
      provider: 'revenuecat',
      revenueCatApiKeyIos: 'appl_abc',
      revenueCatEntitlementId: 'premium',
      revenueCatOfferingId: null,
    });
  });

  it('falls back to the mock provider for anything it does not know', () => {
    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', undefined);
    expect(getBillingConfig().provider).toBe('mock');

    setEnv('EXPO_PUBLIC_BILLING_PROVIDER', 'stripe');
    expect(getBillingConfig().provider).toBe('mock');
  });

  it('lets the mock give Premium away only in a development build', () => {
    expect(resolveBillingState(config({ provider: 'mock', isDevelopmentBuild: true }))).toEqual({
      provider: 'mock',
      status: 'mock',
      canPurchase: true,
    });
  });

  it('offers no purchase at all when a release build has no real billing', () => {
    // A build that reached TestFlight or the App Store with the mock still
    // selected must never unlock Premium for free.
    expect(resolveBillingState(config({ provider: 'mock', isDevelopmentBuild: false }))).toEqual({
      provider: 'mock',
      status: 'missing_configuration',
      canPurchase: false,
    });
  });

  it('needs both the API key and the entitlement to sell through RevenueCat', () => {
    expect(resolveBillingState(config({ revenueCatApiKeyIos: null }))).toEqual({
      provider: 'revenuecat',
      status: 'missing_configuration',
      canPurchase: false,
    });
    expect(resolveBillingState(config({ revenueCatEntitlementId: null }))).toEqual({
      provider: 'revenuecat',
      status: 'missing_configuration',
      canPurchase: false,
    });
  });

  it('cannot sell inside Expo Go', () => {
    expect(resolveBillingState(config({ executionEnvironment: 'storeClient' }))).toEqual({
      provider: 'revenuecat',
      status: 'requires_native_build',
      canPurchase: false,
    });
  });

  it('is ready with a complete RevenueCat configuration, in development or release', () => {
    expect(resolveBillingState(config())).toEqual({ provider: 'revenuecat', status: 'ready', canPurchase: true });
    expect(resolveBillingState(config({ isDevelopmentBuild: true, executionEnvironment: 'standalone' }))).toEqual({
      provider: 'revenuecat',
      status: 'ready',
      canPurchase: true,
    });
  });
});
