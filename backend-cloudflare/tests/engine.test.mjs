import assert from "node:assert/strict";
import test from "node:test";

import { FLOW_SERIES } from "../src/catalog.mjs";
import {
  REGIME_ENTER,
  REGIME_EXIT,
  buildReading,
  expectedEditions,
  nextRegimeKey,
  publicationCutoffs,
  seriesAsOf,
} from "../src/engine.mjs";
import { percentileRank, round, stepChanges } from "../src/stats.mjs";
import { RISK_OFF_MARKET, RISK_ON_MARKET, buildSeries } from "./helpers.mjs";

const EDITION = "2026-12-10";
const GENERATED_AT = "2026-12-10T00:00:00.000Z";

function read(market = {}, extra = {}) {
  return buildReading({ series: buildSeries(market), editionDate: EDITION, generatedAt: GENERATED_AT, ...extra });
}

test("stats: percentile rank counts ties as half, step changes skip the first values", () => {
  assert.equal(percentileRank([1, 2, 3, 4], 4), 87.5);
  assert.equal(percentileRank([1, 2, 3, 4], 0), 0);
  assert.equal(percentileRank([5, 5, 5, 5], 5), 50);
  assert.equal(percentileRank([], 1), null);
  assert.deepEqual(stepChanges([1, 3, 6, 10], 2), [5, 7]);
  assert.equal(Object.is(round(-0.0004, 2), 0), true);
});

test("regime: a jump in stress with funds leaving risk assets reads as risk aversion", () => {
  const reading = read(RISK_OFF_MARKET);

  assert.equal(reading.regime.key, "risk_off");
  assert.ok(reading.regime.score <= -REGIME_ENTER);
  assert.ok(reading.stress.level_signal < 0 && reading.stress.trend_signal < 0);
  assert.equal(reading.stress.above_average, true);
  assert.equal(reading.stress.top_mover.key, "ofr_fsi_credit");
  assert.deepEqual(reading.agreement, { supportive: 0, defensive: 8, neutral: 0, total: 8, aligned: 8 });
  assert.equal(reading.leading_outflow, "us_equities");
  assert.equal(reading.flows.find((flow) => flow.key === "treasuries").direction, "inflow");
});

test("regime: easing stress with funds moving into risk assets reads as risk appetite", () => {
  const reading = read(RISK_ON_MARKET);

  assert.equal(reading.regime.key, "risk_on");
  assert.ok(reading.regime.score >= REGIME_ENTER);
  assert.equal(reading.agreement.supportive, 8);
  assert.equal(reading.leading_inflow, "us_equities");
  // Money moving into a defensive asset counts against risk appetite, so its
  // signal carries the opposite sign of its flow score.
  const gold = reading.flows.find((flow) => flow.key === "gold");
  const goldSignal = reading.signals.find((signal) => signal.key === "flow_gold");
  assert.equal(goldSignal.value, -gold.score);
});

test("stress: the index is read as a five-day average, next to its latest value", () => {
  const series = buildSeries(RISK_OFF_MARKET);
  const reading = buildReading({ series, editionDate: EDITION, generatedAt: GENERATED_AT });
  const lastFive = series.ofr_fsi.slice(-5).map((point) => point.value);
  const monthAgo = series.ofr_fsi.slice(-26, -21).map((point) => point.value);
  const average = (values) => values.reduce((total, value) => total + value, 0) / values.length;

  assert.equal(reading.stress.value, series.ofr_fsi.at(-1).value);
  assert.equal(reading.stress.average, round(average(lastFive), 3));
  assert.equal(reading.stress.average_days, 5);
  assert.equal(reading.stress.change_1m, round(average(lastFive) - average(monthAgo), 3));
  // The monthly moves of the five components add up to the move of the index.
  assert.equal(reading.stress.components.length, 5);
  assert.equal(reading.stress.top_mover.change_1m, 2.635);
});

test("regime: oil and bitcoin are reported but never move the score", () => {
  const base = read(RISK_ON_MARKET);
  const tilted = read({ ...RISK_ON_MARKET, flowShift: { ...RISK_ON_MARKET.flowShift, oil: -15, bitcoin: -15 } });

  assert.equal(tilted.regime.score, base.regime.score);
  assert.equal(tilted.signals.some((signal) => /oil|bitcoin/.test(signal.key)), false);
  assert.equal(tilted.flows.find((flow) => flow.key === "oil").direction, "outflow");
});

