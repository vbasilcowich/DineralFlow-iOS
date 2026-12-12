import { COPY, messageForCode } from '@/lib/copy';
import legalTexts from '@/shared/legal.json';

import { HISTORY_30D_ES, HISTORY_7D_ES, READING_EN, READING_ES } from './support/harness';

// The shape of a dictionary: every key with the kind of value it holds.
// Functions are told apart by how many arguments they take.
function shapeOf(value: unknown): unknown {
  if (typeof value === 'function') {
    return `function(${value.length})`;
  }
  if (Array.isArray(value)) {
    return value.map(shapeOf);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, shapeOf(entry)]),
    );
  }
  return typeof value;
}

// Every string of a dictionary or a payload, wherever it sits. Functions are
// called with sample arguments so their sentences are checked too.
function collectStrings(value: unknown, found: string[] = []): string[] {
  if (typeof value === 'string') {
    found.push(value);
  } else if (typeof value === 'function') {
    const samples: unknown[][] = [
      ['11 de diciembre', '10 de diciembre'],
      [5, 8],
      [1, 'day'],
      [7, 'day'],
      ['annual', '39,99 €'],
      ['monthly', '4,99 €'],
    ];
    for (const sample of samples) {
      try {
        collectStrings((value as (...args: unknown[]) => unknown)(...sample), found);
      } catch {
        // Not every function takes every sample.
      }
    }
  } else if (Array.isArray(value)) {
    value.forEach((entry) => collectStrings(entry, found));
  } else if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((entry) => collectStrings(entry, found));
  }
  return found;
}

// Spanish words written without the accent or the ñ they need. Words whose
// unaccented form is also correct ("esta", "publica", "ediciones") are left out.
const MISSPELLED_SPANISH =
  /\b(dias|senal|senales|regimen|ultim[oa]s?|credito|indice|estres|analisis|informacion|suscripcion|puntuacion|edicion|version|inflacion|posicion|operacion|direccion|renovacion|atribucion|aversion|tambien|despues|todavia|aqui|segun|numero|metodo|dolar|petroleo|tecnologic[oa]s|minimo|maximo|historic[oa]s?|automaticamente|codigo|politica|terminos|periodico|util|facil|anos|ano|espanol|ingles|tecnic[oa]s?|economic[oa]s?|unic[oa]s?|proxim[oa]s?|grafic[oa]s?|basic[oa]s?|rapid[oa]s?|practic[oa]s?|mas|esta\s+activo|esten)\b/i;

