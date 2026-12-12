import assert from "node:assert/strict";
import test from "node:test";

import { cftcUrl, parseCftcRows } from "../src/sources/cftc.mjs";
import { SourceError, fetchJson, fetchText } from "../src/sources/http.mjs";
import { parseOfrFsiCsv } from "../src/sources/ofr.mjs";
import { fetchTreasuryYear, parseTreasuryCsv, treasuryCsvUrl } from "../src/sources/treasury.mjs";
import { fixture } from "./helpers.mjs";

// The fixtures are untouched excerpts of the real files, downloaded on 2026-12-10.

function valueOf(observations, seriesKey, date) {
  return observations.find((item) => item.series_key === seriesKey && item.obs_date === date)?.value;
}

function datesOf(observations) {
  return [...new Set(observations.map((item) => item.obs_date))].sort();
}

test("OFR: reads the index, its five components and its three regions by column name", () => {
  const observations = parseOfrFsiCsv(fixture("ofr_fsi.csv"));

  assert.equal(observations.length, 8 * 9);
  assert.equal(valueOf(observations, "ofr_fsi", "2026-12-07"), -1.458);
  assert.equal(valueOf(observations, "ofr_fsi_volatility", "2026-12-07"), 0.158);
  assert.equal(valueOf(observations, "ofr_fsi_emerging", "2026-11-26"), -0.431);
  assert.ok(observations.every((item) => item.source === "ofr"));
});

test("OFR: maxRows parses only the newest rows, with or without a final line break", () => {
  const text = fixture("ofr_fsi.csv");

  assert.deepEqual(datesOf(parseOfrFsiCsv(text, { maxRows: 2 })), ["2026-12-04", "2026-12-07"]);
  assert.deepEqual(datesOf(parseOfrFsiCsv(text.trimEnd(), { maxRows: 2 })), ["2026-12-04", "2026-12-07"]);
  assert.deepEqual(datesOf(parseOfrFsiCsv(text, { maxRows: 1 })), ["2026-12-07"]);
  assert.equal(parseOfrFsiCsv(text, { maxRows: 500 }).length, 8 * 9);
});

test("OFR: a file with another layout is rejected instead of misread", () => {
  assert.throws(() => parseOfrFsiCsv("<html>maintenance</html>"), /ofr_csv/);
  assert.throws(() => parseOfrFsiCsv("Date,Something else\n2026-12-07,1\n"), /ofr_csv_missing_index_column/);
});

test("Treasury: reads the 2-year and 10-year points and converts the US dates", () => {
  const nominal = parseTreasuryCsv(fixture("treasury_nominal.csv"), "nominal");
  const real = parseTreasuryCsv(fixture("treasury_real.csv"), "real");

  assert.equal(nominal.length, 8 * 2);
  assert.equal(valueOf(nominal, "ust_10y", "2026-12-09"), 4.92);
  assert.equal(valueOf(nominal, "ust_2y", "2026-12-09"), 4.78);
  assert.equal(valueOf(real, "ust_real_10y", "2026-12-09"), 2.81);
  assert.deepEqual([...new Set(real.map((item) => item.series_key))], ["ust_real_10y"]);
});

test("Treasury: maxRows keeps the newest days whatever the order of the file", () => {
  const text = fixture("treasury_nominal.csv");
  const [header, ...rows] = text.trimEnd().split("\n");
  const oldestFirst = [header, ...rows.reverse()].join("\n");

  assert.deepEqual(datesOf(parseTreasuryCsv(text, "nominal", { maxRows: 2 })), ["2026-12-08", "2026-12-09"]);
  assert.deepEqual(datesOf(parseTreasuryCsv(oldestFirst, "nominal", { maxRows: 2 })), ["2026-12-08", "2026-12-09"]);
});

test("Treasury: skips cells without a value and rejects another layout", () => {
  const text = 'Date,"2 Yr","10 Yr"\n12/09/2026,N/A,4.92\n12/08/2026,,\n';
  const observations = parseTreasuryCsv(text, "nominal");

  assert.deepEqual(observations.map((item) => [item.series_key, item.obs_date, item.value]), [
    ["ust_10y", "2026-12-09", 4.92],
  ]);
  assert.throws(() => parseTreasuryCsv("<html></html>", "nominal"), /treasury_csv_unexpected_header/);
  assert.throws(() => parseTreasuryCsv('Date,"1 Mo"\n12/09/2026,4.3\n', "nominal"), /treasury_csv_missing_columns/);
});

test("Treasury: a year with no rates yet (404) is an empty year, other errors are not", async () => {
  const notFound = async () => new Response("<html>not found</html>", { status: 404 });
  const broken = async () => new Response("oops", { status: 503 });

  assert.deepEqual(await fetchTreasuryYear("nominal", 2027, { fetchImpl: notFound }), []);
  await assert.rejects(
    fetchTreasuryYear("nominal", 2027, { fetchImpl: broken }),
    (caught) => caught instanceof SourceError && caught.code === "http_error",
  );
  assert.match(treasuryCsvUrl("real", 2026), /\/2026\/all\?type=daily_treasury_real_yield_curve/);
});

test("CFTC: net fund position as a share of open interest", () => {
  const tff = parseCftcRows(JSON.parse(fixture("cftc_tff.json")), "tff");
  const disaggregated = parseCftcRows(JSON.parse(fixture("cftc_disaggregated.json")), "disaggregated");

  // (1151873 - 220517) + (181845 - 430205) = 682996 of 2093279 contracts.
  assert.deepEqual(tff, [
    { series_key: "cot_us_equities_net_pct", obs_date: "2026-12-01", value: 32.628, source: "cftc" },
  ]);
  // 143915 - 131953 = 11962 of 1850112 contracts.
  assert.equal(valueOf(disaggregated, "cot_oil_net_pct", "2026-12-01"), 0.647);
  assert.equal(disaggregated.filter((item) => item.series_key === "cot_gold_net_pct").length, 2);
});

test("CFTC: rows that cannot give a clean figure are left out", () => {
  const base = JSON.parse(fixture("cftc_tff.json"))[0];
  const rows = [
    { ...base, open_interest_all: "0" },
    { ...base, lev_money_positions_short: undefined },
    { ...base, cftc_contract_market_code: "999999" },
    { ...base, report_date_as_yyyy_mm_dd: "not a date" },
  ];

  assert.deepEqual(parseCftcRows(rows, "tff"), []);
  assert.throws(() => parseCftcRows({ error: true }, "tff"), /cftc_unexpected_payload/);
});

test("CFTC: the query asks only for the wanted markets, fields and dates", () => {
  const url = new URL(cftcUrl("tff", { marketCodes: ["13874A", "209742"], sinceDate: "2026-10-11", limit: 5000 }));

  assert.equal(url.host, "publicreporting.cftc.gov");
  assert.match(url.pathname, /gpe5-46if\.json$/);
  assert.match(url.searchParams.get("$where"), /in \('13874A','209742'\) AND report_date_as_yyyy_mm_dd >= '2026-10-11T/);
  assert.equal(url.searchParams.get("$limit"), "5000");
  assert.ok(url.searchParams.get("$select").includes("open_interest_all"));
});

test("HTTP: failures come back as a short code, never as a raw error", async () => {
  const offline = async () => {
    throw new TypeError("network down");
  };
  const html = async () => new Response("<html>", { status: 200 });

  await assert.rejects(fetchText("https://example.test", { fetchImpl: offline }), { code: "fetch_failed" });
  await assert.rejects(fetchJson("https://example.test", { fetchImpl: html }), { code: "invalid_json" });
});
