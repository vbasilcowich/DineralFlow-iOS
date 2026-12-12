import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import legalTexts from '@/shared/legal.json';

// The App Store listing proposed in docs/app-store.md. Each text that goes
// into App Store Connect sits in a block marked with its field, its language
// and the limit Apple sets for it.
const listing = readFileSync(join(__dirname, '..', 'docs', 'app-store.md'), 'utf8');

type Field = { name: string; language: string; limit: number; inBytes: boolean; plain: boolean; text: string };

const FIELD = /<!-- field: (\w+)\.(\w+) \| (max|maxBytes): (\d+)( \| plain)? -->\n```text\n([\s\S]*?)\n```/g;
const fields: Field[] = [...listing.matchAll(FIELD)].map(([, name, language, unit, limit, plain, text]) => ({
  name,
  language,
  limit: Number(limit),
  inBytes: unit === 'maxBytes',
  plain: Boolean(plain),
  text,
}));
const field = (name: string, language: string) => {
  const found = fields.find((item) => item.name === name && item.language === language);
  if (!found) {
    throw new Error(`docs/app-store.md has no ${name}.${language}`);
  }
  return found.text;
};

// The longest address a deployed Worker is likely to have.
const withDomain = (text: string) => text.replaceAll('{{DOMINIO}}', 'api.a-rather-long-domain-name.example.com');
const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

describe('App Store listing', () => {
  it('marks every block of the document, so none escapes the checks', () => {
    expect(fields.length).toBe((listing.match(/```text\n/g) ?? []).length);
    expect(fields.length).toBeGreaterThanOrEqual(21);
  });

  it('keeps every text within the limit Apple sets for its field', () => {
    for (const item of fields) {
      const text = withDomain(item.text);
      const size = item.inBytes ? Buffer.byteLength(text, 'utf8') : [...text].length;

      expect({ field: `${item.name}.${item.language}`, size, fits: size <= item.limit }).toEqual({
        field: `${item.name}.${item.language}`,
        size,
        fits: true,
      });
      expect(text.trim()).toBe(text);
      expect(text.length).toBeGreaterThan(1);
    }

    // The limits themselves are the ones Apple publishes.
    const limits = Object.fromEntries(fields.map((item) => [item.name, item.limit]));
    expect(limits).toMatchObject({
      name: 30,
      subtitle: 30,
      promo: 170,
      keywords: 100,
      description: 4000,
      subscriptionGroup: 30,
      monthlyName: 30,
      annualName: 30,
      subscriptionDescription: 45,
    });
    expect(fields.filter((item) => item.inBytes).map((item) => item.name)).toEqual(['keywords', 'keywords']);
  });

  it('has every text in English and in Spanish, each in its own language', () => {
    const names = [...new Set(fields.map((item) => item.name))];

    for (const name of names.filter((item) => item !== 'reviewNotes')) {
      expect(fields.filter((item) => item.name === name).map((item) => item.language).sort()).toEqual(['en', 'es']);
    }
    // The review team reads English.
    expect(fields.filter((item) => item.name === 'reviewNotes').map((item) => item.language)).toEqual(['en']);

    for (const item of fields.filter((entry) => entry.language === 'en')) {
      expect(item.text).not.toMatch(/[áéíóúñ¿¡]/i);
    }
    for (const name of ['promo', 'description', 'keywords']) {
      expect(field(name, 'es')).toMatch(/[áéíóúñ]/);
    }
  });

  it('writes the keywords the way the store reads them', () => {
    for (const language of ['en', 'es']) {
      const keywords = field('keywords', language).split(',');

      expect(field('keywords', language)).not.toMatch(/\s/);
      expect(keywords.every((keyword) => keyword.length > 1)).toBe(true);
      expect(new Set(keywords).size).toBe(keywords.length);
      // The name and the subtitle are already searched: repeating them wastes room.
      const taken = new Set([...words(field('name', language)), ...words(field('subtitle', language))]);
      expect(keywords.filter((keyword) => taken.has(keyword))).toEqual([]);
    }
  });

  it('names the subscriptions with plain letters only, as the store requires', () => {
    for (const item of fields.filter((entry) => entry.plain)) {
      expect(item.text).toMatch(/^[A-Za-z ]+$/);
    }
    expect(fields.filter((entry) => entry.plain).map((entry) => entry.name)).toEqual([
      'subscriptionGroup',
      'subscriptionGroup',
      'monthlyName',
      'monthlyName',
      'annualName',
      'annualName',
    ]);
  });

  it('gives the description what a subscription app must show, and no prices', () => {
    const licence = legalTexts.en.terms.links[0].url;

    for (const language of ['en', 'es']) {
      const description = field('description', language);

      // The links that the review asks for in the listing of an app with subscriptions.
      expect(description).toContain(licence);
      expect(description).toContain(`https://{{DOMINIO}}/privacy?lang=${language}`);
      expect(description).toContain(`https://{{DOMINIO}}/support?lang=${language}`);
      // That it renews by itself and how to cancel.
      expect(description).toMatch(/renews automatically|se renueva automáticamente/);
      expect(description).toMatch(/24 hours|24 horas/);
      // What it is not.
      expect(description).toMatch(/not investment advice|no es asesoramiento de inversión/);
    }

    for (const item of fields) {
      // Apple shows the price itself and does not accept one in the listing.
      expect(item.text).not.toMatch(/[€$£]|\b(eur|usd)\b|\d+[.,]\d{2}\b/i);
      // Nothing is promised that the app does not do.
      expect(item.text).not.toMatch(/guarantee|garantiz|\bbeat the market\b|ganar dinero|get rich/i);
      // The only free trial is the one the store may offer, and the listing does not promise it.
      expect(item.text).not.toMatch(/free trial|prueba gratis/i);
    }
  });

  it('describes Premium as the app sells it', () => {
    expect(field('description', 'en')).toMatch(/last 7 days/);
    expect(field('description', 'en')).toMatch(/30 and 90 days/);
    expect(field('description', 'es')).toMatch(/últimos 7 días/);
    expect(field('description', 'es')).toMatch(/30 y 90 días/);
    expect(field('reviewNotes', 'en')).toMatch(/Restore purchases/);
    expect(field('reviewNotes', 'en')).toMatch(/No account is needed/);
  });
});

// The width and height of a JPEG, read from its frame header.
function jpegSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(file);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error(`${file} is not a JPEG`);
  }
  for (let at = 2; at < bytes.length; ) {
    const marker = bytes[at + 1];
    const length = bytes.readUInt16BE(at + 2);
    // Start-of-frame markers, except the ones that are tables.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + length;
  }
  throw new Error(`${file} has no frame header`);
}

