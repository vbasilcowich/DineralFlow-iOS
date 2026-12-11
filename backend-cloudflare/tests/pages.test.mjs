import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { PAGE_PATHS, escapeHtml, siteConfig } from "../src/pages.mjs";
import { createHandler } from "../src/router.mjs";
import { MemoryStore } from "../src/store.mjs";

const legal = JSON.parse(readFileSync(new URL("../../shared/legal.json", import.meta.url), "utf8"));
const DOCUMENTS = ["privacy", "terms", "disclaimer", "sources"];

function site(env) {
  return createHandler(new MemoryStore(), { site: siteConfig(env) });
}

function get(app, path, headers = {}) {
  return app.fetch(new Request(`https://site.test${path}`, { headers }));
}

async function html(app, path, headers) {
  const response = await get(app, path, headers);
  assert.equal(response.status, 200, path);
  return response.text();
}

test("pages: every legal text of the app is served whole, in both languages", async () => {
  const app = site();

  for (const lang of ["en", "es"]) {
    for (const name of DOCUMENTS) {
      const text = legal[lang][name];
      const response = await get(app, `/${name}?lang=${lang}`);
      const body = await response.text();

      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
      assert.equal(response.headers.get("content-language"), lang);
      assert.ok(body.startsWith("<!doctype html>"));
      assert.ok(body.includes(`<html lang="${lang}">`));
      assert.ok(body.includes(`<title>${escapeHtml(text.title)} · DineralFlow</title>`));
      assert.ok(body.includes(`<h1>${escapeHtml(text.title)}</h1>`));
      assert.ok(body.includes(`<p class="lead">${escapeHtml(text.body)}</p>`));
      for (const point of text.points) {
        assert.ok(body.includes(`<li>${escapeHtml(point)}</li>`), point);
      }
      for (const link of text.links ?? []) {
        assert.ok(body.includes(`<a href="${link.url}" rel="noopener">${escapeHtml(link.label)}</a>`));
      }
    }
  }

  const updated = [await html(app, "/privacy?lang=es"), await html(app, "/privacy?lang=en")];
  assert.ok(updated[0].includes('<p class="meta">Última actualización: 11 de diciembre de 2026</p>'));
  assert.ok(updated[1].includes('<p class="meta">Last updated: December 11, 2026</p>'));
});

