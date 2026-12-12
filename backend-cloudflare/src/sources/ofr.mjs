import { OFR_COLUMNS } from "../catalog.mjs";
import { fetchText, isIsoDate, parseNumber, splitCsvLine } from "./http.mjs";

export const OFR_FSI_URL = "https://www.financialresearch.gov/financial-stress-index/data/fsi.csv";

// The file holds every business day since 2000 (about 500 KB). A scheduled run
// only needs the newest rows, so `maxRows` keeps the parse to the tail of the
// file instead of walking all of it.
export function parseOfrFsiCsv(text, { maxRows = Infinity } = {}) {
  const firstBreak = text.indexOf("\n");
  if (firstBreak < 0) {
    throw new Error("ofr_csv_missing_header");
  }

  const header = splitCsvLine(text.slice(0, firstBreak));
  if (header[0] !== "Date") {
    throw new Error("ofr_csv_unexpected_header");
  }

  const columns = header.map((name) => OFR_COLUMNS[name] ?? null);
  if (!columns.includes(OFR_COLUMNS["OFR FSI"])) {
    throw new Error("ofr_csv_missing_index_column");
  }

  let body = text.slice(firstBreak + 1).trimEnd();
  if (Number.isFinite(maxRows)) {
    // Walk back one line break per wanted row; -1 means the file is shorter.
    let cut = body.length;
    for (let row = 0; row < maxRows && cut >= 0; row += 1) {
      cut = cut === 0 ? -1 : body.lastIndexOf("\n", cut - 1);
    }
    if (cut >= 0) {
      body = body.slice(cut + 1);
    }
  }

  const observations = [];
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    const cells = splitCsvLine(line);
    const date = cells[0];
    if (!isIsoDate(date)) {
      continue;
    }

    for (let index = 1; index < cells.length; index += 1) {
      const seriesKey = columns[index];
      const value = parseNumber(cells[index]);
      if (seriesKey && value !== null) {
        observations.push({ series_key: seriesKey, obs_date: date, value, source: "ofr" });
      }
    }
  }

  return observations;
}

export async function fetchOfrFsi({ fetchImpl = fetch, maxRows = Infinity } = {}) {
  const text = await fetchText(OFR_FSI_URL, { fetchImpl });
  return parseOfrFsiCsv(text, { maxRows });
}