describe('interface copy', () => {
  it('says the same things in both languages', () => {
    expect(shapeOf(COPY.es)).toEqual(shapeOf(COPY.en));
  });

  it('leaves no text empty', () => {
    for (const language of ['en', 'es'] as const) {
      for (const text of collectStrings(COPY[language])) {
        expect(text.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('writes Spanish with its accents', () => {
    const spanish = collectStrings(COPY.es);

    expect(spanish.length).toBeGreaterThan(150);
    for (const text of spanish) {
      expect(text).not.toMatch(MISSPELLED_SPANISH);
    }
  });

  it('receives Spanish with its accents from the server too', () => {
    const fromServer = [
      ...collectStrings(READING_ES),
      ...collectStrings(HISTORY_7D_ES),
      ...collectStrings(HISTORY_30D_ES),
    ].filter((text) => !/^https?:/.test(text) && !/^\d{4}-\d{2}-\d{2}/.test(text) && !/^[a-z0-9_.]+$/.test(text));

    expect(fromServer.length).toBeGreaterThan(60);
    for (const text of fromServer) {
      expect(text).not.toMatch(MISSPELLED_SPANISH);
    }
  });

  it('does not leave Spanish text in the English dictionary', () => {
    for (const text of collectStrings(COPY.en)) {
      expect(text).not.toMatch(/[áéíóúñ¿¡]/i);
    }
    for (const text of collectStrings(READING_EN.brief)) {
      expect(text).not.toMatch(/[áéíóúñ¿¡]/i);
    }
  });

  it('never promises what the app does not have', () => {
    const everything = [...collectStrings(COPY.en), ...collectStrings(COPY.es)].join('\n');

    // No invented confidence figure, no alerts, no advice.
    expect(everything).not.toMatch(/confidence|confianza/i);
    expect(everything).not.toMatch(/\balerts?\b|\balertas?\b|notifica/i);
    expect(everything).not.toMatch(/sign in|log in|iniciar sesión|regístrate|contraseña|password/i);
  });

  it('never tells the reader what to do with their money', () => {
    const everything = [...collectStrings(COPY.en), ...collectStrings(COPY.es)].join('\n');

    expect(everything).not.toMatch(/\byou should\b|\bwe recommend\b|\bbuy now\b|\bsell now\b/i);
    expect(everything).not.toMatch(/\bdeber[ií]as\b|\bdebes\b|\brecomendamos\b|\bte recomend|\bcompra ya\b|\bvende ya\b/i);
    // Every plain-language note says what the data shows, and the first one
    // also says what it is not.
    for (const language of ['en', 'es'] as const) {
      expect(COPY[language].explain.hero.join(' ')).toMatch(/not a recommendation|ni es una recomendación/);
      expect(COPY[language].welcome.pages[2].body).toMatch(/not investment advice|No es asesoramiento de inversión/);
    }
  });

  it('explains every card in three short paragraphs and introduces the app in three pages', () => {
    for (const language of ['en', 'es'] as const) {
      const { explain, welcome } = COPY[language];

      for (const card of ['hero', 'stress', 'rates', 'flows'] as const) {
        expect(explain[card]).toHaveLength(3);
        for (const paragraph of explain[card]) {
          expect(paragraph.length).toBeLessThan(220);
        }
      }
      expect(welcome.pages).toHaveLength(3);
      for (const page of welcome.pages) {
        expect(page.title.length).toBeLessThan(30);
        expect(page.body.length).toBeLessThan(200);
      }
    }

    expect(COPY.es.welcome.step(2, 3)).toBe('Paso 2 de 3');
    expect(COPY.en.welcome.step(2, 3)).toBe('Step 2 of 3');
    expect(COPY.es.share.title('11 de diciembre')).toBe('Lectura del mercado · 11 de diciembre');
    expect(COPY.es.share.regime('Lectura mixta', '+9')).toBe('Lectura mixta (puntuación +9)');
    expect(COPY.en.share.regime('Mixed reading', '+9')).toBe('Mixed reading (score +9)');
    expect(COPY.es.change.next('12 de diciembre')).toBe('Próxima edición prevista: 12 de diciembre');
    expect(COPY.en.sources.next('December 12')).toBe('Next data expected: December 12');
  });

  it('shows the legal texts that the web pages publish, word for word', () => {
    for (const language of ['en', 'es'] as const) {
      const { eyebrow, ...texts } = COPY[language].legal;

      expect(eyebrow.length).toBeGreaterThan(0);
      expect(texts).toEqual(legalTexts[language]);
      expect(Object.keys(texts).sort()).toEqual(['disclaimer', 'privacy', 'sources', 'terms']);
      // What the app keeps on the device is all named in the policy.
      expect(texts.privacy.points[0]).toMatch(/introduction|introducción/);
      expect(texts.privacy.points[0]).toMatch(/rating|valoración/);
    }
    expect(legalTexts.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('offers under Premium only what is not already open', () => {
    for (const language of ['en', 'es'] as const) {
      const { locked, paywall, stress } = COPY[language];

      expect(locked.indicator_detail.body).not.toMatch(/stress components|componentes del estrés/i);
      expect(locked.indicator_detail.body).toMatch(/sample|muestra/);
      expect(paywall.stillFree).toMatch(/stress detail|detalle del estrés/);
      expect(stress.sample).toMatch(/Premium/);
    }
  });

  it('agrees in number', () => {
    expect(COPY.en.hero.agreement(1, 8)).toBe('1 of 8 signals points the same way');
    expect(COPY.en.hero.agreement(5, 8)).toBe('5 of 8 signals point the same way');
    expect(COPY.es.hero.agreement(1, 8)).toBe('1 de 8 señales apunta en la misma dirección');
    expect(COPY.es.hero.agreement(5, 8)).toBe('5 de 8 señales apuntan en la misma dirección');

    expect(COPY.es.paywall.trial(1, 'week')).toBe('1 semana de prueba gratis');
    expect(COPY.es.paywall.trial(7, 'day')).toBe('7 días de prueba gratis');
    expect(COPY.es.paywall.trial(2, 'month')).toBe('2 meses de prueba gratis');
    expect(COPY.es.paywall.trial(1, 'year')).toBe('1 año de prueba gratis');
    expect(COPY.en.paywall.trial(7, 'day')).toBe('7-day free trial');
    expect(COPY.en.paywall.trial(1, 'week')).toBe('1-week free trial');

    expect(COPY.es.history.reconstructedNote(1)).toMatch(/^1 de estas ediciones se reconstruyó/);
    expect(COPY.es.history.reconstructedNote(3)).toMatch(/^3 de estas ediciones se reconstruyeron/);
    expect(COPY.en.history.reconstructedNote(1)).toMatch(/^1 of these editions was/);
    expect(COPY.en.history.reconstructedNote(3)).toMatch(/^3 of these editions were/);
  });

  it('states the price of each plan with its period', () => {
    expect(COPY.es.paywall.price('annual', '39,99 €')).toBe('39,99 € al año');
    expect(COPY.es.paywall.price('monthly', '4,99 €')).toBe('4,99 € al mes');
    expect(COPY.en.paywall.price('annual', '$39.99')).toBe('$39.99 per year');
    expect(COPY.en.paywall.price('monthly', '$4.99')).toBe('$4.99 per month');
    expect(COPY.es.paywall.thenPrice('annual', '39,99 €')).toBe('Después, 39,99 € al año.');
    expect(COPY.en.paywall.thenPrice('monthly', '$4.99')).toBe('Then $4.99 per month.');
  });

  it('explains the method with the same rules the server applies', () => {
    for (const language of ['en', 'es'] as const) {
      const method = collectStrings(COPY[language].method).join('\n');

      // Neutral band, regime thresholds, stretched positions and coverage.
      expect(method).toContain('−20');
      expect(method).toContain('+20');
      expect(method).toContain('+25');
      expect(method).toContain('−25');
      expect(method).toContain('±10');
      expect(method).toMatch(/90\s?%/);
      expect(method).toMatch(/10\s?%/);
      expect(COPY[language].method.sections).toHaveLength(6);
    }
    expect(collectStrings(COPY.es.method).join('\n')).toMatch(
      /trece indicadores se han podido calcular: dos de estrés, ocho de posicionamiento y tres de tipos/,
    );
    expect(collectStrings(COPY.en.method).join('\n')).toMatch(
      /thirteen indicators could be calculated: two for stress, eight for positioning and three for rates/,
    );
    expect(READING_ES.coverage.expected).toBe(13);
    expect(READING_ES.signals).toHaveLength(8);
    expect(READING_ES.flows).toHaveLength(8);
  });

  it('finds the message for a failure code or falls back', () => {
    expect(messageForCode(COPY.es.loadErrors, 'timeout')).toBe(COPY.es.loadErrors.timeout);
    expect(messageForCode(COPY.es.loadErrors, 'http_500')).toBe(COPY.es.loadErrors.fallback);
    expect(messageForCode(COPY.en.loadErrors, null)).toBe(COPY.en.loadErrors.fallback);
    expect(messageForCode(COPY.en.paywall.errors, 'store_problem')).toBe(COPY.en.paywall.errors.store_problem);
    expect(messageForCode(COPY.en.paywall.errors, 'something_else')).toBe(COPY.en.paywall.errors.fallback);
  });
});
