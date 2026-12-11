import {
  FLOW_BUCKETS,
  LOOKBACK,
  SCHEMA_VERSION,
  SOURCES,
  STRESS_COMPONENTS,
  STRESS_REGIONS,
  STRESS_SERIES,
  flowSeriesKey,
} from "./catalog.mjs";
import { addDays, clamp, daysBetween, mean, percentileRank, round, stepChanges } from "./stats.mjs";

// Every rule that turns public series into a reading lives in this file.
//
// A signal runs from -100 to +100, where positive means "supports risk
// appetite". It is built from where a value sits against its own last three
// years, never from a hand-tuned scale, so no series needs a magic constant.

// A signal weaker than this is reported as neutral.
export const NEUTRAL_BAND = 20;
// The regime label has memory: the score has to clear REGIME_ENTER to start a
// risk-on or risk-off regime and fall back inside REGIME_EXIT to end it. On
// three years of real history a plain threshold flipped the label about 42
// times a year; these two bands cut that to about 21.
export const REGIME_ENTER = 25;
export const REGIME_EXIT = 10;
// A positioning level beyond these percentiles is flagged as stretched.
export const STRETCHED_HIGH = 90;
export const STRETCHED_LOW = 10;

const EXPECTED_RATE_SIGNALS = 3;
const SOURCE_KEYS = ["ofr", "treasury", "cftc"];
// How far ahead the next data of a source is looked for.
const EXPECTED_HORIZON_DAYS = 21;

function latestOf(points) {
  return points.length ? points[points.length - 1] : null;
}

function valueBack(points, steps) {
  const index = points.length - 1 - steps;
  return index >= 0 ? points[index].value : null;
}

function signOf(signal) {
  if (signal === null || signal === undefined) {
    return 0;
  }
  if (signal >= NEUTRAL_BAND) {
    return 1;
  }
  if (signal <= -NEUTRAL_BAND) {
    return -1;
  }
  return 0;
}

function change(points, steps) {
  const latest = latestOf(points);
  const previous = valueBack(points, steps);
  return latest && previous !== null ? latest.value - previous : null;
}

// Trailing average over `span` values (fewer at the start of the series).
//
// The stress index moves a lot from one day to the next. Read raw, it made the
// regime flip about 21 times a year on real history; read as a five-day
// average, about 17, at the cost of one day of delay in a sudden shock.
function trailingAverage(values, span) {
  const averages = [];
  let total = 0;
  for (let index = 0; index < values.length; index += 1) {
    total += values[index];
    if (index >= span) {
      total -= values[index - span];
    }
    averages.push(total / Math.min(index + 1, span));
  }
  return averages;
}