test("regime: the label has memory, so a score between the two bands keeps the previous regime", () => {
  const between = (REGIME_ENTER + REGIME_EXIT) / 2;

  assert.equal(nextRegimeKey(between, null), "mixed");
  assert.equal(nextRegimeKey(between, "mixed"), "mixed");
  assert.equal(nextRegimeKey(between, "risk_on"), "risk_on");
  assert.equal(nextRegimeKey(-between, "risk_off"), "risk_off");
  assert.equal(nextRegimeKey(REGIME_EXIT - 0.1, "risk_on"), "mixed");
  assert.equal(nextRegimeKey(-REGIME_ENTER, "risk_on"), "risk_off");
  assert.equal(nextRegimeKey(REGIME_ENTER, "risk_off"), "risk_on");
  assert.equal(nextRegimeKey(REGIME_ENTER, null), "risk_on");
});

test("regime: it tracks since when the current regime runs and whether it just changed", () => {
  const continued = read(RISK_OFF_MARKET, {
    previous: { regime: { key: "risk_off", since: "2026-12-02", editions: 6 } },
  });
  assert.deepEqual(
    [continued.regime.previous_key, continued.regime.changed, continued.regime.since, continued.regime.editions],
    ["risk_off", false, "2026-12-02", 7],
  );

  const turned = read(RISK_OFF_MARKET, { previous: { regime: { key: "risk_on", since: "2026-11-03", editions: 20 } } });
  assert.deepEqual(
    [turned.regime.previous_key, turned.regime.changed, turned.regime.since, turned.regime.editions],
    ["risk_on", true, EDITION, 1],
  );

  const first = read(RISK_OFF_MARKET);
  assert.deepEqual([first.regime.previous_key, first.regime.changed, first.regime.editions], [null, false, 1]);
});

test("coverage: the full reading uses thirteen indicators from three sources", () => {
  const reading = read();

  assert.deepEqual(reading.coverage, { available: 13, expected: 13, ratio: 1 });
  assert.equal(reading.source_mode, "live");
  assert.deepEqual(reading.issues, []);
  assert.deepEqual(reading.inputs, { ofr: "2026-12-07", treasury: "2026-12-09", cftc: "2026-12-01" });
  assert.equal(reading.input_signature, "ofr:2026-12-07|treasury:2026-12-09|cftc:2026-12-01");
  assert.equal(reading.as_of, "2026-12-09");
  assert.equal(reading.rates.breakeven_10y.value, round(reading.rates.ust_10y.value - reading.rates.real_10y.value, 2));
  assert.equal(reading.rates.slope_2s10s.inverted, false);
});

test("coverage: a missing source is named and the reading says it is partial", () => {
  const series = buildSeries(RISK_OFF_MARKET);
  for (const key of FLOW_SERIES) {
    delete series[key];
  }
  const reading = buildReading({ series, editionDate: EDITION, generatedAt: GENERATED_AT });

  assert.equal(reading.source_mode, "partial");
  assert.deepEqual(reading.coverage, { available: 5, expected: 13, ratio: 0.385 });
  assert.equal(reading.regime.flow_signal, null);
  assert.equal(reading.regime.score, reading.regime.stress_signal);
  assert.equal(reading.agreement.total, 2);
  assert.equal(reading.issues.length, 1);
  assert.deepEqual([reading.issues[0].source, reading.issues[0].code], ["cftc", "missing"]);
  assert.equal(reading.issues[0].buckets.length, 8);
  assert.deepEqual([reading.leading_inflow, reading.leading_outflow], [null, null]);
});

test("coverage: a source that stopped publishing is flagged as stale and leaves the score", () => {
  // The stress index last moved on 27 November: thirteen days before the edition.
  const reading = buildReading({
    series: buildSeries({ ...RISK_OFF_MARKET, lastStress: "2026-11-27" }),
    editionDate: EDITION,
    generatedAt: GENERATED_AT,
  });

  assert.equal(reading.stress.status, "stale");
  assert.equal(reading.stress.age_days, 13);
  assert.equal(reading.regime.stress_signal, null);
  assert.equal(reading.regime.score, reading.regime.flow_signal);
  assert.equal(reading.signals.some((signal) => signal.group === "stress"), false);
  assert.deepEqual(reading.issues, [{ source: "ofr", code: "stale" }]);
  assert.deepEqual(reading.coverage, { available: 11, expected: 13, ratio: 0.846 });
  assert.equal(reading.source_mode, "partial");
});

test("coverage: with no usable source there is no reading at all", () => {
  assert.equal(buildReading({ series: {}, editionDate: EDITION, generatedAt: GENERATED_AT }), null);

  const short = buildSeries({ days: 60, weeks: 20 });
  assert.equal(buildReading({ series: short, editionDate: EDITION, generatedAt: GENERATED_AT }), null);

  // Nine days later every source is past its allowed age.
  const stale = buildReading({ series: buildSeries(), editionDate: "2026-12-19", generatedAt: GENERATED_AT });
  assert.equal(stale, null);
});

