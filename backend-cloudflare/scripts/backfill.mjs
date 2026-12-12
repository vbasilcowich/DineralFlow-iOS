#!/usr/bin/env node
// Seeds a database: downloads the public history, rebuilds the most recent
// editions the way the scheduled job would have published them, and writes
// everything as one SQL file for `wrangler d1 execute`.
//
//   node scripts/backfill.mjs [--today=YYYY-MM-DD] [--out=path.sql]
//
// Running it again is safe: observations are upserted and an edition that
// already exists (rebuilt or published) is never replaced.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { fetchFullHistory, groupObservations } from "../src/history-load.mjs";
import { reconstructEditions } from "../src/reconstruct.mjs";
import { addDays } from "../src/stats.mjs";

// Downloaded: three years of comparison for the oldest rebuilt edition plus
// the year the regime label needs to settle.
const DOWNLOAD_YEARS = 6;
// Stored: what a scheduled run reads (about 3.2 years), with margin.
const ARCHIVE_YEARS = 4;
// Rebuilt editions: the longest history window of the app, with margin.
const EDITION_DAYS = 120;
const ROWS_PER_STATEMENT = 200;

function option(name, fallback) {
  const prefix = `--${name}=`;
  const found = process.argv.find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function quote(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

const today = option("today", new Date().toISOString().slice(0, 10));
const outPath = resolve(option("out", new URL("../.backfill/seed.sql", import.meta.url).pathname));
const generatedAt = new Date().toISOString();

console.log(`Downloading ${DOWNLOAD_YEARS} years of public history up to ${today}...`);
const observations = await fetchFullHistory({ today, years: DOWNLOAD_YEARS });
const series = groupObservations(observations);

const records = reconstructEditions({
  series,
  fromDate: addDays(today, -EDITION_DAYS),
  toDate: today,
  generatedAt,
});
if (!records.length) {
  console.error("No edition could be rebuilt: the sources returned too little history.");
  process.exit(1);
}

const archiveFrom = addDays(today, -Math.round(ARCHIVE_YEARS * 365.25));
const archive = observations.filter((observation) => observation.obs_date >= archiveFrom);

const statements = [];
for (let start = 0; start < archive.length; start += ROWS_PER_STATEMENT) {
  const rows = archive
    .slice(start, start + ROWS_PER_STATEMENT)
    .map((row) => `(${quote(row.series_key)}, ${quote(row.obs_date)}, ${Number(row.value)})`)
    .join(", ");
  statements.push(
    `INSERT INTO observations (series_key, obs_date, value) VALUES ${rows} ` +
      "ON CONFLICT (series_key, obs_date) DO UPDATE SET value = excluded.value;",
  );
}
for (const record of records) {
  const values = [
    record.edition_date,
    record.as_of,
    record.origin,
    record.regime_key,
    record.input_signature,
    JSON.stringify(record.summary),
    JSON.stringify(record.payload),
    record.created_at,
  ].map(quote).join(", ");
  statements.push(
    "INSERT INTO readings (edition_date, as_of, origin, regime_key, input_signature, summary, payload, created_at) " +
      `VALUES (${values}) ON CONFLICT (edition_date) DO NOTHING;`,
  );
}

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, `${statements.join("\n")}\n`);

const latest = records.at(-1);
console.log(`Observations: ${archive.length} (${Object.keys(series).length} series, from ${archiveFrom})`);
console.log(`Editions:     ${records.length} (${records[0].edition_date} to ${latest.edition_date})`);
console.log(`Latest:       ${latest.regime_key}, score ${latest.summary.score}, data up to ${latest.as_of}`);
console.log(`SQL file:     ${outPath} (${statements.length} statements)`);