function buildStress(series, editionDate) {
  const points = series[STRESS_SERIES] ?? [];
  if (points.length < LOOKBACK.minDailyHistory) {
    return { status: points.length ? "insufficient_history" : "missing" };
  }

  const latest = latestOf(points);
  const values = trailingAverage(points.map((point) => point.value), LOOKBACK.stressAverage);
  const average = values[values.length - 1];
  const window = values.slice(-LOOKBACK.dailyWindow);
  const monthlyChanges = stepChanges(values.slice(-(LOOKBACK.dailyWindow + LOOKBACK.dailyMonth)), LOOKBACK.dailyMonth);
  const change1m = values.length > LOOKBACK.dailyMonth ? average - values[values.length - 1 - LOOKBACK.dailyMonth] : null;
  const levelPercentile = percentileRank(window, average);
  const changePercentile = percentileRank(monthlyChanges, change1m);
  const ageDays = daysBetween(latest.date, editionDate);

  // Components use the same five-day average, so their monthly moves add up
  // to the move of the index.
  const components = STRESS_COMPONENTS.map((component) => {
    const componentPoints = series[component.key] ?? [];
    const componentLatest = latestOf(componentPoints);
    const averages = trailingAverage(componentPoints.map((point) => point.value), LOOKBACK.stressAverage);
    const back = averages.length - 1 - LOOKBACK.dailyMonth;
    return {
      key: component.key,
      value: componentLatest ? round(componentLatest.value, 3) : null,
      change_1m: back >= 0 ? round(averages[averages.length - 1] - averages[back], 3) : null,
    };
  }).filter((component) => component.value !== null);

  const movers = components.filter((component) => component.change_1m !== null);
  const topMover = movers.length
    ? movers.reduce((top, component) => (Math.abs(component.change_1m) > Math.abs(top.change_1m) ? component : top))
    : null;

  const regions = STRESS_REGIONS.map((region) => {
    const regionLatest = latestOf(series[region.key] ?? []);
    return { key: region.key, value: regionLatest ? round(regionLatest.value, 3) : null };
  }).filter((region) => region.value !== null);

  return {
    status: ageDays > SOURCES.ofr.maxAgeDays ? "stale" : "ok",
    as_of: latest.date,
    age_days: ageDays,
    // Latest published value, and the average the rest of the block is built on.
    value: round(latest.value, 3),
    average: round(average, 3),
    average_days: LOOKBACK.stressAverage,
    // The index is built so that zero is its long-run average.
    above_average: average > 0,
    level_percentile: round(levelPercentile, 1),
    change_1w: values.length > LOOKBACK.dailyWeek
      ? round(average - values[values.length - 1 - LOOKBACK.dailyWeek], 3)
      : null,
    change_1m: round(change1m, 3),
    change_percentile: round(changePercentile, 1),
    // Low stress and falling stress both support risk appetite.
    level_signal: round((50 - levelPercentile) * 2, 1),
    trend_signal: round((50 - changePercentile) * 2, 1),
    top_mover: topMover,
    components,
    regions,
  };
}

// Joins two daily series on their dates and returns a - b.
function spread(seriesA, seriesB) {
  const lookup = new Map(seriesB.map((point) => [point.date, point.value]));
  const joined = [];
  for (const point of seriesA) {
    const other = lookup.get(point.date);
    if (other !== undefined) {
      joined.push({ date: point.date, value: point.value - other });
    }
  }
  return joined;
}

function toBasisPoints(value) {
  return value === null ? null : round(value * 100, 1);
}

function buildRates(series, editionDate) {
  const tenYear = series.ust_10y ?? [];
  if (tenYear.length < LOOKBACK.minDailyHistory) {
    return { status: tenYear.length ? "insufficient_history" : "missing" };
  }

  const latest = latestOf(tenYear);
  const ageDays = daysBetween(latest.date, editionDate);
  const window = tenYear.slice(-LOOKBACK.dailyWindow).map((point) => point.value);
  const slope = spread(tenYear, series.ust_2y ?? []);
  const breakeven = spread(tenYear, series.ust_real_10y ?? []);
  const twoYear = latestOf(series.ust_2y ?? []);
  const realTenYear = latestOf(series.ust_real_10y ?? []);
  const slopeLatest = latestOf(slope);
  const breakevenLatest = latestOf(breakeven);

  return {
    status: ageDays > SOURCES.treasury.maxAgeDays ? "stale" : "ok",
    as_of: latest.date,
    age_days: ageDays,
    ust_10y: {
      value: round(latest.value, 2),
      change_1w_bp: toBasisPoints(change(tenYear, LOOKBACK.dailyWeek)),
      change_1m_bp: toBasisPoints(change(tenYear, LOOKBACK.dailyMonth)),
      level_percentile: round(percentileRank(window, latest.value), 1),
    },
    ust_2y: twoYear && twoYear.date === latest.date ? { value: round(twoYear.value, 2) } : null,
    slope_2s10s: slopeLatest && slopeLatest.date === latest.date
      ? {
          value_bp: toBasisPoints(slopeLatest.value),
          change_1m_bp: toBasisPoints(change(slope, LOOKBACK.dailyMonth)),
          inverted: slopeLatest.value < 0,
        }
      : null,
    real_10y: realTenYear && realTenYear.date === latest.date ? { value: round(realTenYear.value, 2) } : null,
    breakeven_10y: breakevenLatest && breakevenLatest.date === latest.date
      ? {
          value: round(breakevenLatest.value, 2),
          change_1m_bp: toBasisPoints(change(breakeven, LOOKBACK.dailyMonth)),
        }
      : null,
  };
}

