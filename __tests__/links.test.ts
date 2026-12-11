import { Linking } from 'react-native';

import { openWebPage, supportUrl } from '@/lib/links';

import { setEnv } from './support/harness';

const openURL = Linking.openURL as jest.Mock;
const globals = globalThis as { __DEV__?: boolean };

describe('outside links', () => {
  const original = { api: process.env.EXPO_PUBLIC_API_BASE_URL, dev: globals.__DEV__ };

  beforeEach(() => {
    openURL.mockReset();
  });

  afterEach(() => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', original.api);
    globals.__DEV__ = original.dev;
  });

  it('opens a web address in the browser', () => {
    openWebPage('https://example.test/page?lang=es');

    expect(openURL.mock.calls).toEqual([['https://example.test/page?lang=es']]);
  });

  it.each([
    'javascript:alert(1)',
    'tel:+34000000000',
    'mailto:someone@example.test',
    'itms-apps://apps.apple.com/app/id0000000000',
    'file:///etc/hosts',
    'dineralflow://paywall',
    ' https://example.test',
    'https://exa mple.test',
    'https://',
    'example.test',
    '',
  ])('opens nothing for %p, which is not a web address', (address) => {
    openWebPage(address);

    expect(openURL).not.toHaveBeenCalled();
  });

  it('opens an address without TLS only in a development build', () => {
    globals.__DEV__ = true;
    openWebPage('http://127.0.0.1:8787/support?lang=es');
    expect(openURL).toHaveBeenCalledTimes(1);

    globals.__DEV__ = false;
    openWebPage('http://127.0.0.1:8787/support?lang=es');
    expect(openURL).toHaveBeenCalledTimes(1);
    openWebPage('https://example.test/support?lang=es');
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  it('says nothing when no browser can be opened', async () => {
    openURL.mockRejectedValueOnce(new Error('no browser'));
    expect(() => openWebPage('https://example.test')).not.toThrow();

    openURL.mockImplementationOnce(() => {
      throw new Error('no native module');
    });
    expect(() => openWebPage('https://example.test')).not.toThrow();

    // The rejected promise is handled: nothing is left to fail the test run.
    await Promise.resolve();
    expect(openURL).toHaveBeenCalledTimes(2);
  });

  it('finds the help page next to the API, in the language of the reader', () => {
    setEnv('EXPO_PUBLIC_API_BASE_URL', 'https://api.example.test//');
    expect(supportUrl('es')).toBe('https://api.example.test/support?lang=es');
    expect(supportUrl('en')).toBe('https://api.example.test/support?lang=en');

    setEnv('EXPO_PUBLIC_API_BASE_URL', undefined);
    expect(supportUrl('en')).toBe('http://127.0.0.1:8787/support?lang=en');
  });
});
