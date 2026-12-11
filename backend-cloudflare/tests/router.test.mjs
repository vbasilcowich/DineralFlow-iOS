import assert from "node:assert/strict";
import test from "node:test";

import { reconstructEditions } from "../src/reconstruct.mjs";
import { createHandler } from "../src/router.mjs";
import { MemoryStore } from "../src/store.mjs";
import { RISK_OFF_MARKET, buildSeries } from "./helpers.mjs";

const TODAY = "2026-12-10";

function get(app, path, init) {
  return app.fetch(new Request(`https://api.test${path}`, init));
}

// A store holding the last four weeks of editions of a market that ends in
// risk aversion.
async function seededApp() {
  const store = new MemoryStore();
  const records = reconstructEditions({
    series: buildSeries(RISK_OFF_MARKET),
    fromDate: "2026-11-12",
    toDate: TODAY,
    generatedAt: "2026-12-10T00:00:00.000Z",
    warmupDays: 30,
  });
  for (const record of records) {
    await store.insertReading(record);
  }
  const app = createHandler(store, { now: () => new Date(`${TODAY}T09:00:00Z`) });
  return { app, store, records };
}

test("api: before the first edition there is no reading, and no demo data in its place", async () => {
  const app = createHandler(new MemoryStore(), { now: () => new Date(`${TODAY}T09:00:00Z`) });

  const snapshot = await get(app, "/api/dashboard/snapshot");
  assert.equal(snapshot.status, 503);
  assert.deepEqual(await snapshot.json(), { detail: "reading_not_available" });

  const history = await (await get(app, "/api/dashboard/history?window=7d")).json();
  assert.deepEqual(history.points, []);
  assert.equal(history.stats.editions, 0);

  const health = await (await get(app, "/health")).json();
  assert.deepEqual([health.status, health.latest_edition, health.last_run], ["ok", null, null]);
});

test("api: the snapshot is the latest edition, with numbers and text in the asked language", async () => {
  const { app } = await seededApp();
  const response = await get(app, "/api/dashboard/snapshot?lang=es");
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "public, max-age=300");
  assert.equal(body.schema_version, "reading.v2");
  assert.equal(body.lang, "es");
  assert.equal(body.edition_date, TODAY);
  assert.equal(body.origin, "reconstructed");
  assert.deepEqual([body.regime.key, body.regime.label], ["risk_off", "Aversión al riesgo"]);
  assert.equal(typeof body.regime.score, "number");
  assert.deepEqual(body.coverage, { available: 13, expected: 13, ratio: 1 });
  assert.equal(body.agreement.total, 8);
  assert.equal(body.brief.origin, "template");
  assert.ok(body.brief.summary.startsWith("El estrés financiero está por encima de su media histórica"));
  assert.ok(body.brief.bullets.length >= 4 && body.brief.caveats.length >= 2);
  assert.equal(body.disclaimer, "DineralFlow describe datos públicos de mercado. No es asesoramiento de inversión.");

  const gold = body.flows.find((flow) => flow.key === "gold");
  assert.deepEqual(
    [gold.label, gold.instrument, gold.role_label, gold.direction_label, gold.stretched_label],
    ["Oro", "futuros del oro en COMEX", "Activo defensivo", "Entrada", "Cerca de su máximo de 3 años"],
  );
  assert.ok(gold.note.startsWith("La posición neta de los fondos es del +"));
  assert.equal(body.flows.length, 8);
  assert.deepEqual(body.signals.map((signal) => signal.label).slice(0, 3), [
    "Nivel de estrés",
    "Tendencia del estrés",
    "Bolsa de EE. UU.",
  ]);
  assert.equal(body.signals[0].sign_label, "Apunta a la cautela");
  assert.equal(body.stress.top_mover.label, "crédito");
  assert.equal(body.stress.components.length, 5);
  assert.deepEqual(body.stress.regions.map((region) => region.label), [
    "Estados Unidos",
    "Otras economías avanzadas",
    "Mercados emergentes",
  ]);
  assert.deepEqual(body.sources.map((source) => [source.key, source.cadence_label, source.status]), [
    ["ofr", "Diaria", "ok"],
    ["treasury", "Diaria", "ok"],
    ["cftc", "Semanal", "ok"],
  ]);
  assert.ok(body.sources.every((source) => source.url.startsWith("https://") && source.as_of));
});

