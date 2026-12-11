import { readFileSync } from "node:fs";

import {
  FLOW_BUCKETS,
  OFR_COLUMNS,
  STRESS_COMPONENTS,
  STRESS_REGIONS,
  STRESS_SERIES,
  flowSeriesKey,
} from "../src/catalog.mjs";
import { addDays } from "../src/stats.mjs";

// Shared test material: small excerpts of the real source files, and a
// deterministic generator of long series so a test can stage any market.

export function fixture(name) {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

function isWeekday(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6;
}

function businessDaysEnding(lastDate, count) {
  const dates = [];
  for (let date = lastDate; dates.length < count; date = addDays(date, -1)) {
    if (isWeekday(date)) {
      dates.unshift(date);
    }
  }
  return dates;
}

function weeksEnding(lastDate, count) {
  const dates = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    dates.push(addDays(lastDate, -7 * index));
  }
  return dates;
}

// A slow wave so every value has a history to be compared with, plus a ramp
// over the last `rampSteps` points that ends `shift` away from the wave.
function wave(count, { base, amplitude, period, phase = 0, shift = 0, rampSteps = 1, digits = 3 }) {
  return Array.from({ length: count }, (_, index) => {
    const ramp = Math.max(0, index - (count - 1 - rampSteps)) / rampSteps;
    const value = base + amplitude * Math.sin((2 * Math.PI * (index + phase)) / period) + shift * ramp;
    return Number(value.toFixed(digits));
  });
}

function toPoints(dates, values) {
  return dates.map((date, index) => ({ date, value: values[index] }));
}

// Builds every series the engine reads.
//   stressShift: where the stress index ends, relative to its usual wave.
//   flowShift:   { bucketKey: points of open interest added over four weeks }.
export function buildSeries({
  lastDaily = "2026-12-09",
  lastStress = "2026-12-07",
  lastWeekly = "2026-12-01",
  stressShift = 0,
  flowShift = {},
  days = 900,
  weeks = 190,
} = {}) {
  const series = {};

  const stressDates = businessDaysEnding(lastStress, days);
  series[STRESS_SERIES] = toPoints(
    stressDates,
    wave(days, { base: -1, amplitude: 0.6, period: 180, shift: stressShift, rampSteps: 21 }),
  );
  STRESS_COMPONENTS.forEach((component, index) => {
    series[component.key] = toPoints(
      stressDates,
      wave(days, {
        base: -0.2,
        amplitude: 0.1,
        period: 120,
        phase: index * 17,
        // The whole move of the index lands on its first component.
        shift: index === 0 ? stressShift : 0,
        rampSteps: 21,
      }),
    );
  });
  STRESS_REGIONS.forEach((region, index) => {
    series[region.key] = toPoints(stressDates, wave(days, { base: -0.3, amplitude: 0.1, period: 150, phase: index * 31 }));
  });

  const rateDates = businessDaysEnding(lastDaily, days);
  series.ust_10y = toPoints(rateDates, wave(days, { base: 4.4, amplitude: 0.4, period: 260, digits: 2 }));
  series.ust_2y = toPoints(rateDates, wave(days, { base: 4.1, amplitude: 0.5, period: 300, phase: 40, digits: 2 }));
  series.ust_real_10y = toPoints(rateDates, wave(days, { base: 2.1, amplitude: 0.3, period: 240, phase: 80, digits: 2 }));

  const weekDates = weeksEnding(lastWeekly, weeks);
  FLOW_BUCKETS.forEach((bucket, index) => {
    series[flowSeriesKey(bucket.key)] = toPoints(
      weekDates,
      wave(weeks, {
        base: 10,
        amplitude: 6,
        period: 60,
        phase: index * 9,
        shift: flowShift[bucket.key] ?? 0,
        rampSteps: 4,
        digits: 1,
      }),
    );
  });

  return series;
}

// Funds leaving risk assets for defensive ones while stress jumps.
export const RISK_OFF_MARKET = {
  stressShift: 3,
  flowShift: { us_equities: -12, us_tech: -12, emerging_markets: -12, treasuries: 12, us_dollar: 12, gold: 12 },
};

// The opposite: stress easing and funds moving into risk assets.
export const RISK_ON_MARKET = {
  stressShift: -1.5,
  flowShift: { us_equities: 12, us_tech: 12, emerging_markets: 12, treasuries: -12, us_dollar: -12, gold: -12 },
};

