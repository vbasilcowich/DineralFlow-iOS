import legal from "../../shared/legal.json" with { type: "json" };

import { DISCLAIMER, formatFullDate } from "./brief.mjs";
import { SUPPORTED_LANGUAGES } from "./catalog.mjs";

// The public web pages that go with the app: the ones App Store Connect asks
// for (privacy policy, terms of use and a support page) and a front page.
//
// The legal texts are the ones the app shows, read from shared/legal.json, so
// the two can never say different things. The pages are plain HTML with no
// script, no cookie and nothing loaded from anywhere else.

const DEFAULT_LANGUAGE = "en";
const LEGAL_PAGES = {
  "/privacy": "privacy",
  "/terms": "terms",
  "/disclaimer": "disclaimer",
  "/sources": "sources",
};

export const PAGE_PATHS = ["/", "/support", ...Object.keys(LEGAL_PAGES)];

const SITE = {
  en: {
    other: { lang: "es", label: "Español" },
    nav: { support: "Help", privacy: "Privacy", terms: "Terms" },
    home: {
      title: "DineralFlow",
      lead: "One reading a day of the mood of the markets, for iPhone and iPad.",
      points: [
        "Built only from public data released by official bodies of the United States: the Office of Financial Research, the Treasury and the CFTC.",
        "Explained in plain words, in English and Spanish.",
        "No accounts and no advertising. The daily reading is free; Premium adds more detail.",
        "It describes what the data shows. It does not predict prices and it is not investment advice.",
      ],
      store: "View on the App Store",
    },
    support: {
      title: "Help and contact",
      lead: "DineralFlow is an app for iPhone and iPad that publishes one reading a day of the mood of the markets, built only from official public data.",
      questions: [
        {
          q: "When does the reading change?",
          a: "At most once a day. A new edition is published when one of the sources has newer data, which happens on most working days. Official data arrives a few days late, and each edition shows the date of the latest data from every source.",
        },
        {
          q: "What does Premium add, and how do I subscribe?",
          a: "Premium adds the full detail of rates, futures markets and signals, and the 30- and 90-day archive. You subscribe on the Premium screen of the app. The purchase is handled by the App Store with your Apple account.",
        },
        {
          q: "How do I cancel or ask for a refund?",
          a: "Apple manages the subscription. To cancel it, open Settings on your iPhone or iPad, tap your name and then Subscriptions. Refunds are requested from Apple at reportaproblem.apple.com.",
        },
        {
          q: "I have a new device, or I reinstalled the app",
          a: "Open the Premium screen and tap “Restore purchases”. There is no account to sign in to: the subscription belongs to your Apple account.",
        },
        {
          q: "The app says it could not update",
          a: "Check your connection and pull the screen down to try again. Meanwhile the app keeps showing the last reading it received, and says so.",
        },
        {
          q: "Is this investment advice?",
          a: "No. The reading describes what public data shows. It does not predict prices and it is not a recommendation to buy or sell anything.",
        },
      ],
      contactTitle: "Contact",
      contact: "For anything else, write to",
    },
    footer: {
      contact: "Contact:",
      noCookies: "This site uses no cookies and loads nothing from third parties.",
    },
    updated: (date) => `Last updated: ${date}`,
  },
  es: {
    other: { lang: "en", label: "English" },
    nav: { support: "Ayuda", privacy: "Privacidad", terms: "Términos" },
    home: {
      title: "DineralFlow",
      lead: "Una lectura al día del ánimo de los mercados, para iPhone y iPad.",
      points: [
        "Hecha solo con datos públicos de organismos oficiales de Estados Unidos: la Office of Financial Research, el Tesoro y la CFTC.",
        "Explicada con palabras sencillas, en español y en inglés.",
        "Sin cuentas y sin publicidad. La lectura diaria es gratis; Premium añade más detalle.",
        "Describe lo que muestran los datos. No predice precios ni es asesoramiento de inversión.",
      ],
      store: "Ver en la App Store",
    },
    support: {
      title: "Ayuda y contacto",
      lead: "DineralFlow es una app para iPhone y iPad que publica una lectura al día del ánimo de los mercados, hecha solo con datos públicos oficiales.",
      questions: [
        {
          q: "¿Cuándo cambia la lectura?",
          a: "Como mucho, una vez al día. Se publica una edición nueva cuando alguna fuente tiene datos más recientes, lo que ocurre la mayoría de los días laborables. Los datos oficiales llegan con unos días de retraso, y cada edición muestra la fecha del último dato de cada fuente.",
        },
        {
          q: "¿Qué añade Premium y cómo me suscribo?",
          a: "Premium añade el detalle completo de los tipos, los mercados de futuros y las señales, y el archivo de 30 y 90 días. La suscripción se hace en la pantalla Premium de la app. La compra la gestiona la App Store con tu cuenta de Apple.",
        },
        {
          q: "¿Cómo cancelo o pido un reembolso?",
          a: "La suscripción la gestiona Apple. Para cancelarla, abre Ajustes en tu iPhone o iPad, pulsa tu nombre y después Suscripciones. Los reembolsos se piden a Apple en reportaproblem.apple.com.",
        },
        {
          q: "He cambiado de dispositivo o he vuelto a instalar la app",
          a: "Abre la pantalla Premium y pulsa «Restaurar compras». No hay ninguna cuenta en la que entrar: la suscripción va unida a tu cuenta de Apple.",
        },
        {
          q: "La app dice que no ha podido actualizarse",
          a: "Comprueba la conexión y desliza la pantalla hacia abajo para volver a intentarlo. Mientras tanto, la app sigue mostrando la última lectura que recibió, y lo indica.",
        },
        {
          q: "¿Es asesoramiento de inversión?",
          a: "No. La lectura describe lo que muestran los datos públicos. No predice precios ni es una recomendación de comprar ni de vender nada.",
        },
      ],
      contactTitle: "Contacto",
      contact: "Para cualquier otra cosa, escribe a",
    },
    footer: {
      contact: "Contacto:",
      noCookies: "Este sitio no usa cookies ni carga nada de terceros.",
    },
    updated: (date) => `Última actualización: ${date}`,
  },
};

