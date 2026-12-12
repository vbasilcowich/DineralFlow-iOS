import { FLOW_BUCKETS, flowSeriesKey } from "../catalog.mjs";
import { fetchJson, isIsoDate, parseNumber } from "./http.mjs";

// Commitments of Traders, futures only, from the CFTC public reporting
// environment (Socrata).
const DATASETS = {
  // Traders in Financial Futures: the buy side is asset managers plus
  // leveraged funds.
  tff: {
    id: "gpe5-46if",
    longShort: [
      ["asset_mgr_positions_long", "asset_mgr_positions_short"],
      ["lev_money_positions_long", "lev_money_positions_short"],
    ],
  },
  // Disaggregated report for commodities: managed money is the fund category.
  disaggregated: {
    id: "72hh-3qpy",
    longShort: [["m_money_positions_long_all", "m_money_positions_short_all"]],
  },
};

export function cftcUrl(dataset, { marketCodes, sinceDate, limit }) {
  const config = DATASETS[dataset];
  const fields = [
    "cftc_contract_market_code",
    "report_date_as_yyyy_mm_dd",
    "open_interest_all",
    ...config.longShort.flat(),
  ];
  const codes = marketCodes.map((code) => `'${code}'`).join(",");
  const params = new URLSearchParams({
    $select: fields.join(","),
    $where: `cftc_contract_market_code in (${codes}) AND report_date_as_yyyy_mm_dd >= '${sinceDate}T00:00:00.000'`,
    $order: "report_date_as_yyyy_mm_dd ASC",
    $limit: String(limit),
  });

  return `https://publicreporting.cftc.gov/resource/${config.id}.json?${params.toString()}`;
}

// Net fund position as a percentage of open interest, one value per weekly
// report. Scaling by open interest keeps contracts of different sizes
// comparable and removes the effect of a market simply growing.
export function parseCftcRows(rows, dataset) {
  const config = DATASETS[dataset];
  if (!config) {
    throw new Error("cftc_unknown_dataset");
  }
  if (!Array.isArray(rows)) {
    throw new Error("cftc_unexpected_payload");
  }

  const bucketByCode = new Map(
    FLOW_BUCKETS.filter((bucket) => bucket.dataset === dataset).map((bucket) => [bucket.marketCode, bucket]),
  );

  const observations = [];
  for (const row of rows) {
    const bucket = bucketByCode.get(String(row.cftc_contract_market_code ?? "").trim());
    const date = String(row.report_date_as_yyyy_mm_dd ?? "").slice(0, 10);
    const openInterest = parseNumber(row.open_interest_all);
    if (!bucket || !isIsoDate(date) || !openInterest || openInterest <= 0) {
      continue;
    }

    let net = 0;
    let complete = true;
    for (const [longField, shortField] of config.longShort) {
      const long = parseNumber(row[longField]);
      const short = parseNumber(row[shortField]);
      if (long === null || short === null) {
        complete = false;
        break;
      }
      net += long - short;
    }
    if (!complete) {
      continue;
    }

    observations.push({
      series_key: flowSeriesKey(bucket.key),
      obs_date: date,
      value: Number(((100 * net) / openInterest).toFixed(3)),
      source: "cftc",
    });
  }

  return observations;
}

export async function fetchCftc({ fetchImpl = fetch, sinceDate, limit = 5000 }) {
  const batches = await Promise.all(
    Object.keys(DATASETS).map(async (dataset) => {
      const marketCodes = FLOW_BUCKETS.filter((bucket) => bucket.dataset === dataset).map(
        (bucket) => bucket.marketCode,
      );
      const rows = await fetchJson(cftcUrl(dataset, { marketCodes, sinceDate, limit }), { fetchImpl });
      return parseCftcRows(rows, dataset);
    }),
  );
  return batches.flat();
}
