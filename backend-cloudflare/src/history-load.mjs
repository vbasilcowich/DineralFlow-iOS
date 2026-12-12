import { fetchCftc } from "./sources/cftc.mjs";
import { fetchOfrFsi } from "./sources/ofr.mjs";
import { fetchTreasury } from "./sources/treasury.mjs";
import { addDays } from "./stats.mjs";

// Groups flat observations into { seriesKey: [{ date, value }] }, oldest first.
export function groupObservations(observations) {
  const series = {};
  for (const observation of observations) {
    (series[observation.series_key] ??= []).push({ date: observation.obs_date, value: observation.value });
  }
  for (const points of Object.values(series)) {
    points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }
  return series;
}

// Downloads `years` of history from every source. Used once to seed the
// database; scheduled runs only fetch the newest rows.
export async function fetchFullHistory({ fetchImpl = fetch, today, years = 6 }) {
  const sinceDate = addDays(today, -Math.round(years * 365.25));
  const currentYear = Number(today.slice(0, 4));
  const firstYear = Number(sinceDate.slice(0, 4));
  const treasuryYears = [];
  for (let year = firstYear; year <= currentYear; year += 1) {
    treasuryYears.push(year);
  }

  const [ofr, treasury, cftc] = await Promise.all([
    fetchOfrFsi({ fetchImpl }),
    fetchTreasury({ fetchImpl, years: treasuryYears }),
    fetchCftc({ fetchImpl, sinceDate, limit: 20000 }),
  ]);

  return [...ofr, ...treasury, ...cftc].filter((observation) => observation.obs_date >= sinceDate);
}
