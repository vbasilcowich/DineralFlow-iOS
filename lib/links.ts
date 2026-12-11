import { Linking } from 'react-native';

import { getApiBaseUrl } from '@/lib/api-config';
import type { AppLanguage } from '@/lib/language';

const SECURE_WEB_ADDRESS = /^https:\/\/\S+$/i;
const ANY_WEB_ADDRESS = /^https?:\/\/\S+$/i;

// Opens a page in the browser. Only web addresses are ever opened, wherever
// the text comes from. One without TLS is opened only in a development
// build, where the backend is usually a local address.
export function openWebPage(url: string): void {
  if (!(__DEV__ ? ANY_WEB_ADDRESS : SECURE_WEB_ADDRESS).test(url)) {
    return;
  }

  try {
    void Promise.resolve(Linking.openURL(url)).catch(() => {});
  } catch {
    // With no browser to open there is nothing useful to tell the reader.
  }
}

// The help page, which the Worker serves next to the API.
export function supportUrl(language: AppLanguage): string {
  return `${getApiBaseUrl()}/support?lang=${language}`;
}
