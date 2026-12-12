import Constants from 'expo-constants';

export type BillingProvider = 'mock' | 'revenuecat';
export type BillingStatus =
  // Development driver: nothing is charged and prices are invented.
  | 'mock'
  // RevenueCat is configured and purchases can start.
  | 'ready'
  // The build has no usable billing configuration.
  | 'missing_configuration'
  // Expo Go cannot run the native purchase SDK.
  | 'requires_native_build';

export type BillingConfig = {
  provider: BillingProvider;
  isDevelopmentBuild: boolean;
  executionEnvironment: string | null;
  revenueCatApiKeyIos: string | null;
  revenueCatEntitlementId: string | null;
  // Optional: without it the offering marked as current in RevenueCat is used.
  revenueCatOfferingId: string | null;
};

export type BillingState = {
  provider: BillingProvider;
  status: BillingStatus;
  canPurchase: boolean;
};

function cleanEnvValue(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export function getBillingConfig(): BillingConfig {
  return {
    provider: cleanEnvValue(process.env.EXPO_PUBLIC_BILLING_PROVIDER) === 'revenuecat' ? 'revenuecat' : 'mock',
    isDevelopmentBuild: __DEV__,
    executionEnvironment: Constants.executionEnvironment ?? null,
    revenueCatApiKeyIos: cleanEnvValue(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS),
    revenueCatEntitlementId: cleanEnvValue(process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID),
    revenueCatOfferingId: cleanEnvValue(process.env.EXPO_PUBLIC_REVENUECAT_OFFERING_ID),
  };
}

export function resolveBillingState(config: BillingConfig = getBillingConfig()): BillingState {
  if (config.provider === 'mock') {
    // The mock driver gives premium away, so it only ever runs in development.
    // A release build without real billing simply offers no purchase.
    return config.isDevelopmentBuild
      ? { provider: 'mock', status: 'mock', canPurchase: true }
      : { provider: 'mock', status: 'missing_configuration', canPurchase: false };
  }

  if (!config.revenueCatApiKeyIos || !config.revenueCatEntitlementId) {
    return { provider: 'revenuecat', status: 'missing_configuration', canPurchase: false };
  }

  if (config.executionEnvironment === 'storeClient') {
    return { provider: 'revenuecat', status: 'requires_native_build', canPurchase: false };
  }

  return { provider: 'revenuecat', status: 'ready', canPurchase: true };
}
