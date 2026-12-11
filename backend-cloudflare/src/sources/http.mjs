const DEFAULT_TIMEOUT_MS = 20_000;

export class SourceError extends Error {
  constructor(code, detail = null) {
    super(detail ? `${code}:${detail}` : code);
    this.code = code;
  }
}

async function request(url, { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, accept } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      headers: {
        accept: accept ?? "*/*",
        "user-agent": "public-data-reader/1.0",
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      throw new SourceError("not_found");
    }
    if (!response.ok) {
      throw new SourceError("http_error", String(response.status));
    }

    return response;
  } catch (caught) {
    if (caught instanceof SourceError) {
      throw caught;
    }
    throw new SourceError(caught?.name === "AbortError" ? "timeout" : "fetch_failed");
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchText(url, options = {}) {
  const response = await request(url, { accept: "text/csv,text/plain,*/*", ...options });
  return await response.text();
}

export async function fetchJson(url, options = {}) {
  const response = await request(url, { accept: "application/json", ...options });
  try {
    return await response.json();
  } catch {
    throw new SourceError("invalid_json");
  }
}

// Splits one CSV line. The public files only quote header names, but handling
// quotes here keeps a stray quoted value from shifting every column.
export function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current.trim());
  return cells;
}

export function parseNumber(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const text = String(value).trim();
  if (!text || /^n\/?a$/i.test(text)) {
    return null;
  }

  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isIsoDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}
