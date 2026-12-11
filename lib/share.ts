import * as StoreReview from 'expo-store-review';
import { Share } from 'react-native';

import type { AppCopy } from '@/lib/copy';
import type { AppLanguage } from '@/lib/language';
import type { Reading } from '@/lib/reading-api';
import { formatLongDate, formatScore } from '@/lib/reading-format';

// The App Store page of the app, taken from `ios.appStoreUrl` in app.json.
// Until the app has one, a shared reading simply carries no link.
function appUrl(): string | null {
  try {
    const url = StoreReview.storeUrl();
    return url && /^https:\/\//i.test(url) ? url : null;
  } catch {
    return null;
  }
}

// A reading as a short text for a message or a post. The label, the plain
// sentence and the notice are the server's own words; the app only adds the
// figures it formats itself.
export function buildShareMessage(reading: Reading, copy: AppCopy, language: AppLanguage): string {
  const { regime, agreement } = reading;
  const lines = [
    copy.share.title(formatLongDate(reading.edition_date, language)),
    copy.share.regime(regime.label, formatScore(regime.score, language)),
  ];
  if (regime.meaning) {
    lines.push(regime.meaning);
  }
  if (agreement.total > 0) {
    lines.push(`${copy.hero.agreement(agreement.aligned, agreement.total)}.`);
  }

  const closing = [reading.disclaimer, appUrl()].filter(Boolean);
  return closing.length ? `${lines.join('\n')}\n\n${closing.join('\n')}` : lines.join('\n');
}

export async function shareReading(reading: Reading, copy: AppCopy, language: AppLanguage): Promise<void> {
  try {
    await Share.share({ message: buildShareMessage(reading, copy, language) });
  } catch {
    // Closing the share sheet, or having nowhere to share to, is not an error
    // the reader needs to hear about.
  }
}
