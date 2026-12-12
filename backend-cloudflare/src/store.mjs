// Storage for the reading pipeline: the archive of public observations and
// the editions published from it. `D1Store` is what runs on Cloudflare;
// `MemoryStore` has the same behaviour for tests and local scripts.

// Three bound values per row, and D1 allows 100 per statement.
const UPSERT_ROWS = 33;
const JOB_RUN_RETENTION_DAYS = 45;
const DAY_MS = 24 * 60 * 60 * 1000;

function jobRunCutoff(createdAt) {
  return new Date(Date.parse(createdAt) - JOB_RUN_RETENTION_DAYS * DAY_MS).toISOString();
}

export class D1Store {
  constructor(db) {
    if (!db) {
      throw new Error("D1 binding DB is missing. Check wrangler.toml.");
    }

    this.db = db;
  }

  // `groups` is a list of { keys, since }. Returns { seriesKey: [{ date, value }] }
  // with every series oldest first.
  async readSeries(groups) {
    const batches = await Promise.all(
      groups.map(({ keys, since }) =>
        this.db.prepare(
          `SELECT series_key, obs_date, value FROM observations
           WHERE series_key IN (${keys.map(() => "?").join(", ")}) AND obs_date >= ?
           ORDER BY series_key, obs_date`,
        ).bind(...keys, since).raw(),
      ),
    );

    const series = {};
    for (const rows of batches) {
      for (const [key, date, value] of rows) {
        (series[key] ??= []).push({ date, value });
      }
    }
    return series;
  }

  async upsertObservations(observations) {
    const statements = [];
    for (let start = 0; start < observations.length; start += UPSERT_ROWS) {
      const chunk = observations.slice(start, start + UPSERT_ROWS);
      statements.push(
        this.db.prepare(
          `INSERT INTO observations (series_key, obs_date, value)
           VALUES ${chunk.map(() => "(?, ?, ?)").join(", ")}
           ON CONFLICT (series_key, obs_date) DO UPDATE SET value = excluded.value`,
        ).bind(...chunk.flatMap((row) => [row.series_key, row.obs_date, row.value])),
      );
    }

    if (statements.length) {
      await this.db.batch(statements);
    }
  }

  async latestReading() {
    const row = await this.db.prepare(
      "SELECT payload FROM readings ORDER BY edition_date DESC LIMIT 1",
    ).first();
    return row ? JSON.parse(row.payload) : null;
  }

  // Editions are never rewritten: a second insert for the same day is ignored.
  // Returns whether this call stored the edition.
  async insertReading(record) {
    const result = await this.db.prepare(
      `INSERT INTO readings (
        edition_date, as_of, origin, regime_key, input_signature, summary, payload, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (edition_date) DO NOTHING`,
    ).bind(
      record.edition_date,
      record.as_of,
      record.origin,
      record.regime_key,
      record.input_signature,
      JSON.stringify(record.summary),
      JSON.stringify(record.payload),
      record.created_at,
    ).run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async listSummaries(since) {
    const result = await this.db.prepare(
      `SELECT edition_date, as_of, origin, regime_key, summary FROM readings
       WHERE edition_date >= ? ORDER BY edition_date`,
    ).bind(since).all();
    return (result.results ?? []).map((row) => ({ ...row, summary: JSON.parse(row.summary) }));
  }

  async insertJobRun(record) {
    await this.db.batch([
      this.db.prepare(
        "INSERT INTO job_runs (id, job_name, status, message, created_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), record.job_name, record.status, record.message, record.created_at),
      this.db.prepare("DELETE FROM job_runs WHERE created_at < ?").bind(jobRunCutoff(record.created_at)),
    ]);
  }

  async status() {
    const [edition, run] = await this.db.batch([
      this.db.prepare(
        "SELECT edition_date, as_of, created_at FROM readings ORDER BY edition_date DESC LIMIT 1",
      ),
      this.db.prepare("SELECT status, created_at FROM job_runs ORDER BY created_at DESC LIMIT 1"),
    ]);
    return { edition: edition.results?.[0] ?? null, last_run: run.results?.[0] ?? null };
  }
}

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

export class MemoryStore {
  constructor() {
    this.observations = new Map();
    this.readings = new Map();
    this.jobRuns = [];
  }

  async readSeries(groups) {
    const series = {};
    for (const { keys, since } of groups) {
      for (const key of keys) {
        const points = [...(this.observations.get(key) ?? new Map())]
          .filter(([date]) => date >= since)
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .map(([date, value]) => ({ date, value }));
        if (points.length) {
          series[key] = points;
        }
      }
    }
    return series;
  }

  async upsertObservations(observations) {
    for (const row of observations) {
      if (!this.observations.has(row.series_key)) {
        this.observations.set(row.series_key, new Map());
      }
      this.observations.get(row.series_key).set(row.obs_date, row.value);
    }
  }

  async latestReading() {
    const dates = [...this.readings.keys()].sort();
    return dates.length ? clone(this.readings.get(dates[dates.length - 1]).payload) : null;
  }

  async insertReading(record) {
    if (this.readings.has(record.edition_date)) {
      return false;
    }
    this.readings.set(record.edition_date, clone(record));
    return true;
  }

  async listSummaries(since) {
    return [...this.readings.values()]
      .filter((record) => record.edition_date >= since)
      .sort((a, b) => (a.edition_date < b.edition_date ? -1 : 1))
      .map((record) => ({
        edition_date: record.edition_date,
        as_of: record.as_of,
        origin: record.origin,
        regime_key: record.regime_key,
        summary: clone(record.summary),
      }));
  }

  async insertJobRun(record) {
    const cutoff = jobRunCutoff(record.created_at);
    this.jobRuns = [...this.jobRuns.filter((run) => run.created_at >= cutoff), clone(record)];
  }

  async status() {
    const dates = [...this.readings.keys()].sort();
    const latest = dates.length ? this.readings.get(dates[dates.length - 1]) : null;
    const run = this.jobRuns.at(-1) ?? null;
    return {
      edition: latest
        ? { edition_date: latest.edition_date, as_of: latest.as_of, created_at: latest.created_at }
        : null,
      last_run: run ? { status: run.status, created_at: run.created_at } : null,
    };
  }
}
