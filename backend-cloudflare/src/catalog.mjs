// Catalogue of the public primary sources and series behind every reading.
// Nothing here is licensed market data: each series comes straight from the
// agency that publishes it.

export const SOURCES = {
  ofr: {
    key: "ofr",
    name: { en: "OFR Financial Stress Index", es: "Índice de estrés financiero de la OFR" },
    publisher: {
      en: "Office of Financial Research, U.S. Treasury",
      es: "Office of Financial Research, Tesoro de EE. UU.",
    },
    url: "https://www.financialresearch.gov/financial-stress-index/",
    cadence: "daily",
    // Published with a two-business-day lag, so a Thursday value can still be
    // the latest one the following Tuesday.
    maxAgeDays: 7,
  },
  treasury: {
    key: "treasury",
    name: { en: "US Treasury yield curve", es: "Curva de tipos del Tesoro de EE. UU." },
    publisher: {
      en: "U.S. Department of the Treasury",
      es: "Departamento del Tesoro de EE. UU.",
    },
    url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates",
    cadence: "daily",
    maxAgeDays: 6,
  },
  cftc: {
    key: "cftc",
    name: { en: "CFTC Commitments of Traders", es: "Posiciones de operadores de la CFTC" },
    publisher: {
      en: "Commodity Futures Trading Commission",
      es: "Commodity Futures Trading Commission",
    },
    url: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
    cadence: "weekly",
    // Tuesday positions are published on Friday, so the newest report is up to
    // ten days old right before the next release.
    maxAgeDays: 14,
  },
};

export const STRESS_SERIES = "ofr_fsi";

export const STRESS_COMPONENTS = [
  { key: "ofr_fsi_credit", column: "Credit", label: { en: "credit", es: "crédito" } },
  {
    key: "ofr_fsi_equity_valuation",
    column: "Equity valuation",
    label: { en: "equity valuation", es: "valoración de la bolsa" },
  },
  { key: "ofr_fsi_safe_assets", column: "Safe assets", label: { en: "safe assets", es: "activos refugio" } },
  { key: "ofr_fsi_funding", column: "Funding", label: { en: "funding", es: "financiación" } },
  { key: "ofr_fsi_volatility", column: "Volatility", label: { en: "volatility", es: "volatilidad" } },
];

export const STRESS_REGIONS = [
  { key: "ofr_fsi_us", column: "United States", label: { en: "United States", es: "Estados Unidos" } },
  {
    key: "ofr_fsi_advanced",
    column: "Other advanced economies",
    label: { en: "Other advanced economies", es: "Otras economías avanzadas" },
  },
  { key: "ofr_fsi_emerging", column: "Emerging markets", label: { en: "Emerging markets", es: "Mercados emergentes" } },
];

export const OFR_COLUMNS = {
  "OFR FSI": STRESS_SERIES,
  ...Object.fromEntries(STRESS_COMPONENTS.map((item) => [item.column, item.key])),
  ...Object.fromEntries(STRESS_REGIONS.map((item) => [item.column, item.key])),
};

export const TREASURY_NOMINAL_COLUMNS = {
  "2 Yr": "ust_2y",
  "10 Yr": "ust_10y",
};

export const TREASURY_REAL_COLUMNS = {
  "10 YR": "ust_real_10y",
};

