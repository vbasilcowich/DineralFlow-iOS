import { buildReading, inputSignature, latestInputs, seriesAsOf } from "./engine.mjs";
import { buildRecord, renderText } from "./pipeline.mjs";
import { addDays } from "./stats.mjs";

// Rebuilds past editions from downloaded history, the way the scheduled job
// would have published them: one per day on which some source had news, each
// seeing only what was already public that day. Used to seed a new database.
//
// The regime label has memory, so the walk starts `warmupDays` before
// `fromDate` and only the editions from `fromDate` on are returned.
export function reconstructEditions({ series, fromDate, toDate, generatedAt, warmupDays = 365 }) {
  const records = [];
  let previous = null;

  for (let date = addDays(fromDate, -warmupDays); date <= toDate; date = addDays(date, 1)) {
    const visible = seriesAsOf(series, date);
    if (previous && inputSignature(latestInputs(visible)) === previous.input_signature) {
      continue;
    }

    const reading = buildReading({
      series: visible,
      editionDate: date,
      generatedAt,
      origin: "reconstructed",
      previousRegime: previous?.regime ?? null,
    });
    if (!reading) {
      continue;
    }

    previous = reading;
    if (date >= fromDate) {
      records.push(buildRecord(reading, renderText(reading), "template"));
    }
  }

  return records;
}