test("api: the snapshot explains the regime, what changed and when the next data is expected", async () => {
  const { app, records } = await seededApp();
  const es = await (await get(app, "/api/dashboard/snapshot?lang=es")).json();
  const en = await (await get(app, "/api/dashboard/snapshot?lang=en")).json();
  const previous = records.at(-2);

  assert.equal(es.regime.meaning, "El dinero busca seguridad: los inversores se protegen más de lo habitual.");
  assert.equal(en.regime.meaning, "Money is seeking safety: investors are protecting themselves more than usual.");

  // The change is measured against the edition stored right before.
  assert.equal(es.change.since, previous.edition_date);
  assert.equal(es.change.previous_score, previous.payload.reading.regime.score);
  assert.equal(es.change.score, Math.round((es.regime.score - es.change.previous_score) * 10) / 10);
  assert.ok(es.change.summary.startsWith("Desde la edición del "));
  assert.ok(en.change.summary.startsWith("Since the "));
  assert.ok(es.change.notes.length >= 1 && es.change.notes.at(-1).startsWith("Datos nuevos: "));
  assert.deepEqual(es.change.new_data, en.change.new_data);
  for (const signal of es.change.signals) {
    assert.equal(typeof signal.label, "string");
    assert.equal(typeof signal.sign_label, "string");
  }

  // Thursday's edition: Friday's should bring the daily sources and
  // Saturday's the weekly report.
  assert.deepEqual(es.sources.map((source) => [source.key, source.as_of, source.next_expected]), [
    ["ofr", "2026-12-07", "2026-12-11"],
    ["treasury", "2026-12-09", "2026-12-11"],
    ["cftc", "2026-12-01", "2026-12-12"],
  ]);
  assert.equal(es.next_edition, "2026-12-11");
  assert.equal(en.next_edition, es.next_edition);
});

test("api: an edition stored before the change block existed is still served", async () => {
  const { app, store, records } = await seededApp();
  const old = structuredClone(records.at(-1));
  delete old.payload.reading.change;
  store.readings.set(old.edition_date, old);

  const body = await (await get(app, "/api/dashboard/snapshot?lang=es")).json();
  assert.equal(body.change, null);
  assert.equal(typeof body.regime.meaning, "string");
  assert.equal(body.next_edition, "2026-12-11");
});

test("api: English is the default and the fallback for a language it does not have", async () => {
  const { app } = await seededApp();
  const plain = await (await get(app, "/api/dashboard/snapshot")).json();
  const french = await (await get(app, "/api/dashboard/snapshot?lang=fr")).json();
  const regional = await (await get(app, "/api/dashboard/snapshot?lang=es-ES")).json();

  assert.deepEqual([plain.lang, plain.regime.label], ["en", "Risk aversion"]);
  assert.equal(french.lang, "en");
  assert.equal(regional.lang, "es");
  assert.equal(plain.flows.find((flow) => flow.key === "gold").label, "Gold");
  // Same edition, same numbers: only the words change.
  assert.equal(plain.regime.score, regional.regime.score);
  assert.deepEqual(plain.rates, regional.rates);
});

test("api: there is no invented confidence figure anywhere in the payload", async () => {
  const { app } = await seededApp();
  const snapshot = await (await get(app, "/api/dashboard/snapshot")).text();
  const history = await (await get(app, "/api/dashboard/history?window=90d")).text();

  assert.equal(/confidence/i.test(snapshot), false);
  assert.equal(/confidence/i.test(history), false);
  assert.equal(JSON.parse(snapshot).market_brief, undefined);
});

