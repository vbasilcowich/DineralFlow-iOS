import type { AppLanguage } from '@/lib/language';
import type { BlockStatus, RegimeKey, SignalSign } from '@/lib/reading-api';

// Formatting for the figures the app draws itself. It follows the same
// conventions as the sentences written by the server: a decimal comma and a
// space before the percent sign in Spanish, and a real minus sign.

const NBSP = ' ';
const MINUS = '−';
const DAY_MS = 24 * 60 * 60 * 1000;

const MONTHS: Record<AppLanguage, string[]> = {
  en: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
  es: [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ],
};

const SHORT_MONTHS: Record<AppLanguage, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
};

export type Tone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'soft';

type NumberOptions = { digits?: number; signed?: boolean };

export function formatNumber(
  value: number | null | undefined,
  language: AppLanguage,
  { digits = 2, signed = false }: NumberOptions = {},
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '–';
  }

  const fixed = Math.abs(value).toFixed(digits);
  const body = language === 'es' ? fixed.replace('.', ',') : fixed;
  if (Number(fixed) === 0) {
    return body;
  }
  if (value < 0) {
    return `${MINUS}${body}`;
  }
  return signed ? `+${body}` : body;
}

export function formatPercent(
  value: number | null | undefined,
  language: AppLanguage,
  options: NumberOptions = {},
): string {
  const text = formatNumber(value, language, options);
  if (text === '–') {
    return text;
  }
  return `${text}${language === 'es' ? `${NBSP}%` : '%'}`;
}

export function formatBasisPoints(
  value: number | null | undefined,
  language: AppLanguage,
  options: NumberOptions = {},
): string {
  const text = formatNumber(value, language, { digits: 0, ...options });
  if (text === '–') {
    return text;
  }
  return `${text}${NBSP}${language === 'es' ? 'pb' : 'bp'}`;
}

// The regime score, from -100 to +100, always with its sign.
export function formatScore(value: number | null | undefined, language: AppLanguage): string {
  return formatNumber(value, language, { digits: 0, signed: true });
}

function parseIsoDate(isoDate: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    return null;
  }

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? { year, month, day } : null;
}

// "9 de diciembre" / "December 9". Dates from the API are calendar days, so
// they are never shifted by the phone's time zone.
export function formatLongDate(isoDate: string | null | undefined, language: AppLanguage): string {
  const parts = isoDate ? parseIsoDate(isoDate) : null;
  if (!parts) {
    return '–';
  }

  const month = MONTHS[language][parts.month - 1];
  return language === 'es' ? `${parts.day} de ${month}` : `${month} ${parts.day}`;
}

// "9 dic" / "Dec 9".
export function formatShortDate(isoDate: string | null | undefined, language: AppLanguage): string {
  const parts = isoDate ? parseIsoDate(isoDate) : null;
  if (!parts) {
    return '–';
  }

  const month = SHORT_MONTHS[language][parts.month - 1];
  return language === 'es' ? `${parts.day} ${month}` : `${month} ${parts.day}`;
}

// A moment in time as a calendar day on the phone's own clock:
// "10 de diciembre de 2027" / "December 10, 2027".
export function formatLocalDate(
  timestamp: string | null | undefined,
  language: AppLanguage,
  { withYear = false }: { withYear?: boolean } = {},
): string {
  const date = timestamp ? new Date(timestamp) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return '\u2013';
  }

  const month = MONTHS[language][date.getMonth()];
  if (language === 'es') {
    return `${date.getDate()} de ${month}${withYear ? ` de ${date.getFullYear()}` : ''}`;
  }
  return `${month} ${date.getDate()}${withYear ? `, ${date.getFullYear()}` : ''}`;
}

// Hour and minute on the phone's clock, for "updated at" notes.
export function formatClockTime(timestamp: string | null | undefined, language: AppLanguage): string {
  const date = timestamp ? new Date(timestamp) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return '–';
  }

  const minutes = String(date.getMinutes()).padStart(2, '0');
  if (language === 'es') {
    return `${date.getHours()}:${minutes}`;
  }

  const hours = date.getHours() % 12 === 0 ? 12 : date.getHours() % 12;
  return `${hours}:${minutes} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

// Whole days from an ISO day to `now`, both counted as UTC calendar days,
// which is how the server dates its editions.
export function daysSince(isoDate: string, now: Date = new Date()): number | null {
  const parts = parseIsoDate(isoDate);
  if (!parts) {
    return null;
  }

  const then = Date.UTC(parts.year, parts.month - 1, parts.day);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - then) / DAY_MS);
}

export function regimeTone(key: RegimeKey): Tone {
  if (key === 'risk_on') {
    return 'success';
  }
  return key === 'risk_off' ? 'danger' : 'info';
}

export function signTone(sign: SignalSign): Tone {
  if (sign > 0) {
    return 'success';
  }
  return sign < 0 ? 'danger' : 'soft';
}

export function statusTone(status: BlockStatus): Tone {
  if (status === 'ok') {
    return 'success';
  }
  return status === 'stale' ? 'warning' : 'danger';
}

// Position, from 0 to 1, of a value on a scale that runs from `min` to `max`.
export function scalePosition(value: number, min: number, max: number): number {
  if (max <= min) {
    return 0;
  }
  return Math.min(1, Math.max(0, (value - min) / (max - min)));
}
