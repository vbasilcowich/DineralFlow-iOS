import assert from "node:assert/strict";
import test from "node:test";

import { formatDate, formatNumber, formatPercent, issueMessage, renderBrief } from "../src/brief.mjs";
import { FLOW_SERIES } from "../src/catalog.mjs";
import { buildReading } from "../src/engine.mjs";
import { RISK_OFF_MARKET, RISK_ON_MARKET, buildSeries } from "./helpers.mjs";

const NBSP = " ";
const MINUS = "−";

function read(market, extra = {}) {
  return buildReading({
    series: buildSeries(market),
    editionDate: "2026-12-10",
    generatedAt: "2026-12-10T00:00:00.000Z",
    ...extra,
  });
}

test("formatting: Spanish uses a decimal comma and a spaced percent sign", () => {
  assert.equal(formatNumber(-1.458, "en"), `${MINUS}1.46`);
  assert.equal(formatNumber(-1.458, "es"), `${MINUS}1,46`);
  assert.equal(formatNumber(0.379, "es", { signed: true }), "+0,38");
  assert.equal(formatNumber(-0.001, "en", { signed: true }), "0.00");
  assert.equal(formatPercent(4.92, "en"), "4.92%");
  assert.equal(formatPercent(4.92, "es"), `4,92${NBSP}%`);
  assert.equal(formatDate("2026-12-01", "en"), "December 1");
  assert.equal(formatDate("2026-12-01", "es"), "1 de diciembre");
});

test("brief: every figure in the text is the figure of the reading", () => {
  const reading = read(RISK_OFF_MARKET);
  const en = renderBrief(reading, "en");
  const es = renderBrief(reading, "es");
  const allEn = [en.summary, ...en.bullets].join(" ");
  const allEs = [es.summary, ...es.bullets].join(" ");

  assert.deepEqual([reading.stress.value, reading.stress.average], [1.979, 1.652]);
  assert.ok(allEn.includes("averaged 1.65 over its last five readings (latest: 1.98);"));
  assert.ok(allEs.includes("promedia 1,65 en sus cinco últimos valores (el último, 1,98);"));
  assert.ok(allEn.includes("above its long-run average and has risen 3.10 points"));
  assert.ok(allEs.includes("por encima de su media histórica y ha subido 3,10 puntos"));
  assert.ok(allEn.includes("That average is its highest level in three years."));
  assert.ok(allEs.includes("Ese promedio es su nivel más alto en tres años."));
  assert.ok(allEn.includes("that average moved +3.10; the component that moved most was credit (+2.63)"));
  assert.ok(allEs.includes("ese promedio ha variado +3,10; el componente que más se ha movido es el de crédito (+2,63)"));

  assert.equal(reading.rates.ust_10y.value, 4.51);
  assert.ok(allEn.includes(`yields 4.51%, 17${NBSP}bp less than a month ago. The gap with the 2-year yield is +5${NBSP}bp.`));
  assert.ok(allEs.includes(`rinde un 4,51${NBSP}%, 17${NBSP}pb menos que hace un mes. La diferencia con el de 2 años es de +5${NBSP}pb.`));
  assert.ok(allEn.includes("the 10-year yield is 2.24%; the difference, 2.27%"));

  assert.ok(allEn.includes("8 of 8 signals point to caution."));
  assert.ok(allEs.includes("8 de 8 señales apuntan a la cautela."));
  assert.ok(allEn.includes("raised their net position most in US Treasuries and cut it most in US equities"));
  assert.ok(allEs.includes("sobre todo en los bonos del Tesoro de EE. UU. y la recortaron sobre todo en la bolsa de EE. UU."));
  assert.ok(allEn.includes("US equities (E-mini S&P 500 futures): funds' net position is +2.9% of open interest, 10.1 points less than four weeks ago."));
  assert.ok(allEs.includes(`Bolsa de EE. UU. (futuros del E-mini S&P 500): la posición neta de los fondos es del +2,9${NBSP}% del interés abierto, 10,1 puntos menos que hace cuatro semanas.`));
  assert.ok(allEs.includes("Posiciones extremas: cerca de su máximo de tres años, los bonos del Tesoro de EE. UU., el dólar, el oro y bitcoin; cerca de su mínimo de tres años, la bolsa de EE. UU., las tecnológicas de EE. UU. y los mercados emergentes."));
});

