import { TREASURY_NOMINAL_COLUMNS, TREASURY_REAL_COLUMNS } from "../catalog.mjs";
import { SourceError, fetchText, parseNumber, splitCsvLine } from "./http.mjs";

const CURVES = {
  nominal: { type: "daily_treasury_yield_curve", columns: TREASURY_NOMINAL_COLUMNS },
  real: { type: "daily_treasury_real_yield_curve", columns: TREASURY_REAL_COLUMNS },
};

export function treasuryCsvUrl(curve, year) {
  const { type } = CURVES[curve];
  return (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/" +
    `daily-treasury-rates.csv/${year}/all?type=${type}&field_tdr_date_value=${year}&page&_format=csv`
  );
}

function toIsoDate(usDate) {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(usDate);
  if (!match) {
    return null;
  }

  const [, month, day, year] = match;
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

// `maxRows` keeps the parse to the newest rows. The file lists the newest day
// first today; the order is checked instead of assumed.
export function parseTreasuryCsv(text, curve, { maxRows = Infinity } = {}) {
  const config = CURVES[curve];
  if (!config) {
    throw new Error("treasury_unknown_curve");
  }

  const lines = text.split("\n");
  const header = splitCsvLine(lines[0] ?? "");
  if (header[0] !== "Date") {
    throw new Error("treasury_csv_unexpected_header");
  }

  const columns = header.map((name) => config.columns[name] ?? null);
  if (!columns.some(Boolean)) {
    throw new Error("treasury_csv_missing_columns");
  }

  let rows = lines.slice(1).filter((line) => line.trim());
  if (rows.length > maxRows) {
    const firstDate = toIsoDate(splitCsvLine(rows[0])[0]) ?? "";
    const lastDate = toIsoDate(splitCsvLine(rows[rows.length - 1])[0]) ?? "";
    rows = firstDate >= lastDate ? rows.slice(0, maxRows) : rows.slice(-maxRows);
  }

  const observations = [];
  for (const rawLine of rows) {
    const cells = splitCsvLine(rawLine.trim());
    const date = toIsoDate(cells[0]);
    if (!date) {
      continue;
    }

    for (let index = 1; index < cells.length; index += 1) {
      const seriesKey = columns[index];
      const value = parseNumber(cells[index]);
      if (seriesKey && value !== null) {
        observations.push({ series_key: seriesKey, obs_date: date, value, source: "treasury" });
      }
    }
  }

  return observations;
}

// A year that has no published rates yet answers 404 (the first days of
// January). That is an empty year, not a failure.
export async function fetchTreasuryYear(curve, year, { fetchImpl = fetch, maxRows = Infinity } = {}) {
  try {
    const text = await fetchText(treasuryCsvUrl(curve, year), { fetchImpl });
    return parseTreasuryCsv(text, curve, { maxRows });
  } catch (caught) {
    if (caught instanceof SourceError && caught.code === "not_found") {
      return [];
    }
    throw caught;
  }
}

export async function fetchTreasury({ fetchImpl = fetch, years, maxRows = Infinity }) {
  const batches = await Promise.all(
    years.flatMap((year) => [
      fetchTreasuryYear("nominal", year, { fetchImpl, maxRows }),
      fetchTreasuryYear("real", year, { fetchImpl, maxRows }),
    ]),
  );
  return batches.flat();
}