function buildFlow(bucket, series, editionDate) {
  const points = series[flowSeriesKey(bucket.key)] ?? [];
  if (points.length < LOOKBACK.minWeeklyHistory) {
    return { key: bucket.key, role: bucket.role, status: points.length ? "insufficient_history" : "missing" };
  }

  const latest = latestOf(points);
  const values = points.map((point) => point.value);
  const window = values.slice(-LOOKBACK.weeklyWindow);
  const monthlyChanges = stepChanges(
    values.slice(-(LOOKBACK.weeklyWindow + LOOKBACK.weeklyMonth)),
    LOOKBACK.weeklyMonth,
  );
  const change4w = change(points, LOOKBACK.weeklyMonth);
  const changePercentile = percentileRank(monthlyChanges, change4w);
  const ageDays = daysBetween(latest.date, editionDate);
  // How unusual the last four weeks were against three years of four-week
  // moves: +100 is the largest build-up, -100 the largest reduction.
  const score = (changePercentile - 50) * 2;
  const levelPercentile = percentileRank(window, latest.value);

  return {
    key: bucket.key,
    role: bucket.role,
    status: ageDays > SOURCES.cftc.maxAgeDays ? "stale" : "ok",
    as_of: latest.date,
    age_days: ageDays,
    value: round(latest.value, 1),
    level_percentile: round(levelPercentile, 1),
    stretched: levelPercentile >= STRETCHED_HIGH ? "high" : levelPercentile <= STRETCHED_LOW ? "low" : null,
    change_1w: round(change(points, 1), 1),
    change_4w: round(change4w, 1),
    change_percentile: round(changePercentile, 1),
    score: round(score, 1),
    direction: score >= NEUTRAL_BAND ? "inflow" : score <= -NEUTRAL_BAND ? "outflow" : "flat",
  };
}

function buildSignals(stress, flows) {
  const signals = [];

  if (stress.status === "ok") {
    signals.push({ key: "stress_level", group: "stress", value: stress.level_signal });
    signals.push({ key: "stress_trend", group: "stress", value: stress.trend_signal });
  }

  for (const flow of flows) {
    if (flow.status !== "ok" || flow.role === "other") {
      continue;
    }
    signals.push({
      key: `flow_${flow.key}`,
      group: "flows",
      // Money moving into a defensive asset counts against risk appetite.
      value: flow.role === "defensive" ? -flow.score : flow.score,
    });
  }

  return signals.map((signal) => ({ ...signal, value: round(signal.value, 1), sign: signOf(signal.value) }));
}

export function nextRegimeKey(score, previousKey) {
  if (previousKey === "risk_on") {
    if (score <= -REGIME_ENTER) {
      return "risk_off";
    }
    return score < REGIME_EXIT ? "mixed" : "risk_on";
  }
  if (previousKey === "risk_off") {
    if (score >= REGIME_ENTER) {
      return "risk_on";
    }
    return score > -REGIME_EXIT ? "mixed" : "risk_off";
  }
  if (score >= REGIME_ENTER) {
    return "risk_on";
  }
  return score <= -REGIME_ENTER ? "risk_off" : "mixed";
}

// `previous` is the regime block of the edition before this one, or null.
function buildRegime(stress, flows, previous, editionDate) {
  const usable = flows.filter((flow) => flow.status === "ok");
  const risk = usable.filter((flow) => flow.role === "risk").map((flow) => flow.score);
  const defensive = usable.filter((flow) => flow.role === "defensive").map((flow) => flow.score);

  const stressSignal = stress.status === "ok" ? (stress.level_signal + stress.trend_signal) / 2 : null;
  const flowSignal = risk.length && defensive.length ? (mean(risk) - mean(defensive)) / 2 : null;
  const parts = [stressSignal, flowSignal].filter((part) => part !== null);
  if (!parts.length) {
    return null;
  }

  const score = round(clamp(mean(parts), -100, 100), 1);
  const previousKey = previous?.key ?? null;
  const key = nextRegimeKey(score, previousKey);
  const continues = previousKey === key;

  return {
    key,
    score,
    stress_signal: round(stressSignal, 1),
    flow_signal: round(flowSignal, 1),
    previous_key: previousKey,
    changed: previousKey !== null && !continues,
    // First edition of the current run of this regime, and how long it has run.
    since: continues ? previous.since : editionDate,
    editions: continues ? previous.editions + 1 : 1,
  };
}