export function toObservations(series) {
  return Object.entries(series).flatMap(([seriesKey, points]) =>
    points.map((point) => ({ series_key: seriesKey, obs_date: point.date, value: point.value })),
  );
}

// Keeps only the points up to `date` (inclusive) in every series.
export function seriesUntil(series, date) {
  return Object.fromEntries(
    Object.entries(series).map(([key, points]) => [key, points.filter((point) => point.date <= date)]),
  );
}

function ofrCsv(series) {
  const columns = Object.entries(OFR_COLUMNS);
  const lines = [["Date", ...columns.map(([name]) => name)].join(",")];
  series[STRESS_SERIES].forEach((point, index) => {
    lines.push([point.date, ...columns.map(([, key]) => series[key][index].value)].join(","));
  });
  return `${lines.join("\n")}\n`;
}

function usDate(date) {
  const [year, month, day] = date.split("-");
  return `${month}/${day}/${year}`;
}

function treasuryCsv(series, year, header, columns) {
  const rows = series[Object.values(columns)[0]]
    .map((point, index) => ({ point, index }))
    .filter(({ point }) => point.date.startsWith(String(year)))
    .reverse() // the real file lists the newest day first
    .map(({ point, index }) =>
      [usDate(point.date), ...header.slice(1).map((name) => (columns[name] ? series[columns[name]][index].value : "N/A"))]
        .join(","));
  return rows.length ? `${[header.map((name, index) => (index ? `"${name}"` : name)).join(","), ...rows].join("\n")}\n` : null;
}

function cftcRows(series, dataset) {
  const rows = [];
  for (const bucket of FLOW_BUCKETS.filter((item) => item.dataset === dataset)) {
    for (const point of series[flowSeriesKey(bucket.key)]) {
      // Longs and shorts chosen so the net is exactly `value` percent of open interest.
      const long = String(50_000 + Math.round(point.value * 500));
      const short = String(50_000 - Math.round(point.value * 500));
      const sides = dataset === "tff"
        ? {
            asset_mgr_positions_long: long,
            asset_mgr_positions_short: short,
            lev_money_positions_long: "1000",
            lev_money_positions_short: "1000",
          }
        : { m_money_positions_long_all: long, m_money_positions_short_all: short };
      rows.push({
        cftc_contract_market_code: bucket.marketCode,
        report_date_as_yyyy_mm_dd: `${point.date}T00:00:00.000`,
        open_interest_all: "100000",
        ...sides,
      });
    }
  }
  return rows;
}

// A stand-in for the three public sources, serving `series` in the same file
// formats as the real endpoints. `failing` lists sources that answer 500.
export function fakeSources(series, { failing = [] } = {}) {
  const calls = [];

  const fetchImpl = async (url) => {
    const address = String(url);
    calls.push(address);
    const text = (body, status = 200) => new Response(body, { status });

    if (address.includes("financialresearch.gov")) {
      return failing.includes("ofr") ? text("down", 500) : text(ofrCsv(series));
    }

    if (address.includes("home.treasury.gov")) {
      if (failing.includes("treasury")) {
        return text("down", 500);
      }
      const year = Number(/daily-treasury-rates\.csv\/(\d{4})\//.exec(address)[1]);
      const body = address.includes("daily_treasury_real_yield_curve")
        ? treasuryCsv(series, year, ["Date", "5 YR", "10 YR"], { "10 YR": "ust_real_10y" })
        : treasuryCsv(series, year, ["Date", "1 Mo", "2 Yr", "10 Yr"], { "2 Yr": "ust_2y", "10 Yr": "ust_10y" });
      return body ? text(body) : text("<html>not found</html>", 404);
    }

    if (address.includes("publicreporting.cftc.gov")) {
      if (failing.includes("cftc")) {
        return text("down", 500);
      }
      const dataset = address.includes("gpe5-46if") ? "tff" : "disaggregated";
      const since = /report_date_as_yyyy_mm_dd >= '(\d{4}-\d{2}-\d{2})/.exec(decodeURIComponent(address).replaceAll("+", " "))[1];
      const rows = cftcRows(series, dataset).filter((row) => row.report_date_as_yyyy_mm_dd.slice(0, 10) >= since);
      return text(JSON.stringify(rows));
    }

    throw new Error(`unexpected request: ${address}`);
  };

  return { fetchImpl, calls };
}
