import { renderBrief } from "./brief.mjs";
import { DEEP_SERIES, READ_WINDOW_DAYS, SHALLOW_SERIES, STRESS_SERIES, SUPPORTED_LANGUAGES } from "./catalog.mjs";
import { buildReading } from "./engine.mjs";
import { summarizeReading } from "./present.mjs";
import { fetchCftc } from "./sources/cftc.mjs";
import { fetchOfrFsi } from "./sources/ofr.mjs";
import { fetchTreasury } from "./sources/treasury.mjs";
import { addDays } from "./stats.mjs";

// The scheduled job: read the newest public data, and publish one edition per
// day when a source has something new.

const JOB_NAME = "edition";
// A scheduled run only parses the newest rows of each file.
const TAIL_ROWS = 30;
const CFTC_TAIL_DAYS = 60;
// The run that starts at or after this UTC hour is the last one of the day.
const LAST_RUN_HOUR = 18;

// Reads the newest rows of every source. A source that fails is reported and
// the others still count.
export async function fetchLatest({ fetchImpl = fetch, today }) {
  const year = Number(today.slice(0, 4));
  // Early in the year the current Treasury file is still short.
  const years = today.slice(5) < "02-15" ? [year - 1, year] : [year];
  const loaders = {
    ofr: () => fetchOfrFsi({ fetchImpl, maxRows: TAIL_ROWS }),
    treasury: () => fetchTreasury({ fetchImpl, years, maxRows: TAIL_ROWS }),
    cftc: () => fetchCftc({ fetchImpl, sinceDate: addDays(today, -CFTC_TAIL_DAYS) }),
  };

  const sources = Object.keys(loaders);
  const results = await Promise.allSettled(sources.map((source) => loaders[source]()));
  const observations = [];
  const failures = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      observations.push(...result.value);
    } else {
      failures.push({ source: sources[index], detail: String(result.reason?.message ?? result.reason) });
    }
  });

  return { observations, failures };
}

// Newest date of each source's headline series among what was just fetched.
// Mirrors `latestInputs` in the engine without building the series.
function newestBySource(observations) {
  const newest = { ofr: null, treasury: null, cftc: null };
  for (const observation of observations) {
    const key = observation.series_key;
    const source = key === STRESS_SERIES ? "ofr" : key === "ust_10y" ? "treasury" : key.startsWith("cot_") ? "cftc" : null;
    if (source && (newest[source] === null || observation.obs_date > newest[source])) {
      newest[source] = observation.obs_date;
    }
  }
  return newest;
}

// Adds fetched observations to the stored series in place and returns the ones
// that are new or whose value changed, which are the only rows worth writing.
export function mergeObservations(series, observations) {
  const changed = [];
  for (const observation of observations) {
    const points = (series[observation.series_key] ??= []);
    let index = points.length - 1;
    while (index >= 0 && points[index].date > observation.obs_date) {
      index -= 1;
    }

    const point = { date: observation.obs_date, value: observation.value };
    if (index >= 0 && points[index].date === observation.obs_date) {
      if (points[index].value !== observation.value) {
        points[index] = point;
        changed.push(observation);
      }
    } else {
      points.splice(index + 1, 0, point);
      changed.push(observation);
    }
  }
  return changed;
}

export function renderText(reading) {
  return Object.fromEntries(SUPPORTED_LANGUAGES.map((lang) => [lang, renderBrief(reading, lang)]));
}

// The row stored for one edition.
export function buildRecord(reading, text, textOrigin) {
  return {
    edition_date: reading.edition_date,
    as_of: reading.as_of,
    origin: reading.origin,
    regime_key: reading.regime.key,
    input_signature: reading.input_signature,
    summary: summarizeReading(reading, text),
    payload: { reading, text, text_origin: textOrigin },
    created_at: reading.generated_at,
  };
}

async function decide({ store, now, fetchImpl }) {
  const generatedAt = now.toISOString();
  const editionDate = generatedAt.slice(0, 10);

  const latest = await store.latestReading();
  if (latest && latest.reading.edition_date >= editionDate) {
    return { status: "already_published", edition_date: latest.reading.edition_date, record: false };
  }

  const { observations, failures } = await fetchLatest({ fetchImpl, today: editionDate });
  const failureNote = failures.map((failure) => `${failure.source}:${failure.detail}`).join(", ") || null;

  const fetched = newestBySource(observations);
  const known = latest?.reading.inputs ?? {};
  const hasNews = Object.keys(fetched).some((source) => fetched[source] && fetched[source] > (known[source] ?? ""));
  if (!hasNews) {
    return { status: "no_new_data", detail: failureNote };
  }

  // While a source is failing, wait for a later run to bring the whole picture.
  // The last run of the day publishes with what there is.
  if (failures.length && now.getUTCHours() < LAST_RUN_HOUR) {
    return { status: "waiting_for_source", detail: failureNote };
  }

  const shallowSince = addDays(editionDate, -READ_WINDOW_DAYS.shallow);
  const series = await store.readSeries([
    { keys: DEEP_SERIES, since: addDays(editionDate, -READ_WINDOW_DAYS.deep) },
    { keys: SHALLOW_SERIES, since: shallowSince },
  ]);
  // Anything older than the loaded window cannot be compared with the archive.
  const recent = observations.filter((observation) => observation.obs_date >= shallowSince);
  const changed = mergeObservations(series, recent);
  await store.upsertObservations(changed);

  const reading = buildReading({
    series,
    editionDate,
    generatedAt,
    origin: "published",
    previousRegime: latest?.reading.regime ?? null,
  });
  if (!reading) {
    return { status: "no_reading", detail: "not_enough_history", observations: changed.length };
  }
  if (reading.input_signature === latest?.reading.input_signature) {
    return { status: "no_new_data", detail: failureNote, observations: changed.length };
  }

  for (const failure of failures) {
    reading.issues.push({ source: failure.source, code: "unreachable" });
  }

  const stored = await store.insertReading(buildRecord(reading, renderText(reading), "template"));
  return {
    status: stored ? "published" : "already_published",
    edition_date: editionDate,
    regime: reading.regime.key,
    regime_changed: reading.regime.changed,
    coverage: reading.coverage.available,
    observations: changed.length,
    detail: failureNote,
  };
}

export async function runEdition({ store, now = new Date(), fetchImpl = fetch }) {
  let outcome;
  try {
    outcome = await decide({ store, now, fetchImpl });
  } catch (caught) {
    await store.insertJobRun({
      job_name: JOB_NAME,
      status: "error",
      message: String(caught?.message ?? caught).slice(0, 500),
      created_at: now.toISOString(),
    });
    throw caught;
  }

  // A run that found today's edition already in place did nothing worth a row.
  if (outcome.record !== false) {
    const { status, ...rest } = outcome;
    await store.insertJobRun({
      job_name: JOB_NAME,
      status,
      message: JSON.stringify(rest),
      created_at: now.toISOString(),
    });
  }

  return outcome;
}