function buildAgreement(regime, signals) {
  const supportive = signals.filter((signal) => signal.sign > 0).length;
  const defensive = signals.filter((signal) => signal.sign < 0).length;
  const neutral = signals.length - supportive - defensive;
  const aligned = regime.key === "risk_on"
    ? supportive
    : regime.key === "risk_off"
      ? defensive
      : Math.max(supportive, defensive);

  return { supportive, defensive, neutral, total: signals.length, aligned };
}

function pickLeader(flows, direction) {
  const candidates = flows.filter((flow) => flow.status === "ok" && flow.direction === direction);
  if (!candidates.length) {
    return null;
  }

  const best = candidates.reduce((top, flow) =>
    direction === "inflow" ? (flow.score > top.score ? flow : top) : (flow.score < top.score ? flow : top));
  return best.key;
}

function buildIssues(stress, rates, flows) {
  const issues = [];
  if (stress.status !== "ok") {
    issues.push({ source: "ofr", code: stress.status });
  }
  if (rates.status !== "ok") {
    issues.push({ source: "treasury", code: rates.status });
  }

  const flowProblems = flows.filter((flow) => flow.status !== "ok");
  if (flowProblems.length) {
    // One line per kind of problem keeps a full outage from repeating eight times.
    for (const code of new Set(flowProblems.map((flow) => flow.status))) {
      issues.push({
        source: "cftc",
        code,
        buckets: flowProblems.filter((flow) => flow.status === code).map((flow) => flow.key),
      });
    }
  }

  return issues;
}

function latestDate(series, keys) {
  let latest = null;
  for (const key of keys) {
    const point = latestOf(series[key] ?? []);
    if (point && (latest === null || point.date > latest)) {
      latest = point.date;
    }
  }
  return latest;
}

export function inputSignature(inputs) {
  return SOURCE_KEYS.map((source) => `${source}:${inputs[source] ?? "none"}`).join("|");
}

// Newest observation date of each source's headline series.
export function latestInputs(series) {
  return {
    ofr: latestDate(series, [STRESS_SERIES]),
    treasury: latestDate(series, ["ust_10y"]),
    cftc: latestDate(series, FLOW_BUCKETS.map((bucket) => flowSeriesKey(bucket.key))),
  };
}

// What moved since the edition before this one. Null for the first edition
// and when the previous one is not a full reading.
function buildChange(regime, signals, inputs, previous) {
  if (!previous?.edition_date || typeof previous.regime?.score !== "number") {
    return null;
  }

  const before = new Map((previous.signals ?? []).map((signal) => [signal.key, signal.sign]));
  return {
    since: previous.edition_date,
    score: round(regime.score - previous.regime.score, 1),
    previous_score: previous.regime.score,
    // Sources that brought newer data than the previous edition had.
    new_data: SOURCE_KEYS.filter((source) => inputs[source] && inputs[source] > (previous.inputs?.[source] ?? "")),
    // Signals that now point a different way.
    signals: signals
      .filter((signal) => before.has(signal.key) && before.get(signal.key) !== signal.sign)
      .map((signal) => ({ key: signal.key, from: before.get(signal.key), to: signal.sign })),
  };
}

