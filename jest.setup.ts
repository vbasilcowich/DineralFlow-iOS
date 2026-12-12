// Matchers such as `toBeOnTheScreen` are provided by
// `@testing-library/react-native` in current versions.

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// The phone's language list. Tests change it with
// `(getLocales as jest.Mock).mockReturnValue([...])`.
jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageCode: 'en', languageTag: 'en-US' }]),
}));

// The App Store rating prompt. By default the system says it cannot show it.
jest.mock('expo-store-review', () => ({
  isAvailableAsync: jest.fn(async () => false),
  requestReview: jest.fn(async () => undefined),
  storeUrl: jest.fn(() => null),
  hasAction: jest.fn(async () => false),
}));

jest.mock('react-native-purchases', () => {
  const freeCustomerInfo = {
    entitlements: { active: {}, all: {}, verification: 'NOT_REQUESTED' },
    activeSubscriptions: [],
    allPurchasedProductIdentifiers: [],
    latestExpirationDate: null,
    firstSeen: '2026-03-30T00:00:00Z',
    originalAppUserId: '$RCAnonymousID:test',
    requestDate: '2026-03-30T00:00:00Z',
    allExpirationDates: {},
    allPurchaseDates: {},
    originalApplicationVersion: null,
    originalPurchaseDate: null,
    managementURL: null,
    nonSubscriptionTransactions: [],
    subscriptionsByProductIdentifier: {},
  };

  const mockPurchases = {
    setLogLevel: jest.fn(async () => undefined),
    configure: jest.fn(),
    isConfigured: jest.fn(async () => true),
    getCustomerInfo: jest.fn(async () => freeCustomerInfo),
    getOfferings: jest.fn(async () => ({ all: {}, current: null })),
    checkTrialOrIntroductoryPriceEligibility: jest.fn(async () => ({})),
    purchasePackage: jest.fn(async () => ({ customerInfo: freeCustomerInfo, productIdentifier: 'monthly' })),
    restorePurchases: jest.fn(async () => freeCustomerInfo),
    addCustomerInfoUpdateListener: jest.fn(),
    removeCustomerInfoUpdateListener: jest.fn(() => true),
    showManageSubscriptions: jest.fn(async () => undefined),
    PURCHASES_ERROR_CODE: {
      PURCHASE_CANCELLED_ERROR: '1',
      STORE_PROBLEM_ERROR: '2',
      PURCHASE_NOT_ALLOWED_ERROR: '3',
      PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR: '5',
      NETWORK_ERROR: '10',
      PAYMENT_PENDING_ERROR: '20',
      OFFLINE_CONNECTION_ERROR: '35',
    },
  };

  return {
    __esModule: true,
    default: mockPurchases,
    LOG_LEVEL: {
      INFO: 'INFO',
      WARN: 'WARN',
    },
    PACKAGE_TYPE: {
      MONTHLY: 'MONTHLY',
      ANNUAL: 'ANNUAL',
    },
    INTRO_ELIGIBILITY_STATUS: {
      INTRO_ELIGIBILITY_STATUS_UNKNOWN: 0,
      INTRO_ELIGIBILITY_STATUS_INELIGIBLE: 1,
      INTRO_ELIGIBILITY_STATUS_ELIGIBLE: 2,
      INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS: 3,
    },
  };
});