test("reconstruction: an edition only sees what each source had already published", () => {
  // Thursday: Treasury up to Wednesday, OFR up to Monday, CFTC up to the
  // Tuesday report of the week before (published on Friday).
  assert.deepEqual(publicationCutoffs("2026-12-10"), {
    treasury: "2026-12-09",
    ofr: "2026-12-07",
    cftc: "2026-12-06",
  });
  // Saturday: the Tuesday report came out on Friday evening.
  assert.equal(publicationCutoffs("2026-12-05").cftc, "2026-12-01");
  // Monday: nothing new over the weekend.
  assert.deepEqual(publicationCutoffs("2026-12-07"), {
    treasury: "2026-12-06",
    ofr: "2026-12-02",
    cftc: "2026-12-03",
  });

  const visible = seriesAsOf(buildSeries(), "2026-12-04");
  assert.equal(visible.ust_10y.at(-1).date, "2026-12-03");
  assert.equal(visible.ofr_fsi.at(-1).date, "2026-12-01");
  assert.equal(visible.ofr_fsi_credit.at(-1).date, "2026-12-01");
  assert.equal(visible.cot_gold_net_pct.at(-1).date, "2026-11-24");
});

test("change: an edition records what moved since the one before it", () => {
  const first = read(RISK_ON_MARKET);
  // The first edition has nothing to be compared with.
  assert.equal(first.change, null);
  // Neither has one whose previous edition is not a full reading.
  assert.equal(read(RISK_ON_MARKET, { previous: { regime: { key: "risk_on", since: EDITION, editions: 1 } } }).change, null);

  // Next day only the Treasury has news. Rates do not count towards the score.
  const quiet = buildReading({
    series: buildSeries({ ...RISK_ON_MARKET, lastDaily: "2026-12-10" }),
    editionDate: "2026-12-11",
    generatedAt: GENERATED_AT,
    previous: first,
  });
  assert.deepEqual(quiet.change, {
    since: EDITION,
    score: 0,
    previous_score: first.regime.score,
    new_data: ["treasury"],
    signals: [],
  });

  // Then the weekly report shows funds no longer leaving gold.
  const mild = buildReading({
    series: buildSeries({
      ...RISK_ON_MARKET,
      flowShift: { ...RISK_ON_MARKET.flowShift, gold: 0 },
      lastWeekly: "2026-12-08",
    }),
    editionDate: "2026-12-12",
    generatedAt: GENERATED_AT,
    previous: first,
  });
  assert.equal(mild.change.score, round(mild.regime.score - first.regime.score, 1));
  assert.ok(mild.change.score < 0);
  assert.deepEqual(mild.change.new_data, ["cftc"]);
  assert.deepEqual(mild.change.signals, [{ key: "flow_gold", from: 1, to: -1 }]);

  // A full turn: every source has news and every signal changes direction.
  const turned = buildReading({
    series: buildSeries({ ...RISK_OFF_MARKET, lastDaily: "2026-12-10", lastStress: "2026-12-08", lastWeekly: "2026-12-08" }),
    editionDate: "2026-12-12",
    generatedAt: GENERATED_AT,
    previous: first,
  });
  assert.deepEqual(turned.change.new_data, ["ofr", "treasury", "cftc"]);
  assert.equal(turned.change.signals.length, 8);
  assert.ok(turned.change.signals.every((signal) => signal.from === 1 && signal.to === -1));
  assert.equal(round(turned.change.previous_score + turned.change.score, 1), turned.regime.score);
});

test("schedule: each source says which edition should bring its next data", () => {
  // Friday: Treasury up to Thursday, OFR up to Tuesday, CFTC report of the
  // week before. Saturday's edition should bring all three.
  assert.deepEqual(
    expectedEditions("2026-12-11", { ofr: "2026-12-08", treasury: "2026-12-10", cftc: "2026-12-01" }),
    { ofr: "2026-12-12", treasury: "2026-12-12", cftc: "2026-12-12" },
  );
  // Saturday: the daily sources skip the weekend and positioning waits a week.
  assert.deepEqual(
    expectedEditions("2026-12-12", { ofr: "2026-12-09", treasury: "2026-12-11", cftc: "2026-12-08" }),
    { ofr: "2026-12-15", treasury: "2026-12-15", cftc: "2026-12-19" },
  );
  // A source that is already late is expected in the next edition, and one
  // with no data at all has no date.
  assert.deepEqual(
    expectedEditions("2026-12-16", { ofr: null, treasury: "2026-12-15", cftc: "2026-12-01" }),
    { ofr: null, treasury: "2026-12-17", cftc: "2026-12-17" },
  );

  // The dates agree with what a reconstruction would see on those days.
  assert.equal(publicationCutoffs("2026-12-19").cftc, "2026-12-15");
  assert.equal(publicationCutoffs("2026-12-15").ofr, "2026-12-10");
});