test("brief: the headline says whether the regime holds or has just turned", () => {
  const headline = (market, previousKey, lang) =>
    renderBrief(
      read(market, { previousRegime: previousKey ? { key: previousKey, since: "2026-12-01", editions: 3 } : null }),
      lang,
    ).headline;

  assert.equal(headline(RISK_OFF_MARKET, "risk_on", "es"), "Giro hacia la aversión al riesgo");
  assert.equal(headline(RISK_OFF_MARKET, "risk_on", "en"), "Shift to risk aversion");
  assert.equal(headline(RISK_OFF_MARKET, "risk_off", "es"), "Se mantiene la aversión al riesgo");
  assert.equal(headline(RISK_ON_MARKET, "mixed", "en"), "Shift to risk appetite");
  assert.equal(headline(RISK_ON_MARKET, "risk_on", "en"), "Risk appetite holds");
  assert.equal(headline({}, "mixed", "es"), "Sin dirección clara");
  assert.equal(headline({}, "risk_on", "es"), "La lectura pasa a ser mixta");
  assert.equal(headline(RISK_ON_MARKET, null, "es"), "Apetito por el riesgo");
});

test("brief: counts agree in number in both languages", () => {
  const reading = read({}, { previousRegime: { key: "mixed", since: "2026-12-01", editions: 3 } });
  reading.agreement = { supportive: 1, defensive: 1, neutral: 1, total: 3, aligned: 1 };

  assert.ok(renderBrief(reading, "es").summary.endsWith(
    "Las señales están divididas: 1 apoya el apetito por el riesgo, 1 apunta a la cautela y 1 es neutral.",
  ));
  assert.ok(renderBrief(reading, "en").summary.endsWith(
    "The signals are split: 1 supports risk appetite, 1 points to caution and 1 is neutral.",
  ));

  reading.agreement = { supportive: 4, defensive: 2, neutral: 2, total: 8, aligned: 4 };
  assert.ok(renderBrief(reading, "es").summary.endsWith("4 apoyan el apetito por el riesgo, 2 apuntan a la cautela y 2 son neutrales."));
});

test("brief: it states the limits of the data instead of hiding them", () => {
  const live = renderBrief(read(RISK_ON_MARKET), "es");
  assert.deepEqual(live.caveats, [
    "El posicionamiento es semanal: refleja las posiciones del 1 de diciembre, que la CFTC publicó unos días después.",
    "El índice de estrés se publica con dos días hábiles de retraso; su último valor es del 7 de diciembre.",
  ]);

  const series = buildSeries(RISK_ON_MARKET);
  for (const key of FLOW_SERIES) {
    delete series[key];
  }
  const partial = buildReading({
    series,
    editionDate: "2026-12-10",
    generatedAt: "2026-12-10T00:00:00.000Z",
    origin: "reconstructed",
  });
  const text = renderBrief(partial, "en");

  assert.equal(text.caveats[0], "This edition was reconstructed afterwards, using only the data already published on that date.");
  assert.equal(text.caveats[1], "Partial reading: it uses 5 of 13 indicators because data from a source is missing.");
  // With no positioning data the text says nothing about flows.
  assert.equal(/futures markets/.test(text.summary), false);
  assert.equal(text.bullets.some((bullet) => /open interest/.test(bullet)), false);
  assert.equal(
    issueMessage(partial.issues[0], "es"),
    "Posiciones de operadores de la CFTC: no hay datos para calcular esta parte de la lectura.",
  );
});
