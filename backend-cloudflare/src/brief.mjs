import { FLOW_BUCKETS, SOURCES, STRESS_COMPONENTS } from "./catalog.mjs";

// Turns a language-neutral reading into the text the app shows, in English and
// Spanish. Every figure in a sentence is taken from the reading, so the text
// can never say something the data does not.

const NBSP = " ";
const MINUS = "−";

const MONTHS = {
  en: [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ],
  es: [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ],
};

export const REGIME_LABELS = {
  risk_on: { en: "Risk appetite", es: "Apetito por el riesgo" },
  risk_off: { en: "Risk aversion", es: "Aversión al riesgo" },
  mixed: { en: "Mixed reading", es: "Lectura mixta" },
};

// The regime in everyday words, for a reader who has never met the term.
export const REGIME_MEANINGS = {
  risk_on: {
    en: "Money is chasing returns: investors are taking more risk than usual.",
    es: "El dinero busca rentabilidad: los inversores asumen más riesgo de lo habitual.",
  },
  risk_off: {
    en: "Money is seeking safety: investors are protecting themselves more than usual.",
    es: "El dinero busca seguridad: los inversores se protegen más de lo habitual.",
  },
  mixed: {
    en: "The data is not leaning either way: some money is chasing returns and some is seeking safety.",
    es: "Los datos no se decantan: parte del dinero busca rentabilidad y parte busca seguridad.",
  },
};

export const DIRECTION_LABELS = {
  inflow: { en: "Inflow", es: "Entrada" },
  outflow: { en: "Outflow", es: "Salida" },
  flat: { en: "Steady", es: "Estable" },
};

export const STRETCHED_LABELS = {
  high: { en: "Near its 3-year high", es: "Cerca de su máximo de 3 años" },
  low: { en: "Near its 3-year low", es: "Cerca de su mínimo de 3 años" },
};

export const ROLE_LABELS = {
  risk: { en: "Risk asset", es: "Activo de riesgo" },
  defensive: { en: "Defensive asset", es: "Activo defensivo" },
  other: { en: "Other", es: "Otro" },
};

export const SIGN_LABELS = {
  1: { en: "Supports risk appetite", es: "Apoya el apetito por el riesgo" },
  0: { en: "Neutral", es: "Neutral" },
  "-1": { en: "Points to caution", es: "Apunta a la cautela" },
};

export const SIGNAL_LABELS = {
  stress_level: { en: "Stress level", es: "Nivel de estrés" },
  stress_trend: { en: "Stress trend", es: "Tendencia del estrés" },
};

// The same two signals named in the middle of a sentence.
const SIGNAL_INLINE = {
  stress_level: { en: "the stress level", es: "el nivel de estrés" },
  stress_trend: { en: "the stress trend", es: "la tendencia del estrés" },
};

// Where signals that changed direction point now: [one signal, several].
const TURNED_TO = {
  1: {
    en: ["Now supporting risk appetite", "Now supporting risk appetite"],
    es: ["Ahora apoya el apetito por el riesgo", "Ahora apoyan el apetito por el riesgo"],
  },
  "-1": {
    en: ["Now pointing to caution", "Now pointing to caution"],
    es: ["Ahora apunta a la cautela", "Ahora apuntan a la cautela"],
  },
  0: { en: ["Now neutral", "Now neutral"], es: ["Ahora neutral", "Ahora neutrales"] },
};

// What each source measures, named in the middle of a sentence.
const SOURCE_TOPICS = {
  ofr: { en: "financial stress", es: "estrés financiero" },
  treasury: { en: "Treasury rates", es: "tipos del Tesoro" },
  cftc: { en: "futures positioning", es: "posicionamiento en futuros" },
};

export const CADENCE_LABELS = {
  daily: { en: "Daily", es: "Diaria" },
  weekly: { en: "Weekly", es: "Semanal" },
};

const ISSUE_MESSAGES = {
  stale: {
    en: "the latest data is older than expected.",
    es: "el último dato es más antiguo de lo esperado.",
  },
  missing: {
    en: "there is no data to compute this part of the reading.",
    es: "no hay datos para calcular esta parte de la lectura.",
  },
  insufficient_history: {
    en: "there is not enough history yet to compare the latest value.",
    es: "todavía no hay historial suficiente para comparar el último valor.",
  },
  unreachable: {
    en: "the source could not be read in the last update, so the reading uses the data already stored.",
    es: "no se pudo consultar la fuente en la última actualización, así que la lectura usa los datos ya guardados.",
  },
};

