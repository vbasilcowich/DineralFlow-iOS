import { getApiBaseUrl } from '@/lib/api-config';
import type { AppLanguage } from '@/lib/language';

// Client for the Worker's read-only API (contract `reading.v2`).
//
// The server sends every figure as a number and every data label and sentence
// already written in the requested language, so nothing here translates text.

const REQUEST_TIMEOUT_MS = 8000;
const SCHEMA_VERSION = 'reading.v2';

export type RegimeKey = 'risk_on' | 'mixed' | 'risk_off';
export type ReadingOrigin = 'published' | 'reconstructed';
export type HistoryWindow = '7d' | '30d' | '90d';
// 'ok' and 'stale' blocks carry figures; the other two carry none.
export type BlockStatus = 'ok' | 'stale' | 'missing' | 'insufficient_history';
export type SignalSign = -1 | 0 | 1;

export type ReadingRegime = {
  key: RegimeKey;
  label: string;
  // The regime in everyday words.
  meaning?: string;
  // -100 (risk aversion) to +100 (risk appetite).
  score: number;
  stress_signal: number | null;
  flow_signal: number | null;
  previous_key: RegimeKey | null;
  previous_label: string | null;
  changed: boolean;
  // First edition of the current run of this regime, and how long it has run.
  since: string;
  editions: number;
};

export type ReadingSignal = {
  key: string;
  group: 'stress' | 'flows';
  value: number;
  sign: SignalSign;
  label: string;
  sign_label: string;
};

// What moved since the edition before this one. The first edition has none.
export type ReadingChange = {
  // Date of the edition this one is compared with.
  since: string;
  // Score of this edition minus the score of that one.
  score: number;
  previous_score: number;
  // Keys of the sources that brought newer data.
  new_data: string[];
  // Signals that now point a different way.
  signals: { key: string; from: SignalSign; to: SignalSign; label: string; sign_label: string }[];
  summary: string;
  notes: string[];
};

export type ReadingBrief = {
  headline: string;
  summary: string;
  bullets: string[];
  caveats: string[];
  origin: string;
};

export type StressPart = {
  key: string;
  label: string;
  value: number;
  change_1m?: number | null;
};

export type ReadingStress =
  | { status: 'missing' | 'insufficient_history' }
  | {
      status: 'ok' | 'stale';
      as_of: string;
      age_days: number;
      value: number;
      average: number;
      average_days: number;
      above_average: boolean;
      level_percentile: number;
      change_1w: number | null;
      change_1m: number | null;
      change_percentile: number | null;
      level_signal: number;
      trend_signal: number | null;
      top_mover: StressPart | null;
      components: StressPart[];
      regions: StressPart[];
    };

export type ReadingRates =
  | { status: 'missing' | 'insufficient_history' }
  | {
      status: 'ok' | 'stale';
      as_of: string;
      age_days: number;
      ust_10y: {
        value: number;
        change_1w_bp: number | null;
        change_1m_bp: number | null;
        level_percentile: number;
      };
      ust_2y: { value: number } | null;
      slope_2s10s: { value_bp: number; change_1m_bp: number | null; inverted: boolean } | null;
      real_10y: { value: number } | null;
      breakeven_10y: { value: number; change_1m_bp: number | null } | null;
    };

type FlowLabels = {
  key: string;
  role: 'risk' | 'defensive' | 'other';
  label: string;
  instrument: string;
  role_label: string;
};

export type ReadingFlow =
  | (FlowLabels & { status: 'missing' | 'insufficient_history' })
  | (FlowLabels & {
      status: 'ok' | 'stale';
      as_of: string;
      age_days: number;
      // Net fund position as a percentage of open interest.
      value: number;
      level_percentile: number;
      stretched: 'high' | 'low' | null;
      stretched_label: string | null;
      change_1w: number | null;
      change_4w: number | null;
      change_percentile: number | null;
      score: number;
      direction: 'inflow' | 'outflow' | 'flat';
      direction_label: string;
      note: string | null;
    });

export type ReadingSource = {
  key: string;
  name: string;
  publisher: string;
  url: string;
  cadence: string;
  cadence_label: string;
  as_of: string | null;
  // Date of the edition expected to bring newer data from this source.
  next_expected?: string | null;
  status: BlockStatus;
};

