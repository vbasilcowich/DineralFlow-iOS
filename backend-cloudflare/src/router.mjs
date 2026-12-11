import { HISTORY_WINDOWS, SCHEMA_VERSION, SUPPORTED_LANGUAGES } from "./catalog.mjs";
import { PAGE_PATHS, page, siteConfig } from "./pages.mjs";
import { presentHistory, presentReading } from "./present.mjs";
import { addDays } from "./stats.mjs";

// The public, read-only API of the app, and the few web pages that go with
// it. There are no accounts and nothing here writes: editions are published
// by the scheduled job only.

const DEFAULT_LANGUAGE = "en";
const DEFAULT_WINDOW = "30d";
// An edition never changes once published, so short client caching is safe.
const READ_HEADERS = { "cache-control": "public, max-age=300" };

function json(payload, status = 200, headers = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers },
  });
}

function error(detail, status) {
  return json({ detail }, status, { "cache-control": "no-store" });
}

function languageOf(url) {
  const requested = (url.searchParams.get("lang") ?? "").toLowerCase().slice(0, 2);
  return SUPPORTED_LANGUAGES.includes(requested) ? requested : DEFAULT_LANGUAGE;
}

async function health(store) {
  const { edition, last_run: lastRun } = await store.status();
  return json(
    {
      status: "ok",
      schema_version: SCHEMA_VERSION,
      latest_edition: edition?.edition_date ?? null,
      as_of: edition?.as_of ?? null,
      published_at: edition?.created_at ?? null,
      last_run: lastRun ? { status: lastRun.status, at: lastRun.created_at } : null,
    },
    200,
    { "cache-control": "no-store" },
  );
}

async function snapshot(url, store) {
  const record = await store.latestReading();
  if (!record) {
    // No demo data: until the first edition exists there is nothing to show.
    return error("reading_not_available", 503);
  }
  return json(presentReading(record, languageOf(url)), 200, READ_HEADERS);
}

async function history(url, store, today) {
  const window = url.searchParams.get("window") ?? DEFAULT_WINDOW;
  if (!HISTORY_WINDOWS.includes(window)) {
    return error("invalid_window", 400);
  }

  const from = addDays(today, -Number.parseInt(window, 10));
  const rows = await store.listSummaries(from);
  return json(presentHistory({ rows, window, from, to: today, lang: languageOf(url) }), 200, READ_HEADERS);
}

export function createHandler(store, { now = () => new Date(), site = siteConfig() } = {}) {
  return {
    async fetch(request) {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, "") || "/";
      const routes = {
        "/health": () => health(store),
        "/api/dashboard/snapshot": () => snapshot(url, store),
        "/api/dashboard/history": () => history(url, store, now().toISOString().slice(0, 10)),
        ...Object.fromEntries(PAGE_PATHS.map((pagePath) => [pagePath, () => page(pagePath, request, url, site)])),
      };

      const route = routes[path];
      if (!route) {
        return error("not_found", 404);
      }
      if (request.method !== "GET" && request.method !== "HEAD") {
        return error("method_not_allowed", 405);
      }

      try {
        return await route();
      } catch (caught) {
        console.error("request_failed", path, String(caught?.message ?? caught));
        return error("internal_error", 500);
      }
    },
  };
}
