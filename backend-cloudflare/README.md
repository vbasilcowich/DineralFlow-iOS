# DineralFlow: backend en Cloudflare

Un Worker con una base D1 que hace tres cosas:

1. Una tarea programada lee tres fuentes públicas y publica como mucho **una edición al día**.
2. Una API de solo lectura sirve la última edición y el archivo de ediciones a la app de iOS.
3. Sirve las páginas web que acompañan a la app: ayuda, política de privacidad y términos.

No hay cuentas de usuario, ni datos de demostración, ni proveedores de datos de pago. No usa ninguna
dependencia en ejecución; `wrangler` es la única dependencia de desarrollo.

## Fuentes

| Fuente | Qué aporta | Cadencia |
| --- | --- | --- |
| [OFR Financial Stress Index](https://www.financialresearch.gov/financial-stress-index/) | Índice de estrés, sus cinco componentes y tres regiones | Diaria, con dos días hábiles de retraso |
| [Curva de tipos del Tesoro de EE. UU.](https://home.treasury.gov/resource-center/data-chart-center/interest-rates) | Bono a 2 y 10 años, y 10 años real | Diaria |
| [CFTC Commitments of Traders](https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm) | Posición neta de los fondos en ocho mercados de futuros | Semanal (datos del martes, publicados el viernes) |

Cada serie viene del organismo que la publica. El catálogo completo está en `src/catalog.mjs`.

## Cómo se calcula una lectura

Todas las reglas están en `src/engine.mjs`.

- Cada valor se compara con **sus propios tres últimos años** (percentil), así que ninguna serie
  necesita una escala ajustada a mano.
- Cada señal va de -100 a +100; positivo significa que apoya el apetito por el riesgo. Hay dos señales
  de estrés (nivel y tendencia) y seis de posicionamiento (tres activos de riesgo y tres defensivos).
  El petróleo y bitcoin se muestran, pero no entran en la puntuación.
- El índice de estrés se lee como media de cinco días, porque su valor diario salta mucho.
- La puntuación es la media de la señal de estrés y la de flujos. El régimen tiene memoria: hace falta
  pasar de ±25 para entrar en apetito o aversión, y volver dentro de ±10 para salir. Sobre tres años
  de datos reales eso deja unos 17 cambios de régimen al año; sin memoria ni media eran unos 42.
- No hay un porcentaje de "confianza". La lectura dice cuántos indicadores usa (cobertura) y cuántas
  señales apuntan en la misma dirección.

El texto en español e inglés sale de plantillas (`src/brief.mjs`): cada cifra de una frase se toma de
la lectura, y se guarda junto a la edición.

## Ediciones

- El cron se ejecuta cada seis horas. Una ejecución publica solo si alguna fuente tiene datos más
  nuevos que los de la última edición y la edición de hoy (UTC) todavía no existe.
- Una edición publicada **no se reescribe nunca**. El histórico de la app se lee de ese mismo archivo,
  así que no puede contradecir a la pantalla principal.
- Si una fuente falla, la ejecución espera a la siguiente; la última del día (18:00 UTC) publica con
  los datos guardados y lo indica en la lectura.
- Las ediciones reconstruidas por la carga inicial llevan `origin: "reconstructed"` y la app lo dice.

## API

Todo es `GET` y público.

| Ruta | Respuesta |
| --- | --- |
| `/health` | Última edición y resultado de la última ejecución programada |
| `/api/dashboard/snapshot?lang=es\|en` | Última edición: cifras, etiquetas y texto en el idioma pedido |
| `/api/dashboard/history?window=7d\|30d\|90d&lang=es\|en` | Resumen de cada edición de la ventana |

Sin ninguna edición publicada, `snapshot` responde `503 reading_not_available`.

Además de las cifras y de las frases que las describen, la lectura lleva tres ayudas para quien no
es experto:

| Campo | Qué dice | Cuándo se calcula |
| --- | --- | --- |
| `regime.meaning` | Una frase llana sobre lo que significa el régimen | Al servir la lectura |
| `change` | Qué ha cambiado desde la edición anterior: variación de la puntuación, señales que cambian de sentido y fuentes con datos nuevos, con el resumen ya redactado | Las cifras, al publicar (se guardan con la edición); las frases, al servirla |
| `next_edition`, `sources[].next_expected` | Qué edición debería traer datos nuevos, en conjunto y de cada fuente | Al servir la lectura |

`change` es `null` en la primera edición y en las que se guardaron antes de que existiera el bloque.
Las fechas previstas salen del calendario habitual de cada fuente (`publicationCutoffs` en
`src/engine.mjs`) y no tienen en cuenta los festivos de EE. UU.: son una previsión, no un compromiso.
Los tres campos son añadidos opcionales de `reading.v2`; una app que no los conozca los ignora.

## Páginas públicas

App Store Connect pide una dirección web para la política de privacidad y otra de soporte. Las sirve
este mismo Worker, en español e inglés (`?lang=es|en`; sin el parámetro, el idioma del navegador):

| Ruta | Página |
| --- | --- |
| `/` | Portada |
| `/support` | Ayuda y contacto: preguntas habituales y cómo escribirnos |
| `/privacy` | Política de privacidad |
| `/terms` | Términos de uso |
| `/disclaimer`, `/sources` | Aviso financiero y fuentes |

Los textos legales son los mismos que muestra la app: los dos los leen de `shared/legal.json`, en la
raíz del repositorio, así que no pueden decir cosas distintas. Al cambiarlos, cambia también su
fecha (`updated`).

Las páginas son HTML sin scripts, sin cookies y sin nada cargado de otro sitio. Admiten dos
variables opcionales, en `[vars]` de `wrangler.toml` o en el panel de Cloudflare:

| Variable | Para qué |
| --- | --- |
| `SUPPORT_EMAIL` | Dirección de contacto, en `/support` y al pie de todas las páginas. La revisión de la App Store pide una forma de contacto en la página de soporte. |
| `APP_STORE_URL` | Enlace a la ficha de la app, en la portada. |

Las dos acaban en una página pública. Un valor que no sea una dirección de correo, o una dirección
de `apps.apple.com`, se ignora.

## Registros

El Worker escribe una línea por cada ejecución programada (`edition_run`, con su resultado) y los
errores. No guarda ningún registro de las peticiones que responde: los registros de invocación de
Cloudflare están desactivados en `wrangler.toml` (`invocation_logs = false`), porque conservarían
durante días la dirección pedida y la IP de cada lector, y la política de privacidad dice que no se
guarda ningún registro de las peticiones. Una prueba impide activarlos por descuido.

## Puesta en marcha en local

```bash
cd backend-cloudflare
npm install
npm test
npm run db:migrate:local
npm run backfill:local      # descarga el histórico público y reconstruye unas 85 ediciones
npm run dev                 # http://127.0.0.1:8787
curl "http://127.0.0.1:8787/__scheduled?cron=0+*/6+*+*+*"   # ejecuta la tarea programada
```

`backfill:local` deja el SQL en `.backfill/seed.sql` (ignorado por git). Se puede repetir sin riesgo:
las observaciones se actualizan y una edición que ya existe no se sustituye.

## Despliegue

Los tres pasos escriben en producción; ejecútalos en este orden.

```bash
npm run db:migrate:remote   # añade las tablas observations y readings; no borra nada
npm run backfill:remote     # unas 14.000 filas de observaciones y unas 85 ediciones
npm run deploy
```

La app y el Worker cambian de contrato a la vez (`schema_version: "reading.v2"`): una compilación
anterior de la app no entiende la respuesta nueva.

### Límites del plan gratuito

- Una ejecución que publica hace 7 consultas a D1 (el límite es 50) y lee unas 3.500 filas.
- CPU: medido en un Mac, una ejecución que publica gasta unos 1,5 ms en caliente y unos 8 ms en frío;
  las rutas de lectura, menos de 0,5 ms. El plan gratuito permite 10 ms por invocación, con una
  tolerancia que Cloudflare no garantiza. Tras desplegar, mira el tiempo de CPU de la tarea
  programada en el panel de Cloudflare o con `npm run tail`. Si aparece `exceededCpu`, el cron lo
  reintenta seis horas después; si ocurre a menudo, la salida es Workers Paid (5 USD al mes).

### Limpieza opcional de lo anterior

La migración `0001` creó tablas de cuentas que el Worker ya no usa. `users` guarda correos y hashes
de contraseña de quien se registró en la beta: si ya no los necesitas, lo prudente es borrarlos.
Esto no se puede deshacer.

```bash
npx wrangler d1 execute dineralflow --remote --command "DROP TABLE IF EXISTS email_verifications; DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS entitlements; DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS paywall_config; DROP TABLE IF EXISTS webhook_events; DROP TABLE IF EXISTS snapshots; DROP TABLE IF EXISTS history_points;"
npx wrangler secret delete JWT_SECRET
npx wrangler secret delete RESEND_API_KEY
npx wrangler secret delete REVENUECAT_WEBHOOK_SECRET
```

## Estructura

```text
src/catalog.mjs        fuentes, series y mercados
src/sources/           lectores de OFR, Tesoro y CFTC
src/engine.mjs         reglas: señales, régimen, cobertura
src/brief.mjs          texto en español e inglés
src/present.mjs        forma de las respuestas de la API
src/pipeline.mjs       tarea programada
src/store.mjs          D1 y su equivalente en memoria para las pruebas
src/router.mjs         rutas
src/pages.mjs          páginas públicas: ayuda, privacidad, términos, aviso y fuentes
src/reconstruct.mjs    reconstrucción de ediciones pasadas
scripts/backfill.mjs   carga inicial
```