export type ReadingIssue = {
  source: string;
  code: string;
  message: string;
};

export type Reading = {
  schema_version: string;
  lang: AppLanguage;
  edition_date: string;
  as_of: string;
  generated_at: string;
  origin: ReadingOrigin;
  source_mode: 'live' | 'partial';
  coverage: { available: number; expected: number; ratio: number };
  // Date on which the next edition is expected.
  next_edition?: string | null;
  regime: ReadingRegime;
  agreement: { supportive: number; defensive: number; neutral: number; total: number; aligned: number };
  signals: ReadingSignal[];
  change?: ReadingChange | null;
  brief: ReadingBrief;
  stress: ReadingStress;
  rates: ReadingRates;
  flows: ReadingFlow[];
  leading_inflow: string | null;
  leading_outflow: string | null;
  sources: ReadingSource[];
  issues: ReadingIssue[];
  disclaimer: string;
};

export type HistoryPoint = {
  edition_date: string;
  as_of: string;
  origin: ReadingOrigin;
  regime_key: RegimeKey;
  regime_label: string;
  score: number;
  changed: boolean;
  stress_average: number | null;
  ust_10y: number | null;
  aligned: number;
  total: number;
  leading_inflow: { key: string; label: string } | null;
  leading_outflow: { key: string; label: string } | null;
  coverage_ratio: number;
  headline: string;
};

export type ReadingHistory = {
  schema_version: string;
  lang: AppLanguage;
  window: HistoryWindow;
  from: string;
  to: string;
  points: HistoryPoint[];
  stats: {
    editions: number;
    reconstructed: number;
    regime_changes: number;
    editions_by_regime: Record<RegimeKey, number>;
  };
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// A Worker that still answers with an older contract must not reach the
// screens: its payload has none of the fields they read.
function hasSchema(payload: unknown): payload is Record<string, unknown> {
  return isObject(payload) && payload.schema_version === SCHEMA_VERSION;
}

export function isReading(payload: unknown): payload is Reading {
  return (
    hasSchema(payload) &&
    typeof payload.edition_date === 'string' &&
    isObject(payload.regime) &&
    isObject(payload.brief) &&
    isObject(payload.agreement) &&
    isObject(payload.coverage) &&
    isObject(payload.stress) &&
    isObject(payload.rates) &&
    Array.isArray(payload.flows) &&
    Array.isArray(payload.signals) &&
    Array.isArray(payload.sources) &&
    Array.isArray(payload.issues)
  );
}

export function isReadingHistory(payload: unknown): payload is ReadingHistory {
  return hasSchema(payload) && Array.isArray(payload.points) && isObject(payload.stats);
}

// Failures are thrown as an Error whose message is a short code:
// `timeout`, `network_error`, `invalid_response`, `incompatible_reading`,
// the `detail` the Worker sent (for example `reading_not_available`), or
// `http_<status>`.
async function requestJson(path: string, apiBaseUrl: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    });
  } catch {
    throw new Error(controller.signal.aborted ? 'timeout' : 'network_error');
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let detail = `http_${response.status}`;
    try {
      const payload = (await response.json()) as { detail?: unknown };
      if (typeof payload.detail === 'string' && payload.detail.trim().length > 0) {
        detail = payload.detail.trim();
      }
    } catch {
      // Keep the status code when the body is not JSON.
    }
    throw new Error(detail);
  }

  try {
    return (await response.json()) as unknown;
  } catch {
    throw new Error('invalid_response');
  }
}

export async function fetchReading(language: AppLanguage, apiBaseUrl = getApiBaseUrl()): Promise<Reading> {
  const payload = await requestJson(`/api/dashboard/snapshot?lang=${language}`, apiBaseUrl);
  if (!isReading(payload)) {
    throw new Error('incompatible_reading');
  }
  return payload;
}

export async function fetchReadingHistory(
  window: HistoryWindow,
  language: AppLanguage,
  apiBaseUrl = getApiBaseUrl(),
): Promise<ReadingHistory> {
  const payload = await requestJson(`/api/dashboard/history?window=${window}&lang=${language}`, apiBaseUrl);
  if (!isReadingHistory(payload)) {
    throw new Error('incompatible_reading');
  }
  return payload;
}
