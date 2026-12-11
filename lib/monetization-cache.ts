import AsyncStorage from '@react-native-async-storage/async-storage';

import { isEntitlements, type Entitlements } from '@/lib/monetization';

// Last known subscription state. It only decides what the app shows in the
// first moments after launch and when the store cannot be reached; the store
// is always asked again.

const STORAGE_KEY = 'dineralflow:entitlements:v2';

export async function readEntitlementsCache(): Promise<Entitlements | null> {
  try {
    const value = await AsyncStorage.getItem(STORAGE_KEY);
    const parsed = value ? (JSON.parse(value) as unknown) : null;
    return isEntitlements(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function writeEntitlementsCache(entitlements: Entitlements): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(entitlements));
}

export async function clearEntitlementsCache(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