test("api: history comes from the same archive as the snapshot", async () => {
  const { app, records } = await seededApp();
  const month = await (await get(app, "/api/dashboard/history?window=30d&lang=es")).json();
  const week = await (await get(app, "/api/dashboard/history?window=7d&lang=es")).json();
  const snapshot = await (await get(app, "/api/dashboard/snapshot?lang=es")).json();

  assert.deepEqual([month.window, month.from, month.to, month.lang], ["30d", "2026-11-10", TODAY, "es"]);
  assert.equal(month.points.length, records.length);
  assert.equal(month.stats.editions, records.length);
  assert.equal(month.stats.reconstructed, records.length);
  assert.ok(week.points.length < month.points.length && week.points.length >= 4);
  assert.ok(week.points.every((point) => point.edition_date >= "2026-12-03"));

  const last = month.points.at(-1);
  assert.equal(last.edition_date, snapshot.edition_date);
  assert.equal(last.score, snapshot.regime.score);
  assert.equal(last.regime_label, snapshot.regime.label);
  assert.equal(last.headline, snapshot.brief.headline);
  assert.equal(last.stress_average, snapshot.stress.average);
  assert.equal(last.ust_10y, snapshot.rates.ust_10y.value);
  assert.equal(last.leading_inflow.label, "Bonos del Tesoro de EE. UU.");

  const dates = month.points.map((point) => point.edition_date);
  assert.deepEqual(dates, [...dates].sort());
  const { risk_on: riskOn, mixed, risk_off: riskOff } = month.stats.editions_by_regime;
  assert.equal(riskOn + mixed + riskOff, records.length);
  assert.equal(month.stats.regime_changes, month.points.slice(1).filter((point) => point.changed).length);
  assert.ok(month.stats.regime_changes >= 1);
});

test("api: it rejects what it does not serve", async () => {
  const { app } = await seededApp();

  const badWindow = await get(app, "/api/dashboard/history?window=1y");
  assert.equal(badWindow.status, 400);
  assert.deepEqual(await badWindow.json(), { detail: "invalid_window" });

  assert.equal((await get(app, "/api/unknown")).status, 404);
  assert.equal((await get(app, "/api/dashboard/snapshot", { method: "POST" })).status, 405);
  assert.equal((await get(app, "/api/dashboard/snapshot/")).status, 200);
});

test("api: the account, entitlement and webhook endpoints are gone", async () => {
  const { app } = await seededApp();
  const removed = [
    ["POST", "/api/mobile/auth/register"],
    ["POST", "/api/mobile/auth/login"],
    ["GET", "/api/mobile/auth/me"],
    ["GET", "/api/mobile/entitlements"],
    ["POST", "/api/mobile/entitlements/refresh"],
    ["GET", "/api/mobile/paywall"],
    ["POST", "/api/mobile/webhooks/revenuecat"],
  ];

  for (const [method, path] of removed) {
    const response = await get(app, path, { method });
    assert.equal(response.status, 404, `${method} ${path}`);
  }
});

test("api: a storage failure answers with a plain error and no details", async () => {
  const store = new MemoryStore();
  store.latestReading = async () => {
    throw new Error("secret internal detail");
  };
  const app = createHandler(store);
  const errors = [];
  const original = console.error;
  console.error = (...parts) => errors.push(parts.join(" "));

  try {
    const response = await get(app, "/api/dashboard/snapshot");
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { detail: "internal_error" });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(errors.length, 1);
  } finally {
    console.error = original;
  }
});

test("api: health reports the latest edition and the last scheduled run", async () => {
  const { app, store } = await seededApp();
  await store.insertJobRun({ job_name: "edition", status: "no_new_data", message: "{}", created_at: "2026-12-10T06:00:00.000Z" });
  const health = await (await get(app, "/health")).json();

  assert.deepEqual(health, {
    status: "ok",
    schema_version: "reading.v2",
    latest_edition: TODAY,
    as_of: "2026-12-09",
    published_at: "2026-12-10T00:00:00.000Z",
    last_run: { status: "no_new_data", at: "2026-12-10T06:00:00.000Z" },
  });
});
