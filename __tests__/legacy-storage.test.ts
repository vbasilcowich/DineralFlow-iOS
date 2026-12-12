import AsyncStorage from '@react-native-async-storage/async-storage';

import { purgeLegacyStorage } from '@/lib/legacy-storage';

describe('legacy storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('removes what the account-based versions left on the device and nothing else', async () => {
    await AsyncStorage.multiSet([
      ['dineralflow:auth:session', JSON.stringify({ email: 'reader@example.test', accessToken: 'secret' })],
      ['dineralflow:auth:pending-verification-email', 'reader@example.test'],
      ['dineralflow:entitlements-contract:v2', '{}'],
      ['dineralflow:monetization:v1', '{}'],
      ['dineralflow.dashboard.preview.v2', '{}'],
      ['dineralflow.language', 'es'],
      ['dineralflow:entitlements:v2', '{"tier":"premium"}'],
      ['dineralflow.reading.v3.es', '{}'],
    ]);

    await purgeLegacyStorage();

    expect([...(await AsyncStorage.getAllKeys())].sort()).toEqual([
      'dineralflow.language',
      'dineralflow.reading.v3.es',
      'dineralflow:entitlements:v2',
    ]);
  });

  it('never fails, even if the storage does', async () => {
    (AsyncStorage.multiRemove as jest.Mock).mockRejectedValueOnce(new Error('disk full'));

    await expect(purgeLegacyStorage()).resolves.toBeUndefined();
  });
});
