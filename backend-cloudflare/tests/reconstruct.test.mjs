import assert from "node:assert/strict";
import test from "node:test";

import { reconstructEditions } from "../src/reconstruct.mjs";
import { RISK_OFF_MARKET, buildSeries } from "./helpers.mjs";

const GENERATED_AT = "2026-12-10T00:00:00.000Z";

function rebuild(options = {}) {
  return reconstructEditions({
    series: buildSeries(RISK_OFF_MARKET),
    fromDate: "2026-10-01",
    toDate: "2026-12-10",
    generatedAt: GENERATED_AT,
    warmupDays: 60,
    ...options,
  });
}

test("reconstruction: one edition per day with news, each blind to its own future", () => {
  const records = rebuild();

  assert.ok(records.length >= 45 && records.length <= 52, `editions: ${records.length}`);
  const dates = records.map((record) => record.edition_date);
  assert.deepEqual(dates, [...dates].sort());
  assert.equal(new Set(dates).size, dates.length);
  assert.equal(dates.at(-1), "2026-12-10");

  for (const [index, record] of records.entries()) {
    const { reading } = record.payload;
    assert.equal(reading.origin, "reconstructed");
    assert.equal(record.origin, "reconstructed");
    assert.ok(reading.inputs.treasury < record.edition_date);
    assert.ok(reading.inputs.ofr < record.edition_date);
    assert.ok(reading.inputs.cftc < record.edition_date);
    assert.ok(reading.as_of < record.edition_date);
    if (index > 0) {
      assert.notEqual(record.input_signature, records[index - 1].input_signature);
    }
    // The US sources publish Monday to Friday, so nothing new can be seen
    // on a Sunday or a Monday.
    const weekday = new Date(`${record.edition_date}T00:00:00Z`).getUTCDay();
    assert.ok(weekday >= 2 && weekday <= 6, record.edition_date);
  }
});

test("reconstruction: every edition carries its summary and its text in both languages", () => {
  const record = rebuild().at(-1);

  assert.equal(record.regime_key, "risk_off");
  assert.equal(record.created_at, GENERATED_AT);
  assert.equal(record.summary.score, record.payload.reading.regime.score);
  assert.equal(record.summary.headline.es, record.payload.text.es.headline);
  assert.equal(record.summary.headline.en, record.payload.text.en.headline);
  assert.equal(record.payload.text_origin, "template");
  assert.match(record.payload.text.es.caveats[0], /se reconstruyó después/);
  assert.match(record.payload.text.en.caveats[0], /reconstructed afterwards/);
  // Small enough for the history endpoint to read ninety of them at once.
  assert.ok(JSON.stringify(record.summary).length < 400);
});

test("reconstruction: the regime of the first edition comes from the days before it", () => {
  const records = rebuild();
  const cold = rebuild({ warmupDays: 0 });

  // Without a warm-up the first edition has no past; with it, the regime has
  // already been running for a while.
  assert.equal(cold[0].payload.reading.regime.previous_key, null);
  assert.equal(cold[0].payload.reading.regime.editions, 1);
  assert.notEqual(records[0].payload.reading.regime.previous_key, null);
  assert.ok(records[0].payload.reading.regime.editions > 1);
  assert.ok(records[0].payload.reading.regime.since < "2026-10-01");

  // Each edition continues the one before it.
  for (let index = 1; index < records.length; index += 1) {
    const regime = records[index].payload.reading.regime;
    const before = records[index - 1].payload.reading.regime;
    assert.equal(regime.previous_key, before.key);
    assert.equal(regime.editions, regime.changed ? 1 : before.editions + 1);
    assert.equal(regime.since, regime.changed ? records[index].edition_date : before.since);
  }

  // The market ends in a jump of stress, so the last days turn to risk aversion.
  assert.ok(records.some((record) => record.payload.reading.regime.changed && record.regime_key === "risk_off"));
});