const STYLE = `
:root{color-scheme:light dark;--bg:#F4F1EB;--panel:#FFFFFF;--text:#1F2A3A;--soft:#566173;--line:#E0DACE;--accent:#256B52}
@media (prefers-color-scheme:dark){:root{--bg:#131920;--panel:#1B232D;--text:#EDF1F5;--soft:#A7B2C0;--line:#2C3642;--accent:#7FD1AE}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--accent)}
.wrap{max-width:720px;margin:0 auto;padding:24px 20px 48px}
header{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 20px;padding:0 4px 20px}
.brand{font-weight:800;font-size:20px;color:var(--text);text-decoration:none;letter-spacing:-.01em}
nav{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:15px}
nav a{font-weight:600;text-decoration:none}
nav a[aria-current]{color:var(--text)}
main{background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:28px 24px}
h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;margin:0 0 14px}
h2{font-size:18px;line-height:1.3;margin:26px 0 6px}
p{margin:0 0 14px}
.lead{font-size:19px}
ul{margin:0 0 14px;padding-left:22px}
li{margin:0 0 10px}
.button{display:inline-block;margin:6px 0 4px;padding:12px 20px;border-radius:14px;background:var(--accent);color:var(--panel);font-weight:700;text-decoration:none}
.meta{color:var(--soft);font-size:14.5px;margin:22px 0 0}
footer{color:var(--soft);font-size:14.5px;padding:22px 4px 0}
footer p{margin:0 0 8px}
`.trim();

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

