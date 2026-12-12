const DAY_MS = 24 * 60 * 60 * 1000;

// Share of the sample at or below `x`, from 0 to 100. Ties count half so a
// value equal to the whole sample sits at 50 instead of 100.
export function percentileRank(sample, x) {
  if (!sample.length) {
    return null;
  }

  let below = 0;
  let equal = 0;
  for (const value of sample) {
    if (value < x) {
      below += 1;
    } else if (value === x) {
      equal += 1;
    }
  }

  return (100 * (below + 0.5 * equal)) / sample.length;
}

// values[i] - values[i - step] for every i that has a value `step` back.
export function stepChanges(values, step) {
  const changes = [];
  for (let index = step; index < values.length; index += 1) {
    changes.push(values[index] - values[index - step]);
  }
  return changes;
}

export function mean(values) {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
}

export function round(value, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function daysBetween(fromDate, toDate) {
  return Math.round((Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / DAY_MS);
}

export function addDays(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function isoDate(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 10);
}
