import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import appConfig from '../app.json';
import packageJson from '../package.json';

const root = join(__dirname, '..');
const expo = appConfig.expo as Record<string, unknown> & typeof appConfig.expo;

describe('app config', () => {
  it('keeps the identity the App Store and the deep links depend on', () => {
    expect(expo.name).toBe('DineralFlow');
    expect(expo.scheme).toBe('dineralflowios');
    expect(expo.ios.bundleIdentifier).toBe('com.dineralflow.ios');
  });

  it('is an app for iPhone and iPad only', () => {
    expect(expo.platforms).toEqual(['ios']);
    expect(expo.ios.supportsTablet).toBe(true);
    expect(expo).not.toHaveProperty('android');
    expect(expo).not.toHaveProperty('web');
  });

  it('declares both languages so iOS offers them in Settings', () => {
    expect(expo.ios.infoPlist.CFBundleLocalizations).toEqual(['en', 'es']);
    expect(expo.plugins).toContain('expo-localization');
  });

  it('has a single, light appearance', () => {
    expect(expo.userInterfaceStyle).toBe('light');
  });

  it('asks for no sign-in capability', () => {
    expect(expo.ios).not.toHaveProperty('usesAppleSignIn');
    const plugins = expo.plugins.map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin));
    expect(plugins).toEqual(['expo-dev-client', 'expo-localization', 'expo-router', 'expo-splash-screen']);
  });

  it('points only at image files that exist', () => {
    const splash = expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    const splashImage = Array.isArray(splash) ? (splash[1] as { image: string }).image : '';

    expect(existsSync(join(root, expo.icon))).toBe(true);
    expect(existsSync(join(root, splashImage))).toBe(true);
  });
});

describe('package', () => {
  const dependencies = Object.keys(packageJson.dependencies);

  it('carries nothing for the web, for Android or for accounts', () => {
    for (const name of [
      'react-dom',
      'react-native-web',
      'expo-apple-authentication',
      'expo-auth-session',
      'expo-web-browser',
      '@expo/vector-icons',
    ]) {
      expect(dependencies).not.toContain(name);
    }
    // Scripts are not checked: `expo prebuild` adds an "android" one by itself.
  });

  it('depends on the store SDK and on the phone language', () => {
    expect(dependencies).toContain('react-native-purchases');
    expect(dependencies).toContain('expo-localization');
  });

  it('has no screen for accounts or for the old confidence figure', () => {
    const screens = readdirSync(join(root, 'app'), { recursive: true }).map(String).sort();

    expect(screens).toEqual([
      // Sends a link to a page that does not exist to the reading.
      '+not-found.tsx',
      '_layout.tsx',
      'index.tsx',
      'legal',
      join('legal', 'disclaimer.tsx'),
      join('legal', 'privacy.tsx'),
      join('legal', 'sources.tsx'),
      join('legal', 'terms.tsx'),
      'method.tsx',
      'paywall.tsx',
    ]);
  });
});