export const DISCLAIMER = {
  en: "DineralFlow describes public market data. It is not investment advice.",
  es: "DineralFlow describe datos públicos de mercado. No es asesoramiento de inversión.",
};

export function formatDate(isoDate, lang) {
  const [, month, day] = isoDate.split("-").map(Number);
  return lang === "es" ? `${day} de ${MONTHS.es[month - 1]}` : `${MONTHS.en[month - 1]} ${day}`;
}

// With the year, for a date that is not read next to an edition.
export function formatFullDate(isoDate, lang) {
  const year = Number(isoDate.slice(0, 4));
  return lang === "es" ? `${formatDate(isoDate, lang)} de ${year}` : `${formatDate(isoDate, lang)}, ${year}`;
}

// Spanish uses a decimal comma; negative numbers get a real minus sign.
export function formatNumber(value, lang, { digits = 2, signed = false } = {}) {
  const fixed = Math.abs(value).toFixed(digits);
  const body = lang === "es" ? fixed.replace(".", ",") : fixed;
  if (Number(fixed) === 0) {
    return body;
  }
  if (value < 0) {
    return `${MINUS}${body}`;
  }
  return signed ? `+${body}` : body;
}

export function formatPercent(value, lang, options = {}) {
  return `${formatNumber(value, lang, options)}${lang === "es" ? `${NBSP}%` : "%"}`;
}

function formatBasisPoints(value, lang, options = {}) {
  return `${formatNumber(value, lang, { digits: 0, ...options })}${NBSP}${lang === "es" ? "pb" : "bp"}`;
}

