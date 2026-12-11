import {
  CADENCE_LABELS,
  DIRECTION_LABELS,
  DISCLAIMER,
  REGIME_LABELS,
  REGIME_MEANINGS,
  ROLE_LABELS,
  SIGNAL_LABELS,
  SIGN_LABELS,
  STRETCHED_LABELS,
  changeText,
  flowNote,
  issueMessage,
} from "./brief.mjs";
import { FLOW_BUCKETS, SCHEMA_VERSION, SOURCES, STRESS_COMPONENTS, STRESS_REGIONS } from "./catalog.mjs";
import { expectedEditions } from "./engine.mjs";

// Shapes a stored edition into what the app receives: the numbers as stored,
// plus every label and sentence in the requested language.

const bucketByKey = new Map(FLOW_BUCKETS.map((bucket) => [bucket.key, bucket]));
const componentByKey = new Map(STRESS_COMPONENTS.map((item) => [item.key, item]));
const regionByKey = new Map(STRESS_REGIONS.map((item) => [item.key, item]));

function presentStress(stress, lang) {
  if (!stress.components) {
    return stress;
  }

  const withLabel = (item) => ({ ...item, label: componentByKey.get(item.key)?.label[lang] ?? item.key });
  return {
    ...stress,
    top_mover: stress.top_mover ? withLabel(stress.top_mover) : null,
    components: stress.components.map(withLabel),
    regions: stress.regions.map((item) => ({ ...item, label: regionByKey.get(item.key)?.label[lang] ?? item.key })),
  };
}

function presentFlow(flow, lang) {
  const bucket = bucketByKey.get(flow.key);
  return {
    ...flow,
    label: bucket.label[lang],
    instrument: bucket.instrument[lang],
    role_label: ROLE_LABELS[flow.role][lang],
    direction_label: flow.direction ? DIRECTION_LABELS[flow.direction][lang] : null,
    stretched_label: flow.stretched ? STRETCHED_LABELS[flow.stretched][lang] : null,
    note: flowNote(flow, lang),
  };
}

function signalLabel(key, lang) {
  const label = key.startsWith("flow_")
    ? bucketByKey.get(key.slice("flow_".length))?.label[lang]
    : SIGNAL_LABELS[key]?.[lang];
  return label ?? key;
}

function presentSignal(signal, lang) {
  return { ...signal, label: signalLabel(signal.key, lang), sign_label: SIGN_LABELS[String(signal.sign)][lang] };
}

// Editions published before the change block existed have none.
function presentChange(reading, lang) {
  const text = changeText(reading, lang);
  if (!text) {
    return null;
  }

  return {
    ...reading.change,
    signals: reading.change.signals.map((signal) => ({
      ...signal,
      label: signalLabel(signal.key, lang),
      sign_label: SIGN_LABELS[String(signal.to)][lang],
    })),
    ...text,
  };
}

function presentSources(reading, expected, lang) {
  const status = {
    ofr: reading.stress.status,
    treasury: reading.rates.status,
    // Positioning counts as healthy while any of its markets is.
    cftc: reading.flows.some((flow) => flow.status === "ok")
      ? "ok"
      : reading.flows[0]?.status ?? "missing",
  };

  return Object.values(SOURCES).map((source) => ({
    key: source.key,
    name: source.name[lang],
    publisher: source.publisher[lang],
    url: source.url,
    cadence: source.cadence,
    cadence_label: CADENCE_LABELS[source.cadence][lang],
    as_of: reading.inputs[source.key] ?? null,
    // The edition expected to bring newer data from this source.
    next_expected: expected[source.key] ?? null,
    status: status[source.key],
  }));
}

export function presentReading(record, lang) {
  const { reading, text, text_origin: textOrigin } = record;
  const expected = expectedEditions(reading.edition_date, reading.inputs);
  const expectedDates = Object.values(expected).filter(Boolean).sort();
  return {
    schema_version: SCHEMA_VERSION,
    lang,
    edition_date: reading.edition_date,
    as_of: reading.as_of,
    generated_at: reading.generated_at,
    origin: reading.origin,
    source_mode: reading.source_mode,
    coverage: reading.coverage,
    // The next edition is expected when the first source has something new.
    next_edition: expectedDates[0] ?? null,
    regime: {
      ...reading.regime,
      label: REGIME_LABELS[reading.regime.key][lang],
      meaning: REGIME_MEANINGS[reading.regime.key][lang],
      previous_label: reading.regime.previous_key ? REGIME_LABELS[reading.regime.previous_key][lang] : null,
    },
    agreement: reading.agreement,
    signals: reading.signals.map((signal) => presentSignal(signal, lang)),
    change: presentChange(reading, lang),
    brief: { ...text[lang], origin: textOrigin },
    stress: presentStress(reading.stress, lang),
    rates: reading.rates,
    flows: reading.flows.map((flow) => presentFlow(flow, lang)),
    leading_inflow: reading.leading_inflow,
    leading_outflow: reading.leading_outflow,
    sources: presentSources(reading, expected, lang),
    issues: reading.issues.map((issue) => ({ ...issue, message: issueMessage(issue, lang) })),
    disclaimer: DISCLAIMER[lang],
  };
}

// The compact row kept next to each edition so the history endpoint never has
// to parse full payloads.
export function summarizeReading(reading, text) {
  return {
    score: reading.regime.score,
    changed: reading.regime.changed,
    stress_average: reading.stress.average ?? null,
    ust_10y: reading.rates.ust_10y?.value ?? null,
    aligned: reading.agreement.aligned,
    total: reading.agreement.total,
    leading_inflow: reading.leading_inflow,
    leading_outflow: reading.leading_outflow,
    coverage_ratio: reading.coverage.ratio,
    headline: { en: text.en.headline, es: text.es.headline },
  };
}

function presentLeader(key, lang) {
  const bucket = key ? bucketByKey.get(key) : null;
  return bucket ? { key, label: bucket.label[lang] } : null;
}

export function presentHistory({ rows, window, from, to, lang }) {
  const points = rows.map((row) => ({
    edition_date: row.edition_date,
    as_of: row.as_of,
    origin: row.origin,
    regime_key: row.regime_key,
    regime_label: REGIME_LABELS[row.regime_key][lang],
    score: row.summary.score,
    changed: row.summary.changed,
    stress_average: row.summary.stress_average,
    ust_10y: row.summary.ust_10y,
    aligned: row.summary.aligned,
    total: row.summary.total,
    leading_inflow: presentLeader(row.summary.leading_inflow, lang),
    leading_outflow: presentLeader(row.summary.leading_outflow, lang),
    coverage_ratio: row.summary.coverage_ratio,
    headline: row.summary.headline[lang],
  }));

  const editionsByRegime = { risk_on: 0, mixed: 0, risk_off: 0 };
  for (const point of points) {
    editionsByRegime[point.regime_key] += 1;
  }

  return {
    schema_version: SCHEMA_VERSION,
    lang,
    window,
    from,
    to,
    points,
    stats: {
      editions: points.length,
      reconstructed: points.filter((point) => point.origin === "reconstructed").length,
      // The first point may itself be a change, but its "before" is outside the window.
      regime_changes: points.slice(1).filter((point) => point.changed).length,
      editions_by_regime: editionsByRegime,
    },
  };
}