// What the pages take from the Worker's variables. A value that is not what
// it should be is left out instead of being printed.
export function siteConfig(env = {}) {
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const email = text(env.SUPPORT_EMAIL);
  const store = text(env.APP_STORE_URL);

  return {
    supportEmail: /^[^\s@<>"'&]+@[^\s@<>"'&]+\.[^\s@<>"'&]+$/.test(email) ? email : null,
    appStoreUrl: /^https:\/\/apps\.apple\.com\/[^\s<>"']+$/.test(store) ? store : null,
  };
}

// The language asked for in the address, then the first one the browser
// prefers that the pages are written in, then English.
export function pageLanguage(request, url) {
  const asked = (url.searchParams.get("lang") ?? "").toLowerCase().slice(0, 2);
  if (SUPPORTED_LANGUAGES.includes(asked)) {
    return asked;
  }

  const preferred = (request.headers.get("accept-language") ?? "")
    .split(",")
    .map((part, position) => {
      const [tag, ...parameters] = part.trim().split(";");
      const quality = parameters.map((parameter) => parameter.trim()).find((parameter) => parameter.startsWith("q="));
      const weight = quality ? Number.parseFloat(quality.slice(2)) : 1;
      return { lang: tag.trim().toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, position };
    })
    .filter((item) => item.weight > 0 && SUPPORTED_LANGUAGES.includes(item.lang))
    .sort((a, b) => b.weight - a.weight || a.position - b.position);

  return preferred[0]?.lang ?? DEFAULT_LANGUAGE;
}

const link = (path, lang, label, attributes = "") =>
  `<a href="${path}?lang=${lang}"${attributes}>${escapeHtml(label)}</a>`;

const mailLink = (email) => `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;

function legalMain(document, lang) {
  const text = legal[lang][document];
  const links = (text.links ?? [])
    .map((item) => `<p><a href="${escapeHtml(item.url)}" rel="noopener">${escapeHtml(item.label)}</a></p>`)
    .join("");

  return {
    title: text.title,
    main: [
      `<h1>${escapeHtml(text.title)}</h1>`,
      `<p class="lead">${escapeHtml(text.body)}</p>`,
      `<ul>${text.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>`,
      links,
      `<p class="meta">${escapeHtml(SITE[lang].updated(formatFullDate(legal.updated, lang)))}</p>`,
    ].join(""),
  };
}

function supportMain(lang, site) {
  const text = SITE[lang].support;
  const questions = text.questions
    .map((item) => `<h2>${escapeHtml(item.q)}</h2><p>${escapeHtml(item.a)}</p>`)
    .join("");
  const contact = site.supportEmail
    ? `<h2>${escapeHtml(text.contactTitle)}</h2><p>${escapeHtml(text.contact)} ${mailLink(site.supportEmail)}.</p>`
    : "";

  return {
    title: text.title,
    main: `<h1>${escapeHtml(text.title)}</h1><p class="lead">${escapeHtml(text.lead)}</p>${questions}${contact}`,
  };
}

function homeMain(lang, site) {
  const text = SITE[lang].home;
  const store = site.appStoreUrl
    ? `<p><a class="button" href="${escapeHtml(site.appStoreUrl)}" rel="noopener">${escapeHtml(text.store)}</a></p>`
    : "";

  return {
    title: null,
    main: [
      `<h1>${escapeHtml(text.title)}</h1>`,
      `<p class="lead">${escapeHtml(text.lead)}</p>`,
      `<ul>${text.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>`,
      store,
    ].join(""),
  };
}

function htmlDocument({ path, lang, title, main, site }) {
  const text = SITE[lang];
  const current = (target) => (target === path ? ' aria-current="page"' : "");
  const nav = ["support", "privacy", "terms"]
    .map((key) => link(`/${key}`, lang, text.nav[key], current(`/${key}`)))
    .concat(link(path, text.other.lang, text.other.label, ` hreflang="${text.other.lang}" lang="${text.other.lang}"`))
    .join("");
  const footer = [
    `<p>${link("/disclaimer", lang, legal[lang].disclaimer.title)} · ${link("/sources", lang, legal[lang].sources.title)}</p>`,
    `<p>${escapeHtml(DISCLAIMER[lang])}</p>`,
    site.supportEmail ? `<p>${escapeHtml(text.footer.contact)} ${mailLink(site.supportEmail)}</p>` : "",
    `<p>${escapeHtml(text.footer.noCookies)}</p>`,
  ].join("");

  return [
    "<!doctype html>",
    `<html lang="${lang}">`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title ? `${title} · DineralFlow` : "DineralFlow")}</title>`,
    `<meta name="description" content="${escapeHtml(text.home.lead)}">`,
    `<style>${STYLE}</style>`,
    "</head>",
    "<body>",
    '<div class="wrap">',
    `<header>${link("/", lang, "DineralFlow", ' class="brand"')}<nav>${nav}</nav></header>`,
    `<main>${main}</main>`,
    `<footer>${footer}</footer>`,
    "</div>",
    "</body>",
    "</html>",
  ].join("\n");
}

// One of the public pages, as a complete HTML answer.
export function page(path, request, url, site = siteConfig()) {
  const lang = pageLanguage(request, url);
  const content = LEGAL_PAGES[path]
    ? legalMain(LEGAL_PAGES[path], lang)
    : path === "/support"
      ? supportMain(lang, site)
      : homeMain(lang, site);

  return new Response(htmlDocument({ path, lang, site, ...content }), {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-language": lang,
      // Without `lang` in the address, the answer depends on the browser.
      vary: "accept-language",
      "cache-control": "public, max-age=3600",
      "content-security-policy":
        "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
    },
  });
}