// Builds the language-neutral reading for one edition, or returns null when
// there is not enough data to say anything. `previous` is the reading of the
// edition before this one, or null.
export function buildReading({ series, editionDate, generatedAt, origin = "published", previous = null }) {
  const stress = buildStress(series, editionDate);
  const rates = buildRates(series, editionDate);
  const flows = FLOW_BUCKETS.map((bucket) => buildFlow(bucket, series, editionDate));
  const regime = buildRegime(stress, flows, previous?.regime ?? null, editionDate);
  if (!regime) {
    return null;
  }

  const signals = buildSignals(stress, flows);
  const rateSignals = rates.status === "ok"
    ? [rates.ust_10y, rates.slope_2s10s, rates.breakeven_10y].filter(Boolean).length
    : 0;
  const expected = 2 + FLOW_BUCKETS.length + EXPECTED_RATE_SIGNALS;
  const available =
    (stress.status === "ok" ? 2 : 0) + flows.filter((flow) => flow.status === "ok").length + rateSignals;
  const ratio = available / expected;

  const inputs = latestInputs(series);
  const dailyDates = [inputs.ofr, inputs.treasury].filter(Boolean).sort();

  return {
    schema_version: SCHEMA_VERSION,
    edition_date: editionDate,
    as_of: dailyDates.length ? dailyDates[dailyDates.length - 1] : inputs.cftc,
    generated_at: generatedAt,
    origin,
    source_mode: ratio >= 0.9 ? "live" : "partial",
    coverage: { available, expected, ratio: round(ratio, 3) },
    regime,
    agreement: buildAgreement(regime, signals),
    signals,
    change: buildChange(regime, signals, inputs, previous),
    stress,
    rates,
    flows,
    leading_inflow: pickLeader(flows, "inflow"),
    leading_outflow: pickLeader(flows, "outflow"),
    inputs,
    input_signature: inputSignature(inputs),
    issues: buildIssues(stress, rates, flows),
  };
}

function isBusinessDay(date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

function businessDaysBack(date, count) {
  let cursor = date;
  let remaining = count;
  while (remaining > 0) {
    cursor = addDays(cursor, -1);
    if (isBusinessDay(cursor)) {
      remaining -= 1;
    }
  }
  return cursor;
}

function nextBusinessDay(date) {
  let cursor = addDays(date, 1);
  while (!isBusinessDay(cursor)) {
    cursor = addDays(cursor, 1);
  }
  return cursor;
}

// Latest observation date each source had published by the start of
// `editionDate` (UTC). Public holidays are ignored, which can make a
// reconstruction one day too generous around them.
//   - Treasury rates for a day are out that same evening.
//   - The OFR index trails by two business days and is updated during the US
//     day, so the edition sees the value from three business days back.
//   - CFTC positions for a Tuesday are published on the Friday evening.
export function publicationCutoffs(editionDate) {
  return {
    treasury: addDays(editionDate, -1),
    ofr: businessDaysBack(editionDate, 3),
    cftc: addDays(editionDate, -4),
  };
}

// Cuts every series at what had been published by `editionDate`, so a
// reconstructed edition never sees data from its own future.
export function seriesAsOf(series, editionDate) {
  const limits = publicationCutoffs(editionDate);
  const result = {};
  for (const [key, points] of Object.entries(series)) {
    const limit = key.startsWith("cot_") ? limits.cftc : key.startsWith("ofr_") ? limits.ofr : limits.treasury;
    let end = points.length;
    while (end > 0 && points[end - 1].date > limit) {
      end -= 1;
    }
    result[key] = end === points.length ? points : points.slice(0, end);
  }
  return result;
}

// First edition after `editionDate` expected to carry newer data from each
// source than `inputs` has, on the same publication schedule as
// `publicationCutoffs`. Public holidays are ignored, so around them a date can
// be a day early. A source that is already late is expected in the next
// edition. Null for a source with no data at all.
export function expectedEditions(editionDate, inputs) {
  const expected = {};
  for (const source of SOURCE_KEYS) {
    expected[source] = null;
    const latest = inputs[source];
    if (!latest) {
      continue;
    }

    // Daily sources publish on business days; positioning is weekly.
    const awaited = source === "cftc" ? addDays(latest, 7) : nextBusinessDay(latest);
    for (let step = 1; step <= EXPECTED_HORIZON_DAYS; step += 1) {
      const date = addDays(editionDate, step);
      if (publicationCutoffs(date)[source] >= awaited) {
        expected[source] = date;
        break;
      }
    }
  }
  return expected;
}