// Positioning buckets. `label` is the standalone name, `inline` the one used in
// the middle of a sentence. `role` decides how a flow counts towards risk appetite:
// money moving into `risk` assets supports it, money moving into `defensive`
// assets works against it, and `other` is reported but left out of the score.
export const FLOW_BUCKETS = [
  {
    key: "us_equities",
    role: "risk",
    dataset: "tff",
    marketCode: "13874A",
    label: { en: "US equities", es: "Bolsa de EE. UU." },
    inline: { en: "US equities", es: "la bolsa de EE. UU." },
    instrument: { en: "E-mini S&P 500 futures", es: "futuros del E-mini S&P 500" },
  },
  {
    key: "us_tech",
    role: "risk",
    dataset: "tff",
    marketCode: "209742",
    label: { en: "US tech", es: "Tecnológicas de EE. UU." },
    inline: { en: "US tech stocks", es: "las tecnológicas de EE. UU." },
    instrument: { en: "E-mini Nasdaq-100 futures", es: "futuros del E-mini Nasdaq-100" },
  },
  {
    key: "emerging_markets",
    role: "risk",
    dataset: "tff",
    marketCode: "244042",
    label: { en: "Emerging markets", es: "Mercados emergentes" },
    inline: { en: "emerging markets", es: "los mercados emergentes" },
    instrument: { en: "MSCI Emerging Markets futures", es: "futuros del MSCI Emerging Markets" },
  },
  {
    key: "treasuries",
    role: "defensive",
    dataset: "tff",
    marketCode: "043602",
    label: { en: "US Treasuries", es: "Bonos del Tesoro de EE. UU." },
    inline: { en: "US Treasuries", es: "los bonos del Tesoro de EE. UU." },
    instrument: { en: "10-year Treasury note futures", es: "futuros del bono del Tesoro a 10 años" },
  },
  {
    key: "us_dollar",
    role: "defensive",
    dataset: "tff",
    marketCode: "098662",
    label: { en: "US dollar", es: "Dólar" },
    inline: { en: "the US dollar", es: "el dólar" },
    instrument: { en: "US Dollar Index futures", es: "futuros del índice dólar" },
  },
  {
    key: "gold",
    role: "defensive",
    dataset: "disaggregated",
    marketCode: "088691",
    label: { en: "Gold", es: "Oro" },
    inline: { en: "gold", es: "el oro" },
    instrument: { en: "COMEX gold futures", es: "futuros del oro en COMEX" },
  },
  {
    key: "oil",
    role: "other",
    dataset: "disaggregated",
    marketCode: "067651",
    label: { en: "Crude oil", es: "Petróleo" },
    inline: { en: "crude oil", es: "el petróleo" },
    instrument: { en: "WTI crude oil futures", es: "futuros del crudo WTI" },
  },
  {
    key: "bitcoin",
    role: "other",
    dataset: "tff",
    marketCode: "133741",
    label: { en: "Bitcoin", es: "Bitcoin" },
    inline: { en: "bitcoin", es: "bitcoin" },
    instrument: { en: "CME bitcoin futures", es: "futuros de bitcoin en CME" },
  },
];

export function flowSeriesKey(bucketKey) {
  return `cot_${bucketKey}_net_pct`;
}

export const FLOW_SERIES = FLOW_BUCKETS.map((bucket) => flowSeriesKey(bucket.key));

export const SUPPORTED_LANGUAGES = ["en", "es"];
export const HISTORY_WINDOWS = ["7d", "30d", "90d"];
export const SCHEMA_VERSION = "reading.v2";

// How many observations each series needs when a reading is computed.
export const LOOKBACK = {
  dailyWindow: 756, // about three years of business days
  dailyMonth: 21,
  dailyWeek: 5,
  stressAverage: 5, // the stress index is read as a five-day average
  weeklyWindow: 156, // three years of weekly reports
  weeklyMonth: 4,
  minDailyHistory: 250,
  minWeeklyHistory: 52,
};

// Series whose reading compares the latest value with three years of its own
// history. Everything else only needs the last few weeks.
export const DEEP_SERIES = [STRESS_SERIES, "ust_10y", ...FLOW_SERIES];
export const SHALLOW_SERIES = [
  ...STRESS_COMPONENTS.map((item) => item.key),
  ...STRESS_REGIONS.map((item) => item.key),
  "ust_2y",
  "ust_real_10y",
];

// Calendar days of history a scheduled run loads for each group.
export const READ_WINDOW_DAYS = { deep: 1180, shallow: 75 };