function joinList(items, lang) {
  if (items.length <= 1) {
    return items.join("");
  }
  const conjunction = lang === "es" ? "y" : "and";
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

function bucketOf(key) {
  return FLOW_BUCKETS.find((bucket) => bucket.key === key) ?? null;
}

// Where a value sits against its own last three years, in plain words.
function versusHistory(percentile, lang) {
  const high = percentile >= 50;
  const share = Math.round(high ? percentile : 100 - percentile);
  if (share >= 100) {
    if (lang === "es") {
      return high ? "su nivel más alto en tres años" : "su nivel más bajo en tres años";
    }
    return high ? "its highest level in three years" : "its lowest level in three years";
  }
  if (lang === "es") {
    return `${high ? "más alto" : "más bajo"} que el ${share}${NBSP}% de sus valores de los últimos tres años`;
  }
  return `${high ? "higher" : "lower"} than ${share}% of its readings over the past three years`;
}

// A monthly move of the stress index smaller than this reads as "no change".
const STRESS_FLAT_MOVE = 0.1;

function headline(regime, lang) {
  const es = lang === "es";
  if (regime.previous_key === null) {
    return REGIME_LABELS[regime.key][lang];
  }

  if (regime.changed) {
    if (regime.key === "risk_on") {
      return es ? "Giro hacia el apetito por el riesgo" : "Shift to risk appetite";
    }
    if (regime.key === "risk_off") {
      return es ? "Giro hacia la aversión al riesgo" : "Shift to risk aversion";
    }
    return es ? "La lectura pasa a ser mixta" : "The reading turns mixed";
  }

  if (regime.key === "risk_on") {
    return es ? "Se mantiene el apetito por el riesgo" : "Risk appetite holds";
  }
  if (regime.key === "risk_off") {
    return es ? "Se mantiene la aversión al riesgo" : "Risk aversion holds";
  }
  return es ? "Sin dirección clara" : "No clear direction";
}

function stressSentence(stress, lang) {
  if (stress.status !== "ok") {
    return null;
  }

  const es = lang === "es";
  const side = stress.above_average
    ? (es ? "por encima" : "above")
    : (es ? "por debajo" : "below");
  const move = stress.change_1m;
  let trend;
  if (move === null || Math.abs(move) < STRESS_FLAT_MOVE) {
    trend = es ? "apenas ha variado" : "has barely moved";
  } else {
    const size = formatNumber(Math.abs(move), lang);
    if (es) {
      trend = `ha ${move < 0 ? "bajado" : "subido"} ${size} puntos`;
    } else {
      trend = `has ${move < 0 ? "fallen" : "risen"} ${size} points`;
    }
  }

  return es
    ? `El estrés financiero está ${side} de su media histórica y ${trend} en el último mes.`
    : `Financial stress is ${side} its long-run average and ${trend} over the past month.`;
}

function flowsSentence(reading, lang) {
  const usable = reading.flows.filter((flow) => flow.status === "ok");
  if (!usable.length) {
    return null;
  }

  const es = lang === "es";
  const inflow = bucketOf(reading.leading_inflow)?.inline[lang] ?? null;
  const outflow = bucketOf(reading.leading_outflow)?.inline[lang] ?? null;

  if (inflow && outflow) {
    return es
      ? `En los mercados de futuros, los fondos subieron su posición neta sobre todo en ${inflow} y la recortaron sobre todo en ${outflow} durante las últimas cuatro semanas.`
      : `In futures markets, funds raised their net position most in ${inflow} and cut it most in ${outflow} over the past four weeks.`;
  }
  if (inflow) {
    return es
      ? `En los mercados de futuros, los fondos subieron su posición neta sobre todo en ${inflow} durante las últimas cuatro semanas, sin recortes comparables en otros mercados.`
      : `In futures markets, funds raised their net position most in ${inflow} over the past four weeks, with no comparable cut elsewhere.`;
  }
  if (outflow) {
    return es
      ? `En los mercados de futuros, los fondos recortaron su posición neta sobre todo en ${outflow} durante las últimas cuatro semanas, sin subidas comparables en otros mercados.`
      : `In futures markets, funds cut their net position most in ${outflow} over the past four weeks, with no comparable rise elsewhere.`;
  }
  return es
    ? "En los mercados de futuros, la posición de los fondos apenas ha cambiado en las últimas cuatro semanas."
    : "In futures markets, fund positioning has barely changed over the past four weeks.";
}

function agreementSentence(reading, lang) {
  const { supportive, defensive, neutral, total } = reading.agreement;
  if (!total) {
    return null;
  }

  const es = lang === "es";
  const one = (count, singular, plural) => (count === 1 ? singular : plural);

  if (reading.regime.key === "risk_on") {
    return es
      ? `${supportive} de ${total} señales ${one(supportive, "apoya", "apoyan")} el apetito por el riesgo.`
      : `${supportive} of ${total} signals ${one(supportive, "supports", "support")} risk appetite.`;
  }
  if (reading.regime.key === "risk_off") {
    return es
      ? `${defensive} de ${total} señales ${one(defensive, "apunta", "apuntan")} a la cautela.`
      : `${defensive} of ${total} signals ${one(defensive, "points", "point")} to caution.`;
  }
  return es
    ? `Las señales están divididas: ${supportive} ${one(supportive, "apoya", "apoyan")} el apetito por el riesgo, ${defensive} ${one(defensive, "apunta", "apuntan")} a la cautela y ${neutral} ${one(neutral, "es neutral", "son neutrales")}.`
    : `The signals are split: ${supportive} ${one(supportive, "supports", "support")} risk appetite, ${defensive} ${one(defensive, "points", "point")} to caution and ${neutral} ${one(neutral, "is", "are")} neutral.`;
}

function stressBullets(stress, lang) {
  if (stress.status !== "ok") {
    return [];
  }

  const es = lang === "es";
  const average = formatNumber(stress.average, lang);
  const value = formatNumber(stress.value, lang);
  const position = versusHistory(stress.level_percentile, lang);
  const bullets = [
    es
      ? `El índice de estrés financiero de la OFR promedia ${average} en sus cinco últimos valores (el último, ${value}); cero es su media histórica. Ese promedio es ${position}.`
      : `The OFR Financial Stress Index averaged ${average} over its last five readings (latest: ${value}); zero is its long-run average. That average is ${position}.`,
  ];

  if (stress.change_1m !== null && stress.top_mover) {
    const component = STRESS_COMPONENTS.find((item) => item.key === stress.top_mover.key);
    const total = formatNumber(stress.change_1m, lang, { signed: true });
    const part = formatNumber(stress.top_mover.change_1m, lang, { signed: true });
    if (component) {
      bullets.push(
        es
          ? `En el último mes ese promedio ha variado ${total}; el componente que más se ha movido es el de ${component.label.es} (${part}).`
          : `Over the past month that average moved ${total}; the component that moved most was ${component.label.en} (${part}).`,
      );
    }
  }

  return bullets;
}

function ratesBullets(rates, lang) {
  if (rates.status !== "ok") {
    return [];
  }

  const es = lang === "es";
  const yieldText = formatPercent(rates.ust_10y.value, lang);
  const move = rates.ust_10y.change_1m_bp;
  let versusMonth;
  if (move === null) {
    versusMonth = null;
  } else if (Math.round(move) === 0) {
    versusMonth = es ? "lo mismo que hace un mes" : "the same as a month ago";
  } else {
    const size = formatBasisPoints(Math.abs(move), lang);
    versusMonth = es
      ? `${size} ${move > 0 ? "más" : "menos"} que hace un mes`
      : `${size} ${move > 0 ? "more" : "less"} than a month ago`;
  }

  let first = es
    ? `El bono del Tesoro de EE. UU. a 10 años rinde un ${yieldText}`
    : `The 10-year US Treasury yields ${yieldText}`;
  first += versusMonth ? `, ${versusMonth}.` : ".";

  if (rates.slope_2s10s) {
    const gap = formatBasisPoints(rates.slope_2s10s.value_bp, lang, { signed: true });
    if (es) {
      first += ` La diferencia con el de 2 años es de ${gap}${rates.slope_2s10s.inverted ? ": la curva está invertida." : "."}`;
    } else {
      first += ` The gap with the 2-year yield is ${gap}${rates.slope_2s10s.inverted ? ", so the curve is inverted." : "."}`;
    }
  }

  const bullets = [first];
  if (rates.real_10y && rates.breakeven_10y) {
    const real = formatPercent(rates.real_10y.value, lang);
    const breakeven = formatPercent(rates.breakeven_10y.value, lang);
    bullets.push(
      es
        ? `Descontada la inflación, el bono a 10 años rinde un ${real}; la diferencia, un ${breakeven}, es la inflación que espera el mercado de bonos a diez años.`
        : `After inflation, the 10-year yield is ${real}; the difference, ${breakeven}, is the inflation the bond market expects over ten years.`,
    );
  }

  return bullets;
}

// One sentence about a single positioning bucket. Also shown on its card.
export function flowNote(flow, lang) {
  if (flow.status !== "ok" && flow.status !== "stale") {
    return null;
  }

  const es = lang === "es";
  const level = formatPercent(flow.value, lang, { digits: 1, signed: true });
  const move = flow.change_4w;
  let change;
  if (move === null) {
    change = null;
  } else if (Math.abs(move) < 0.05) {
    change = es ? "igual que hace cuatro semanas" : "the same as four weeks ago";
  } else {
    const size = formatNumber(Math.abs(move), lang, { digits: 1 });
    change = es
      ? `${size} puntos ${move > 0 ? "más" : "menos"} que hace cuatro semanas`
      : `${size} points ${move > 0 ? "more" : "less"} than four weeks ago`;
  }

  const base = es
    ? `La posición neta de los fondos es del ${level} del interés abierto`
    : `Funds' net position is ${level} of open interest`;
  return change ? `${base}, ${change}.` : `${base}.`;
}

function flowBullets(reading, lang) {
  const bullets = [];
  for (const key of [reading.leading_inflow, reading.leading_outflow]) {
    const flow = reading.flows.find((item) => item.key === key);
    const bucket = bucketOf(key);
    const note = flow ? flowNote(flow, lang) : null;
    if (bucket && note) {
      bullets.push(`${bucket.label[lang]} (${bucket.instrument[lang]}): ${note.charAt(0).toLowerCase()}${note.slice(1)}`);
    }
  }

  const stretched = (side) =>
    reading.flows
      .filter((flow) => flow.status === "ok" && flow.stretched === side)
      .map((flow) => bucketOf(flow.key).inline[lang]);
  const high = stretched("high");
  const low = stretched("low");
  if (high.length || low.length) {
    const es = lang === "es";
    const parts = [];
    if (high.length) {
      parts.push(es
        ? `cerca de su máximo de tres años, ${joinList(high, lang)}`
        : `near a three-year high, ${joinList(high, lang)}`);
    }
    if (low.length) {
      parts.push(es
        ? `cerca de su mínimo de tres años, ${joinList(low, lang)}`
        : `near a three-year low, ${joinList(low, lang)}`);
    }
    bullets.push(`${es ? "Posiciones extremas" : "Stretched positioning"}: ${parts.join("; ")}.`);
  }

  return bullets;
}

function caveats(reading, lang) {
  const es = lang === "es";
  const notes = [];

  if (reading.origin === "reconstructed") {
    notes.push(
      es
        ? "Esta edición se reconstruyó después, solo con los datos que ya estaban publicados en esa fecha."
        : "This edition was reconstructed afterwards, using only the data already published on that date.",
    );
  }
  if (reading.source_mode === "partial") {
    const { available, expected } = reading.coverage;
    notes.push(
      es
        ? `Lectura parcial: usa ${available} de ${expected} indicadores porque faltan datos de alguna fuente.`
        : `Partial reading: it uses ${available} of ${expected} indicators because data from a source is missing.`,
    );
  }
  if (reading.inputs.cftc) {
    const date = formatDate(reading.inputs.cftc, lang);
    notes.push(
      es
        ? `El posicionamiento es semanal: refleja las posiciones del ${date}, que la CFTC publicó unos días después.`
        : `Positioning is weekly: it reflects positions on ${date}, which the CFTC published a few days later.`,
    );
  }
  if (reading.inputs.ofr) {
    const date = formatDate(reading.inputs.ofr, lang);
    notes.push(
      es
        ? `El índice de estrés se publica con dos días hábiles de retraso; su último valor es del ${date}.`
        : `The stress index is published with a two-business-day delay; its latest value is from ${date}.`,
    );
  }

  return notes;
}

function signalInline(key, lang) {
  return key.startsWith("flow_")
    ? bucketOf(key.slice("flow_".length))?.inline[lang] ?? key
    : SIGNAL_INLINE[key]?.[lang] ?? key;
}

// What moved since the previous edition, in words: one sentence about the
// score and one note each about the signals and the data that arrived.
// Null when the edition has nothing to be compared with.
export function changeText(reading, lang) {
  const { change } = reading;
  if (!change) {
    return null;
  }

  const es = lang === "es";
  const date = formatDate(change.since, lang);
  const now = formatNumber(reading.regime.score, lang, { digits: 1, signed: true });
  const before = formatNumber(change.previous_score, lang, { digits: 1, signed: true });
  const size = formatNumber(Math.abs(change.score), lang, { digits: 1 });

  let summary;
  if (change.score === 0) {
    summary = es
      ? `Desde la edición del ${date}, la puntuación se mantiene en ${now}.`
      : `Since the ${date} edition, the score is unchanged at ${now}.`;
  } else if (es) {
    summary = `Desde la edición del ${date}, la puntuación ${change.score > 0 ? "sube" : "baja"} ${size} puntos, de ${before} a ${now}.`;
  } else {
    summary = `Since the ${date} edition, the score is ${change.score > 0 ? "up" : "down"} ${size} points, from ${before} to ${now}.`;
  }

  const notes = [];
  const turned = change.signals.length;
  if (!turned) {
    notes.push(es ? "Ninguna señal cambia de sentido." : "No signal changes direction.");
  } else {
    const sentences = [
      turned === 1
        ? (es ? "Cambia de sentido una señal." : "One signal changes direction.")
        : (es ? `Cambian de sentido ${turned} señales.` : `${turned} signals change direction.`),
    ];
    for (const sign of ["1", "-1", "0"]) {
      const names = change.signals
        .filter((signal) => String(signal.to) === sign)
        .map((signal) => signalInline(signal.key, lang));
      if (names.length) {
        sentences.push(`${TURNED_TO[sign][lang][names.length === 1 ? 0 : 1]}: ${joinList(names, lang)}.`);
      }
    }
    notes.push(sentences.join(" "));
  }

  const arrived = change.new_data
    .filter((source) => SOURCE_TOPICS[source] && reading.inputs[source])
    .map((source) => `${SOURCE_TOPICS[source][lang]} (${formatDate(reading.inputs[source], lang)})`);
  if (arrived.length) {
    notes.push(`${es ? "Datos nuevos" : "New data"}: ${joinList(arrived, lang)}.`);
  }

  return { summary, notes };
}

// The text of one edition in one language.
export function renderBrief(reading, lang) {
  const summary = [
    stressSentence(reading.stress, lang),
    flowsSentence(reading, lang),
    agreementSentence(reading, lang),
  ].filter(Boolean);

  return {
    headline: headline(reading.regime, lang),
    summary: summary.join(" "),
    bullets: [
      ...stressBullets(reading.stress, lang),
      ...ratesBullets(reading.rates, lang),
      ...flowBullets(reading, lang),
    ],
    caveats: caveats(reading, lang),
  };
}

export function issueMessage(issue, lang) {
  const source = SOURCES[issue.source]?.name[lang] ?? issue.source;
  const detail = (ISSUE_MESSAGES[issue.code] ?? ISSUE_MESSAGES.missing)[lang];
  return `${source}: ${detail}`;
}