describe('App Store screenshots', () => {
  const folder = join(__dirname, '..', 'store', 'screenshots');
  // The sizes App Store Connect accepts for a 6.9-inch iPhone and a 13-inch iPad.
  const sets = [
    { device: 'iphone-6.9', width: 1320, height: 2868, last: '5-sources.jpg' },
    { device: 'ipad-13', width: 2064, height: 2752, last: '5-method.jpg' },
  ];
  // Finder leaves hidden files of its own in a folder it has shown.
  const images = (language: string, device: string) =>
    readdirSync(join(folder, language, device))
      .filter((file) => !file.startsWith('.'))
      .sort();

  it('has the five the listing describes, for each device, in both languages', () => {
    for (const language of ['es', 'en']) {
      for (const set of sets) {
        const files = images(language, set.device);

        expect({ language, device: set.device, files }).toEqual({
          language,
          device: set.device,
          files: ['1-reading.jpg', '2-news.jpg', '3-explained.jpg', '4-archive.jpg', set.last],
        });
        // The document names each of them.
        for (const file of files) {
          expect(listing).toContain(`\`${file}\``);
        }
      }
    }
    expect(listing).toContain('`store/screenshots/<idioma>/<tamaño>/`');
  });

  it('keeps each one at the exact size of its device, and without transparency', () => {
    for (const language of ['es', 'en']) {
      for (const set of sets) {
        for (const file of images(language, set.device)) {
          const path = join(folder, language, set.device, file);

          // A JPEG cannot carry transparency, which App Store Connect rejects.
          expect({ path, ...jpegSize(path) }).toEqual({ path, width: set.width, height: set.height });
        }
      }
    }
  });

  it('does not show the Premium screen until it can show real prices', () => {
    for (const language of ['es', 'en']) {
      for (const set of sets) {
        expect(existsSync(join(folder, language, set.device, '6-premium.jpg'))).toBe(false);
      }
    }
    expect(listing).toMatch(/Falta a propósito la pantalla de Premium/);
  });
});
