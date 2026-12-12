import * as StoreReview from 'expo-store-review';

import { COPY } from '@/lib/copy';
import type { Reading } from '@/lib/reading-api';
import { buildShareMessage } from '@/lib/share';

import { READING_EN, READING_ES } from './support/harness';

const storeUrl = StoreReview.storeUrl as jest.Mock;

describe('shared reading', () => {
  afterEach(() => {
    storeUrl.mockReset();
    storeUrl.mockReturnValue(null);
  });

  it('carries the date, the regime, its meaning, the agreement and the notice', () => {
    expect(buildShareMessage(READING_ES, COPY.es, 'es').split('\n')).toEqual([
      'Lectura del mercado · 11 de diciembre',
      'Lectura mixta (puntuación +9)',
      READING_ES.regime.meaning,
      '5 de 8 señales apuntan en la misma dirección.',
      '',
      READING_ES.disclaimer,
    ]);
    expect(buildShareMessage(READING_EN, COPY.en, 'en').split('\n')).toEqual([
      'Market reading · December 11',
      'Mixed reading (score +9)',
      READING_EN.regime.meaning,
      '5 of 8 signals point the same way.',
      '',
      READING_EN.disclaimer,
    ]);
  });

  it('never reads as a recommendation', () => {
    for (const [reading, language] of [[READING_ES, 'es'], [READING_EN, 'en']] as const) {
      const message = buildShareMessage(reading, COPY[language], language);

      expect(message).toContain(reading.disclaimer);
      expect(message).not.toMatch(/\b(buy|sell|compra|vende)\b/i);
    }
  });

  it('ends with the App Store page only when the app has a web address there', () => {
    storeUrl.mockReturnValue('https://apps.apple.com/app/id0000000000');
    expect(buildShareMessage(READING_EN, COPY.en, 'en').split('\n').at(-1)).toBe(
      'https://apps.apple.com/app/id0000000000',
    );

    for (const url of ['itms-apps://itunes.apple.com/app/id0000000000', 'http://example.test', '', undefined]) {
      storeUrl.mockReturnValue(url);
      expect(buildShareMessage(READING_EN, COPY.en, 'en').split('\n').at(-1)).toBe(READING_EN.disclaimer);
    }

    storeUrl.mockImplementation(() => {
      throw new Error('no native module');
    });
    expect(buildShareMessage(READING_EN, COPY.en, 'en').split('\n').at(-1)).toBe(READING_EN.disclaimer);
  });

  it('leaves out what an edition does not have', () => {
    const bare = structuredClone(READING_ES) as Reading;
    delete bare.regime.meaning;
    bare.agreement = { supportive: 0, defensive: 0, neutral: 0, total: 0, aligned: 0 };
    bare.regime.score = -31.6;

    expect(buildShareMessage(bare, COPY.es, 'es').split('\n')).toEqual([
      'Lectura del mercado · 11 de diciembre',
      'Lectura mixta (puntuación −32)',
      '',
      READING_ES.disclaimer,
    ]);
  });
});
