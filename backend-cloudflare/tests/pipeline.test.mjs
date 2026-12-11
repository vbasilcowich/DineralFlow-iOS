import assert from "node:assert/strict";
import test from "node:test";

import { fetchLatest, mergeObservations, runEdition } from "../src/pipeline.mjs";
import { MemoryStore } from "../src/store.mjs";
import { RISK_OFF_MARKET, RISK_ON_MARKET, buildSeries, fakeSources, seriesUntil, toObservations } from "./helpers.mjs";

// The market as the sources show it on three consecutive days. Only the
// Treasury publishes something new each day.
const FULL = buildSeries(RISK_ON_MARKET);
const UNTIL_MONDAY = seriesUntil(FULL, "2026-12-07");
const UNTIL_TUESDAY = seriesUntil(FULL, "2026-12-08");

async function archiveOf(series) {
  const store = new MemoryStore();
  await store.upsertObservations(toObservations(series));
  return store;
}

function at(timestamp) {
  return new Date(timestamp);
}

test("pipeline: publishes one edition when a source has something new", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  const outcome = await runEdition({
    store,
    now: at("2026-12-09T00:00:05Z"),
    fetchImpl: fakeSources(UNTIL_TUESDAY).fetchImpl,
  });

  assert.equal(outcome.status, "published");
  assert.equal(outcome.edition_date, "2026-12-09");
  assert.equal(outcome.regime, "risk_on");
  assert.equal(outcome.coverage, 13);
  // Only Tuesday's three Treasury points were missing from the archive.
  assert.equal(outcome.observations, 3);

  const record = await store.latestReading();
  assert.equal(record.reading.origin, "published");
  assert.equal(record.reading.generated_at, "2026-12-09T00:00:05.000Z");
  assert.deepEqual(record.reading.inputs, { ofr: "2026-12-07", treasury: "2026-12-08", cftc: "2026-12-01" });
  assert.equal(record.text_origin, "template");
  assert.ok(record.text.es.summary.length > 40 && record.text.en.summary.length > 40);
  assert.deepEqual(store.jobRuns.map((run) => run.status), ["published"]);
});

test("pipeline: an edition is never rewritten, and a day without news gets none", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  const tuesday = fakeSources(UNTIL_TUESDAY);
  await runEdition({ store, now: at("2026-12-09T00:00:00Z"), fetchImpl: tuesday.fetchImpl });
  const first = await store.latestReading();
  const callsAfterFirst = tuesday.calls.length;

  // Later the same day: nothing is fetched and nothing changes.
  const again = await runEdition({ store, now: at("2026-12-09T06:00:00Z"), fetchImpl: fakeSources(FULL).fetchImpl });
  assert.equal(again.status, "already_published");
  assert.equal(tuesday.calls.length, callsAfterFirst);
  assert.deepEqual(await store.latestReading(), first);

  // Next day, new Treasury data: a new edition that continues the regime.
  const next = await runEdition({ store, now: at("2026-12-10T00:00:00Z"), fetchImpl: fakeSources(FULL).fetchImpl });
  assert.equal(next.status, "published");
  assert.equal(next.regime_changed, false);
  const second = await store.latestReading();
  assert.equal(second.reading.edition_date, "2026-12-10");
  assert.equal(second.reading.regime.previous_key, first.reading.regime.key);
  assert.equal(second.reading.regime.since, "2026-12-09");
  assert.equal(second.reading.regime.editions, 2);
  // It also records what moved since the first one, which had no "before".
  assert.equal(first.reading.change, null);
  assert.deepEqual(second.reading.change, {
    since: "2026-12-09",
    score: 0,
    previous_score: first.reading.regime.score,
    new_data: ["treasury"],
    signals: [],
  });

  // The day after, the sources still show the same dates.
  const quiet = await runEdition({ store, now: at("2026-12-11T00:00:00Z"), fetchImpl: fakeSources(FULL).fetchImpl });
  assert.equal(quiet.status, "no_new_data");
  assert.equal((await store.latestReading()).reading.edition_date, "2026-12-10");
  assert.equal((await store.listSummaries("2026-01-01")).length, 2);
  assert.deepEqual(store.jobRuns.map((run) => run.status), ["published", "published", "no_new_data"]);
});

test("pipeline: a change of regime is recorded on the edition that brings it", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  await runEdition({ store, now: at("2026-12-09T00:00:00Z"), fetchImpl: fakeSources(UNTIL_TUESDAY).fetchImpl });

  // Overnight the market turns: stress jumps and funds leave risk assets.
  const turned = buildSeries({ ...RISK_OFF_MARKET, lastDaily: "2026-12-10", lastStress: "2026-12-08", lastWeekly: "2026-12-08" });
  const outcome = await runEdition({ store, now: at("2026-12-12T00:00:00Z"), fetchImpl: fakeSources(turned).fetchImpl });

  assert.equal(outcome.status, "published");
  assert.equal(outcome.regime, "risk_off");
  assert.equal(outcome.regime_changed, true);
  const record = await store.latestReading();
  assert.deepEqual(
    [record.reading.regime.previous_key, record.reading.regime.since, record.reading.regime.editions],
    ["risk_on", "2026-12-12", 1],
  );
  assert.equal(record.text.es.headline, "Giro hacia la aversión al riesgo");
});

