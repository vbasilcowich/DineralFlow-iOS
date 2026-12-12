import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

import appConfig from '../app.json';
import packageJson from '../package.json';
import { raisePodDeploymentTargets } from '../plugins/with-pod-deployment-target';

const root = join(__dirname, '..');
const expo = appConfig.expo as Record<string, unknown> & typeof appConfig.expo;

// Reads a PNG as the icon script writes it: 8 bits a channel, rows unfiltered.
function readPng(file: string) {
  const bytes = readFileSync(file);
  const chunks: { type: string; data: Buffer }[] = [];
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    chunks.push({ type: bytes.toString('ascii', at + 4, at + 8), data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
  }

  const header = chunks.find((chunk) => chunk.type === 'IHDR')!.data;
  const [width, height, depth, colourType] = [header.readUInt32BE(0), header.readUInt32BE(4), header[8], header[9]];
  const channels = colourType === 6 ? 4 : 3;
  const rows = inflateSync(Buffer.concat(chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data)));
  const pixel = (x: number, y: number) => {
    const start = y * (width * channels + 1) + 1 + x * channels;
    return [...rows.subarray(start, start + channels)];
  };

  return { width, height, depth, colourType, rows, pixel };
}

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
    expect(plugins).toEqual([
      'expo-dev-client',
      'expo-localization',
      'expo-router',
      './plugins/with-pod-deployment-target',
      'expo-splash-screen',
    ]);
  });

  it('points only at image files that exist', () => {
    const splash = expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen');
    const splashImage = Array.isArray(splash) ? (splash[1] as { image: string }).image : '';

    expect(existsSync(join(root, expo.icon))).toBe(true);
    expect(existsSync(join(root, splashImage))).toBe(true);
  });

  it('says that the app only uses the encryption of the system', () => {
    // HTTPS only. Without this, TestFlight asks about encryption on every upload.
    expect(expo.ios.config).toEqual({ usesNonExemptEncryption: false });
  });
});

describe('icon and launch image', () => {
  const icon = readPng(join(root, expo.icon));
  const launch = readPng(join(root, 'assets', 'images', 'splash-icon.png'));

  it('has an icon the App Store accepts: 1024 points, square and fully opaque', () => {
    expect([icon.width, icon.height, icon.depth]).toEqual([1024, 1024, 8]);
    // Colour type 2 is plain colour, with no transparency at all.
    expect(icon.colourType).toBe(2);
    // The background reaches every corner: iOS rounds the icon by itself.
    for (const [x, y] of [[0, 0], [1023, 0], [0, 1023], [1023, 1023]]) {
      const [red, green, blue] = icon.pixel(x, y);
      expect(red + green + blue).toBeLessThan(200);
    }
    // The needle of the gauge, in the middle, is light on that dark background.
    expect(icon.pixel(512, 667).reduce((sum, value) => sum + value)).toBeLessThan(200);
    expect(icon.pixel(512, 700).reduce((sum, value) => sum + value)).toBeGreaterThan(650);
  });

  it('has a launch image that lets the background colour of the app show', () => {
    expect([launch.width, launch.height, launch.depth, launch.colourType]).toEqual([1024, 1024, 8, 6]);
    expect(launch.pixel(0, 0)[3]).toBe(0);
    expect(launch.pixel(512, 760)[3]).toBe(255);
  });

  it('keeps both exactly as the script draws them', () => {
    const folder = mkdtempSync(join(tmpdir(), 'dineralflow-icon-'));
    try {
      execFileSync(process.execPath, [join(root, 'scripts', 'make-icon.mjs'), folder], { stdio: 'pipe' });

      expect(readPng(join(folder, 'icon.png')).rows.equals(icon.rows)).toBe(true);
      expect(readPng(join(folder, 'splash-icon.png')).rows.equals(launch.rows)).toBe(true);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe('native build', () => {
  const podfile = [
    "target 'DineralFlow' do",
    '  use_expo_modules!',
    '',
    '  post_install do |installer|',
    '    react_native_post_install(installer)',
    '  end',
    'end',
    '',
  ].join('\n');

  it('lifts the pods that declare an iOS older than the app, which Xcode 27 refuses to build', () => {
    const lines = raisePodDeploymentTargets(podfile).split('\n');
    const start = lines.indexOf('  post_install do |installer|');
    const end = lines.indexOf('    react_native_post_install(installer)');

    expect(lines[start + 1]).toBe('    # Added by plugins/with-pod-deployment-target.js');
    // The step sits inside the block, before the one React Native brings.
    expect(end).toBeGreaterThan(start + 1);
    const step = lines.slice(start + 1, end).filter((line) => line !== '');
    expect(step.every((line) => line.startsWith('    '))).toBe(true);
    expect(step).toContain(
      "        build_configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = minimum_ios.to_s",
    );
    // Nothing else in the file moves.
    expect(lines.filter((line) => !step.includes(line) && line !== '')).toEqual(
      podfile.split('\n').filter((line) => line !== ''),
    );
  });

  it('adds the step once, however many times the project is generated', () => {
    const once = raisePodDeploymentTargets(podfile);

    expect(raisePodDeploymentTargets(once)).toBe(once);
  });

  it('fails when the Podfile has no place for the step, instead of building without it', () => {
    expect(() => raisePodDeploymentTargets("target 'DineralFlow' do\nend\n")).toThrow(/post_install/);
  });

  it('pins CocoaPods in the repo, where the Expo commands look for it', () => {
    // Expo runs `bundle exec pod` only when the Gemfile names the gem like this.
    expect(readFileSync(join(root, 'Gemfile'), 'utf8')).toMatch(/gem\s*\(?\s*(?:'cocoapods'|"cocoapods")/);
    // The gems stay inside the repo, out of git and out of the system.
    expect(readFileSync(join(root, '.bundle', 'config'), 'utf8')).toContain('BUNDLE_PATH: "vendor/bundle"');
    expect(readFileSync(join(root, '.gitignore'), 'utf8').split('\n')).toContain('/vendor/bundle/');
    expect(existsSync(join(root, 'Gemfile.lock'))).toBe(true);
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
