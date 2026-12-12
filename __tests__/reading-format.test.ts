import {
  daysSince,
  formatBasisPoints,
  formatClockTime,
  formatLocalDate,
  formatLongDate,
  formatNumber,
  formatPercent,
  formatScore,
  formatShortDate,
  regimeTone,
  scalePosition,
  signTone,
  statusTone,
} from '@/lib/reading-format';

const NBSP = ' ';
const MINUS = '−';
const DASH = '–';

describe('reading format', () => {
  it('writes numbers the way each language does', () => {
    expect(formatNumber(4.93, 'en')).toBe('4.93');
    expect(formatNumber(4.93, 'es')).toBe('4,93');
    expect(formatNumber(1234.5, 'es', { digits: 1 })).toBe('1234,5');
    expect(formatNumber(32.64, 'en', { digits: 1 })).toBe('32.6');
    expect(formatNumber(8.7, 'es', { digits: 0 })).toBe('9');
  });

  it('uses a real minus sign and adds the plus sign only when asked', () => {
    expect(formatNumber(-1.778, 'en')).toBe(`${MINUS}1.78`);
    expect(formatNumber(-1.778, 'es')).toBe(`${MINUS}1,78`);
    expect(formatNumber(0.243, 'es', { signed: true })).toBe('+0,24');
    expect(formatNumber(-0.243, 'es', { signed: true })).toBe(`${MINUS}0,24`);
    expect(formatNumber(0.243, 'es')).toBe('0,24');
  });

  it('never puts a sign on a value that rounds to zero', () => {
    expect(formatNumber(0, 'en', { signed: true })).toBe('0.00');
    expect(formatNumber(-0.001, 'en', { signed: true })).toBe('0.00');
    expect(formatNumber(0.004, 'es', { signed: true })).toBe('0,00');
    expect(formatNumber(-0.4, 'en', { digits: 0 })).toBe('0');
  });

  it('shows a dash for a missing figure', () => {
    expect(formatNumber(null, 'en')).toBe(DASH);
    expect(formatNumber(undefined, 'es')).toBe(DASH);
    expect(formatNumber(Number.NaN, 'es')).toBe(DASH);
    expect(formatNumber(Number.POSITIVE_INFINITY, 'en')).toBe(DASH);
    expect(formatPercent(null, 'es')).toBe(DASH);
    expect(formatBasisPoints(null, 'en')).toBe(DASH);
    expect(formatScore(null, 'es')).toBe(DASH);
  });

  it('separates the percent sign with a non-breaking space in Spanish only', () => {
    expect(formatPercent(4.93, 'en')).toBe('4.93%');
    expect(formatPercent(4.93, 'es')).toBe(`4,93${NBSP}%`);
    expect(formatPercent(61, 'es', { digits: 0 })).toBe(`61${NBSP}%`);
    expect(formatPercent(-7.8, 'es', { digits: 1, signed: true })).toBe(`${MINUS}7,8${NBSP}%`);
    expect(formatPercent(32.6, 'en', { digits: 1, signed: true })).toBe('+32.6%');
  });

  it('writes basis points as whole numbers with the unit of each language', () => {
    expect(formatBasisPoints(15, 'en', { signed: true })).toBe(`+15${NBSP}bp`);
    expect(formatBasisPoints(-17, 'es', { signed: true })).toBe(`${MINUS}17${NBSP}pb`);
    expect(formatBasisPoints(5, 'es')).toBe(`5${NBSP}pb`);
    expect(formatBasisPoints(0, 'en', { signed: true })).toBe(`0${NBSP}bp`);
  });

  it('writes the score as a whole number that always carries its sign', () => {
    expect(formatScore(8.7, 'es')).toBe('+9');
    expect(formatScore(-19.5, 'en')).toBe(`${MINUS}20`);
    expect(formatScore(-1, 'es')).toBe(`${MINUS}1`);
    expect(formatScore(0.2, 'en')).toBe('0');
    expect(formatScore(100, 'en')).toBe('+100');
  });

  it('writes calendar days without shifting them by time zone', () => {
    expect(formatLongDate('2026-12-11', 'es')).toBe('11 de diciembre');
    expect(formatLongDate('2026-12-11', 'en')).toBe('December 11');
    expect(formatLongDate('2026-01-01', 'es')).toBe('1 de enero');
    // The first hours of a UTC day are still the same calendar day.
    expect(formatLongDate('2026-12-01T00:30:00Z', 'en')).toBe('December 1');
    expect(formatShortDate('2026-12-08', 'es')).toBe('8 dic');
    expect(formatShortDate('2026-09-03', 'es')).toBe('3 sept');
    expect(formatShortDate('2026-12-08', 'en')).toBe('Dec 8');
  });

  it('shows a dash for a date it cannot read', () => {
    expect(formatLongDate(null, 'es')).toBe(DASH);
    expect(formatLongDate('', 'en')).toBe(DASH);
    expect(formatLongDate('11/12/2026', 'es')).toBe(DASH);
    expect(formatLongDate('2026-13-01', 'es')).toBe(DASH);
    expect(formatShortDate('2026-00-10', 'en')).toBe(DASH);
    expect(formatLocalDate('not a date', 'es')).toBe(DASH);
    expect(formatLocalDate(null, 'en')).toBe(DASH);
    expect(formatClockTime(undefined, 'es')).toBe(DASH);
    expect(formatClockTime('nonsense', 'en')).toBe(DASH);
  });

  it('writes a moment as a day and an hour on the phone clock', () => {
    // Built from local parts, so the test holds in any time zone.
    const afternoon = new Date(2027, 11, 10, 15, 5).toISOString();
    const midnight = new Date(2027, 0, 2, 0, 7).toISOString();
    const noon = new Date(2027, 0, 2, 12, 0).toISOString();

    expect(formatLocalDate(afternoon, 'es')).toBe('10 de diciembre');
    expect(formatLocalDate(afternoon, 'es', { withYear: true })).toBe('10 de diciembre de 2027');
    expect(formatLocalDate(afternoon, 'en')).toBe('December 10');
    expect(formatLocalDate(afternoon, 'en', { withYear: true })).toBe('December 10, 2027');

    expect(formatClockTime(afternoon, 'es')).toBe('15:05');
    expect(formatClockTime(afternoon, 'en')).toBe('3:05 PM');
    expect(formatClockTime(midnight, 'es')).toBe('0:07');
    expect(formatClockTime(midnight, 'en')).toBe('12:07 AM');
    expect(formatClockTime(noon, 'en')).toBe('12:00 PM');
  });

  it('counts whole days between an edition and now in UTC', () => {
    expect(daysSince('2026-12-11', new Date('2026-12-11T00:10:00Z'))).toBe(0);
    expect(daysSince('2026-12-11', new Date('2026-12-11T23:50:00Z'))).toBe(0);
    expect(daysSince('2026-12-11', new Date('2026-12-12T00:05:00Z'))).toBe(1);
    expect(daysSince('2026-12-11', new Date('2026-12-17T08:00:00Z'))).toBe(6);
    expect(daysSince('2026-02-27', new Date('2026-03-02T08:00:00Z'))).toBe(3);
    expect(daysSince('2026-12-11', new Date('2026-12-10T08:00:00Z'))).toBe(-1);
    expect(daysSince('yesterday')).toBeNull();
  });

  it('maps regimes, signs and statuses to a tone', () => {
    expect(regimeTone('risk_on')).toBe('success');
    expect(regimeTone('mixed')).toBe('info');
    expect(regimeTone('risk_off')).toBe('danger');
    expect(signTone(1)).toBe('success');
    expect(signTone(0)).toBe('soft');
    expect(signTone(-1)).toBe('danger');
    expect(statusTone('ok')).toBe('success');
    expect(statusTone('stale')).toBe('warning');
    expect(statusTone('missing')).toBe('danger');
    expect(statusTone('insufficient_history')).toBe('danger');
  });

  it('places a value on a scale and keeps it inside', () => {
    expect(scalePosition(0, -100, 100)).toBe(0.5);
    expect(scalePosition(-100, -100, 100)).toBe(0);
    expect(scalePosition(100, -100, 100)).toBe(1);
    expect(scalePosition(8.7, -100, 100)).toBeCloseTo(0.5435, 4);
    expect(scalePosition(140, -100, 100)).toBe(1);
    expect(scalePosition(-140, -100, 100)).toBe(0);
    expect(scalePosition(60.5, 0, 100)).toBeCloseTo(0.605, 5);
    expect(scalePosition(5, 10, 10)).toBe(0);
  });
});