test("pipeline: while a source is failing it waits, and the last run of the day publishes anyway", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  const withoutCftc = () => fakeSources(UNTIL_TUESDAY, { failing: ["cftc"] }).fetchImpl;

  const morning = await runEdition({ store, now: at("2026-12-09T06:00:00Z"), fetchImpl: withoutCftc() });
  assert.equal(morning.status, "waiting_for_source");
  assert.match(morning.detail, /^cftc:http_error:500$/);
  assert.equal(await store.latestReading(), null);

  const evening = await runEdition({ store, now: at("2026-12-09T18:00:00Z"), fetchImpl: withoutCftc() });
  assert.equal(evening.status, "published");
  const record = await store.latestReading();
  // The archived positioning is still recent, so the reading is complete and
  // says which source could not be read.
  assert.equal(record.reading.coverage.available, 13);
  assert.deepEqual(record.reading.issues, [{ source: "cftc", code: "unreachable" }]);
  assert.deepEqual(store.jobRuns.map((run) => run.status), ["waiting_for_source", "published"]);
});

test("pipeline: with every source down nothing is published and the reason is logged", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  const outcome = await runEdition({
    store,
    now: at("2026-12-09T18:00:00Z"),
    fetchImpl: fakeSources(FULL, { failing: ["ofr", "treasury", "cftc"] }).fetchImpl,
  });

  assert.equal(outcome.status, "no_new_data");
  assert.match(outcome.detail, /ofr:http_error:500, treasury:http_error:500, cftc:http_error:500/);
  assert.equal(await store.latestReading(), null);
});

test("pipeline: an empty archive stores what it reads but cannot publish yet", async () => {
  const store = new MemoryStore();
  const outcome = await runEdition({ store, now: at("2026-12-10T00:00:00Z"), fetchImpl: fakeSources(FULL).fetchImpl });

  assert.equal(outcome.status, "no_reading");
  assert.equal(outcome.detail, "not_enough_history");
  assert.equal(await store.latestReading(), null);
  // Thirty daily rows per series and the eight weekly reports of the last 60 days.
  assert.equal(store.observations.get("ofr_fsi").size, 30);
  assert.equal(store.observations.get("ust_10y").size, 30);
  assert.equal(store.observations.get("cot_gold_net_pct").size, 8);
});

test("pipeline: a failure is logged before it is raised", async () => {
  const store = await archiveOf(UNTIL_MONDAY);
  store.readSeries = async () => {
    throw new Error("d1_unavailable");
  };

  await assert.rejects(
    runEdition({ store, now: at("2026-12-09T00:00:00Z"), fetchImpl: fakeSources(UNTIL_TUESDAY).fetchImpl }),
    /d1_unavailable/,
  );
  assert.deepEqual(store.jobRuns.map((run) => [run.status, run.message]), [["error", "d1_unavailable"]]);
});

test("pipeline: only new or corrected observations are written", () => {
  const series = { ust_10y: [{ date: "2026-12-07", value: 5.01 }, { date: "2026-12-08", value: 5.01 }] };
  const changed = mergeObservations(series, [
    { series_key: "ust_10y", obs_date: "2026-12-07", value: 5.01 },
    { series_key: "ust_10y", obs_date: "2026-12-08", value: 5.02 },
    { series_key: "ust_10y", obs_date: "2026-12-09", value: 4.92 },
    { series_key: "ust_2y", obs_date: "2026-12-09", value: 4.78 },
  ]);

  assert.deepEqual(changed.map((item) => `${item.series_key}@${item.obs_date}`), [
    "ust_10y@2026-12-08",
    "ust_10y@2026-12-09",
    "ust_2y@2026-12-09",
  ]);
  assert.deepEqual(series.ust_10y.map((point) => point.value), [5.01, 5.02, 4.92]);
  assert.deepEqual(series.ust_2y, [{ date: "2026-12-09", value: 4.78 }]);
});

test("pipeline: a scheduled run reads only the newest rows of each source", async () => {
  const sources = fakeSources(FULL);
  const { observations, failures } = await fetchLatest({ fetchImpl: sources.fetchImpl, today: "2026-12-10" });

  assert.deepEqual(failures, []);
  const count = (key) => observations.filter((item) => item.series_key === key).length;
  assert.equal(count("ofr_fsi"), 30);
  assert.equal(count("ust_10y"), 30);
  assert.equal(count("ust_real_10y"), 30);
  assert.equal(count("cot_us_equities_net_pct"), 8);
  assert.equal(sources.calls.length, 5);

  // In January the new year's file is still short (or missing), so last
  // year's is read as well.
  const january = fakeSources(FULL);
  const early = await fetchLatest({ fetchImpl: january.fetchImpl, today: "2027-01-04" });
  assert.deepEqual(early.failures, []);
  assert.equal(january.calls.filter((url) => url.includes("/2026/")).length, 2);
  assert.equal(january.calls.filter((url) => url.includes("/2027/")).length, 2);
  assert.equal(early.observations.filter((item) => item.series_key === "ust_10y").length, 30);
});