test("pages: the legal texts say the same things in both languages", () => {
  assert.match(legal.updated, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(Object.keys(legal.en), Object.keys(legal.es));
  assert.deepEqual(Object.keys(legal.en).sort(), [...DOCUMENTS].sort());

  for (const name of DOCUMENTS) {
    const [en, es] = [legal.en[name], legal.es[name]];
    assert.equal(en.points.length, es.points.length, name);
    assert.deepEqual((en.links ?? []).map((link) => link.url), (es.links ?? []).map((link) => link.url));
    for (const text of [en.title, en.body, ...en.points, es.title, es.body, ...es.points]) {
      assert.ok(text.trim().length > 0);
    }
    // Only web addresses are linked.
    for (const link of [...(en.links ?? []), ...(es.links ?? [])]) {
      assert.match(link.url, /^https:\/\//);
    }
  }

  // The policy names everyone who receives anything.
  for (const lang of ["en", "es"]) {
    const privacy = [legal[lang].privacy.body, ...legal[lang].privacy.points].join(" ");
    for (const party of ["Apple", "RevenueCat", "Cloudflare"]) {
      assert.ok(privacy.includes(party), `${lang}: ${party}`);
    }
  }
});

test("pages: the Worker keeps no record of requests, as the privacy policy says", () => {
  assert.match(legal.en.privacy.points[1], /we keep no record of the requests/);
  assert.match(legal.es.privacy.points[1], /no guardamos ningún registro de las peticiones/);

  // Cloudflare's invocation logs would store the address and the headers of
  // every request, the IP address among them, for days. They stay off.
  const config = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const logs = config.slice(config.indexOf("[observability.logs]")).split(/\n\s*\n/)[0];
  assert.match(logs, /^enabled = true$/m);
  assert.match(logs, /^invocation_logs = false$/m);

  // And nothing the Worker writes by itself is about a request or its sender.
  for (const file of ["index.mjs", "router.mjs", "pages.mjs", "pipeline.mjs"]) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
    for (const [line] of source.matchAll(/console\.\w+\([^\n]*/g)) {
      assert.doesNotMatch(line, /headers|request\.url|url\.search|cf-connecting-ip/, `${file}: ${line}`);
    }
  }
});

test("pages: the language comes from the address, then from the browser, then English", async () => {
  const app = site();
  const language = async (path, acceptLanguage) => {
    const response = await get(app, path, acceptLanguage ? { "accept-language": acceptLanguage } : {});
    return response.headers.get("content-language");
  };

  assert.equal(await language("/privacy"), "en");
  assert.equal(await language("/privacy?lang=es"), "es");
  assert.equal(await language("/privacy?lang=ES-es"), "es");
  assert.equal(await language("/privacy?lang=fr"), "en");
  assert.equal(await language("/privacy", "es-ES,es;q=0.9,en;q=0.8"), "es");
  assert.equal(await language("/privacy", "en-GB,en;q=0.9,es;q=0.8"), "en");
  assert.equal(await language("/privacy", "fr-FR,fr;q=0.9,es;q=0.5,en;q=0.4"), "es");
  assert.equal(await language("/privacy", "fr;q=0.9, en;q=0.2, es;q=0.7"), "es");
  // A language the browser refuses is not chosen, and Estonian is not Spanish.
  assert.equal(await language("/privacy", "es;q=0, en;q=0.1"), "en");
  assert.equal(await language("/privacy", "est, de"), "en");
  assert.equal(await language("/privacy", "nonsense;;q=x,,"), "en");
  // The address wins over the browser.
  assert.equal(await language("/privacy?lang=en", "es-ES"), "en");

  const response = await get(app, "/terms", { "accept-language": "es" });
  assert.equal(response.headers.get("vary"), "accept-language");
  assert.equal(response.headers.get("cache-control"), "public, max-age=3600");
});

test("pages: every page leads to the others and to itself in the other language", async () => {
  const app = site();

  for (const path of PAGE_PATHS) {
    const es = await html(app, `${path}?lang=es`);
    for (const target of ["/", "/support", "/privacy", "/terms", "/disclaimer", "/sources"]) {
      assert.ok(es.includes(`href="${target}?lang=es"`), `${path} -> ${target}`);
    }
    assert.ok(es.includes(`<a href="${path}?lang=en" hreflang="en" lang="en">English</a>`), path);

    const en = await html(app, `${path}?lang=en`);
    assert.ok(en.includes(`<a href="${path}?lang=es" hreflang="es" lang="es">Español</a>`), path);
  }

  // The page being read is marked in the menu.
  assert.ok((await html(app, "/privacy?lang=en")).includes('<a href="/privacy?lang=en" aria-current="page">Privacy</a>'));
  assert.ok(!(await html(app, "/terms?lang=en")).includes('<a href="/privacy?lang=en" aria-current="page">'));
  // A trailing slash is the same page.
  assert.ok((await html(app, "/support/?lang=es")).includes("<h1>Ayuda y contacto</h1>"));
});

test("pages: the support page answers the usual questions and gives a contact when one is set", async () => {
  const without = await html(site(), "/support?lang=en");
  assert.ok(without.includes("<h1>Help and contact</h1>"));
  assert.equal(without.match(/<h2>/g).length, 6);
  for (const text of ["Restore purchases", "Subscriptions", "reportaproblem.apple.com", "not a recommendation"]) {
    assert.ok(without.includes(text), text);
  }
  assert.ok(!without.includes("mailto:"));
  assert.ok(!without.includes("<h2>Contact</h2>"));

  const app = site({ SUPPORT_EMAIL: "  help@example.com " });
  const en = await html(app, "/support?lang=en");
  assert.ok(en.includes('<h2>Contact</h2><p>For anything else, write to <a href="mailto:help@example.com">help@example.com</a>.</p>'));
  const es = await html(app, "/support?lang=es");
  assert.ok(es.includes('<h2>Contacto</h2><p>Para cualquier otra cosa, escribe a <a href="mailto:help@example.com">help@example.com</a>.</p>'));
  for (const text of ["Restaurar compras", "Suscripciones", "reportaproblem.apple.com"]) {
    assert.ok(es.includes(text), text);
  }
  // The contact is at the foot of every page, the privacy policy included.
  assert.ok((await html(app, "/privacy?lang=es")).includes('<p>Contacto: <a href="mailto:help@example.com">help@example.com</a></p>'));
});

test("pages: a variable that is not what it should be is left out, never printed", async () => {
  for (const value of ['"><script>alert(1)</script>', "help@example.com<script>", "not an address", "a@b", "x@y.z onmouseover=1", 42, null]) {
    const app = site({ SUPPORT_EMAIL: value, APP_STORE_URL: value });
    for (const path of PAGE_PATHS) {
      const body = await html(app, `${path}?lang=en`);
      assert.ok(!body.includes("mailto:"), `${path}: ${value}`);
      assert.ok(!body.toLowerCase().includes("<script"), `${path}: ${value}`);
      assert.ok(!body.includes('class="button"'), `${path}: ${value}`);
    }
  }

  assert.deepEqual(siteConfig({}), { supportEmail: null, appStoreUrl: null });
  assert.deepEqual(siteConfig(undefined), { supportEmail: null, appStoreUrl: null });
});

test("pages: the front page links to the App Store only with an App Store address", async () => {
  const app = site({ APP_STORE_URL: "https://apps.apple.com/app/id0000000000" });
  const es = await html(app, "/?lang=es");
  assert.ok(es.includes("<title>DineralFlow</title>"));
  assert.ok(es.includes('<a class="button" href="https://apps.apple.com/app/id0000000000" rel="noopener">Ver en la App Store</a>'));
  assert.ok((await html(app, "/?lang=en")).includes(">View on the App Store</a>"));
  // Only there.
  assert.ok(!(await html(app, "/support?lang=en")).includes("apps.apple.com"));

  for (const address of ["http://apps.apple.com/app/id1", "https://example.com/app", "https://apps.apple.com.evil.test/app", "javascript:alert(1)"]) {
    const body = await html(site({ APP_STORE_URL: address }), "/?lang=en");
    assert.ok(!body.includes('class="button"'), address);
  }
});

test("pages: nothing is loaded, run or stored by the browser", async () => {
  const app = site({ SUPPORT_EMAIL: "help@example.com", APP_STORE_URL: "https://apps.apple.com/app/id0000000000" });

  for (const path of PAGE_PATHS) {
    const response = await get(app, `${path}?lang=es`);
    const body = await response.text();

    assert.equal(
      response.headers.get("content-security-policy"),
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("set-cookie"), null);
    assert.doesNotMatch(body, /<script|<img|<link|<iframe|<form|\ssrc=|\son[a-z]+=|@import|url\(/i);
    // Every address on the page is one of ours, a mail address or a known web page.
    for (const [, address] of body.matchAll(/href="([^"]*)"/g)) {
      assert.match(address, /^(\/[a-z]*\?lang=(es|en)|mailto:help@example\.com|https:\/\/(apps|www)\.apple\.com\/[^"]*)$/, address);
    }
  }
});

test("pages: anything else is still not found, and nothing can be sent to a page", async () => {
  const app = site();

  for (const path of ["/privacy.html", "/legal", "/support/contact", "/es/privacy", "/admin"]) {
    const response = await get(app, path);
    assert.equal(response.status, 404, path);
    assert.deepEqual(await response.json(), { detail: "not_found" });
  }

  const posted = await app.fetch(new Request("https://site.test/support", { method: "POST", body: "x" }));
  assert.equal(posted.status, 405);
  assert.deepEqual(await posted.json(), { detail: "method_not_allowed" });

  // The API is where it was.
  const health = await get(app, "/health");
  assert.equal(health.headers.get("content-type"), "application/json; charset=utf-8");
});
