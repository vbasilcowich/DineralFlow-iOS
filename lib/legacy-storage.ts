import AsyncStorage from '@react-native-async-storage/async-storage';

// Keys written by earlier versions of the app, which had accounts. Nothing
// reads them any more, so they are removed from the device: the session key
// held an email address and access tokens.
const LEGACY_KEYS = [
  'dineralflow:auth:session',
  'dineralflow:auth:pending-verification-email',
  'dineralflow:entitlements-contract:v2',
  'dineralflow:monetization:v1',
  'dineralflow.dashboard.preview.v2',
];

export async function purgeLegacyStorage(): Promise<void> {
  try {
    await AsyncStorage.multiRemove(LEGACY_KEYS);
  } catch {
    // Nothing depends on these keys, so a failed clean-up changes nothing.
  }
}
