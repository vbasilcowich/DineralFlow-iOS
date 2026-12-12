# DineralFlow

Una lectura diaria del régimen del mercado —apetito por el riesgo, lectura mixta o aversión al
riesgo— para iPhone y iPad. Se construye solo con datos públicos de organismos oficiales y describe
lo que muestran esos datos; no predice precios ni da consejos.

## Cómo funciona

- **Backend** ([backend-cloudflare](backend-cloudflare)): un Worker de Cloudflare lee cada seis horas
  el índice de estrés financiero de la OFR, las curvas de tipos del Tesoro de EE. UU. y el informe
  de posicionamiento de la CFTC. Compara cada cifra con sus tres últimos años, calcula ocho señales
  y un régimen, y publica como mucho una edición al día, que ya no cambia. Las reglas están en su
  [README](backend-cloudflare/README.md).
- **App** (Expo SDK 54, React Native 0.81, Expo Router, TypeScript): pide la última edición y el
  archivo, y los muestra. Las etiquetas de los datos y las frases que describen la lectura las
  escribe el servidor en español e inglés; la app solo da formato a cifras y fechas.
- **Sin cuentas.** No hay registro ni inicio de sesión, y la app no pide ningún dato personal. El
  Worker tampoco guarda ningún registro de las peticiones que recibe.
- **Sin anuncios.** El ingreso viene de una suscripción de Apple (mensual o anual), gestionada con
  RevenueCat.

| | Gratis | Premium |
| --- | --- | --- |
| Lectura del día, sus claves, las novedades y las fuentes | ✓ | ✓ |
| Explicación en lenguaje llano de cada tarjeta | ✓ | ✓ |
| Detalle del estrés financiero (componentes y regiones), como muestra de Premium | ✓ | ✓ |
| Archivo de los últimos 7 días | ✓ | ✓ |
| Detalle del resto de indicadores: cuadro completo de tipos, los ocho mercados de futuros y el desglose de señales | | ✓ |
| Archivo de 30 y 90 días | | ✓ |

El bloqueo de Premium está en la app. La API es pública y devuelve la lectura completa a cualquiera
que la consulte.

## Pensada para quien no es experto

- La primera vez, tres pantallas explican qué es la lectura, cómo leerla y qué no es. Se pueden
  volver a ver desde «Método».
- El régimen lleva una frase llana, y cada tarjeta, una nota «¿Qué significa?» que se despliega.
- «Novedades» dice qué ha cambiado desde la edición anterior y cuándo se espera la siguiente; cada
  fuente indica cuándo debería llegar su próximo dato.
- La lectura se puede compartir como texto, siempre con el aviso de que no es asesoramiento.
- Cuando alguien ha abierto una lectura en cinco días distintos, la app pide una valoración en la
  App Store, y no vuelve a pedirla hasta cuatro meses después.

## Requisitos

- macOS con Xcode y su licencia aceptada (`sudo xcodebuild -license`). Probado con Xcode 27.2.
- Ruby con Bundler, que ya trae macOS. CocoaPods se instala dentro del repo con `bundle install`
  (queda en `vendor/bundle`); no hace falta tenerlo instalado en el sistema.
- Node 20 o posterior.

La app es solo para iOS y iPadOS. No tiene versión web ni Android.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local

# Backend en local
npm --prefix backend-cloudflare install
npm run backend:cf:migrate:local
npm --prefix backend-cloudflare run backfill:local   # reconstruye unas 85 ediciones con datos públicos
npm run backend:cf:dev                               # http://127.0.0.1:8787

# App
bundle install         # una vez: instala CocoaPods dentro del repo
npm run prebuild:ios   # genera ios/; repítelo al cambiar app.json o una dependencia nativa
npm run ios            # compila y abre el simulador
```

Las órdenes de Expo encuentran el `Gemfile` y ejecutan `bundle exec pod install` por su cuenta.
`npm run doctor` mira en cambio el CocoaPods instalado en el sistema, así que puede avisar de él
aunque la app compile.

En un iPhone o iPad físico, `127.0.0.1` es el propio dispositivo: pon en `EXPO_PUBLIC_API_BASE_URL`
la dirección del Mac en la red local (por ejemplo `http://192.168.1.20:8787`) y arranca el backend
con `npx wrangler dev --test-scheduled --ip 0.0.0.0` desde `backend-cloudflare`.

## Configuración

Todo va en `.env.local` (no se sube al repositorio). La plantilla es [.env.example](.env.example).

| Variable | Para qué |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | Dirección del Worker. Sin ella, `http://127.0.0.1:8787`. |
| `EXPO_PUBLIC_BILLING_PROVIDER` | `mock` (desarrollo) o `revenuecat`. |
| `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS` | Clave pública de iOS del proyecto de RevenueCat. |
| `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT_ID` | Identificador del derecho que da acceso a Premium (`premium`). |
| `EXPO_PUBLIC_REVENUECAT_OFFERING_ID` | Opcional. Sin ella se usa la oferta marcada como actual en RevenueCat. |

## Suscripción

- **`mock`** solo funciona en compilaciones de desarrollo. Muestra precios de ejemplo marcados como
  tales, no cobra nada y permite volver al plan gratis desde la propia pantalla. Una compilación de
  distribución que conserve `mock` no vende nada y no desbloquea nada.
- **`revenuecat`** necesita una compilación nativa (no funciona en Expo Go). Pasos en RevenueCat y
  App Store Connect:
  1. Crea dos suscripciones de renovación automática en el mismo grupo: una mensual y una anual. Si
     quieres periodo de prueba, añádelo como oferta introductoria gratuita.
  2. En RevenueCat, crea el derecho `premium` y asócialo a los dos productos.
  3. Crea una oferta con los paquetes mensual y anual estándar y márcala como actual.
  4. Copia la clave pública de iOS en `EXPO_PUBLIC_REVENUECAT_API_KEY_IOS`.

  La clave de la Test Store de RevenueCat sirve para desarrollo; una compilación para TestFlight o la
  App Store debe llevar la clave real de iOS.
- La pantalla de Premium muestra los precios tal como los da la App Store para la tienda del
  cliente, y solo anuncia la prueba gratis cuando la tienda confirma que ese cliente puede usarla.
- La app se identifica ante RevenueCat de forma anónima. «Restaurar compras» recupera la suscripción
  en otro dispositivo con la misma cuenta de Apple.

## Comprobaciones

```bash
npm run typecheck          # TypeScript
npm run lint               # ESLint
npm test                   # pruebas de la app (Jest)
npm run backend:cf:test    # pruebas del Worker (node --test)
npm run doctor             # configuración de Expo y versiones

# La app contra un Worker en marcha, en vez de contra las lecturas guardadas en __tests__/fixtures
DINERALFLOW_LIVE_API=http://127.0.0.1:8787 npm run test:live
```

Las lecturas de `__tests__/fixtures` son respuestas reales del Worker, capturadas con las fuentes
públicas en vivo. Si cambia el contrato, vuelve a capturarlas.

## Despliegue

El Worker y la app cambian de contrato a la vez (`schema_version: "reading.v2"`): una app anterior no
entiende la respuesta nueva, y esta app rechaza la de un Worker anterior con un aviso de
actualización.

```bash
cd backend-cloudflare
npm run db:migrate:remote   # añade tablas; no borra nada
npm run backfill:remote     # carga el histórico público y reconstruye las ediciones pasadas
npm run deploy
```

Después, compila la app con `EXPO_PUBLIC_API_BASE_URL` apuntando al Worker desplegado.

El mismo Worker sirve las páginas web que pide App Store Connect: `/support` (ayuda y contacto),
`/privacy` y `/terms`. Para que muestren una dirección de contacto, define `SUPPORT_EMAIL` en
`wrangler.toml` o en el panel de Cloudflare. La app enlaza a `/support` desde la lectura y desde la
pantalla de Premium.

## Antes de TestFlight

La ficha completa para App Store Connect (textos en los dos idiomas, suscripciones, respuestas de
privacidad y notas para la revisión) está en [docs/app-store.md](docs/app-store.md).

- Desplegar el Worker y definir `SUPPORT_EMAIL`: la revisión de Apple pide una forma de contacto en
  la página de soporte.
- Revisar los textos legales de [shared/legal.json](shared/legal.json) (términos, privacidad, fuentes
  y aviso financiero), que son los que muestran la app y las páginas web. Lo ideal es que los vea
  un profesional.
- Decidir si el icono se queda. El de `assets/images` es una propuesta que dibuja
  [scripts/make-icon.mjs](scripts/make-icon.mjs): se cambia editando sus colores y medidas y
  ejecutando `npm run icon`.
- Configurar RevenueCat con la clave real y probar compra, prueba gratis, restauración y
  cancelación con un usuario de pruebas.
- Cuando la app tenga página en la tienda, añadir `ios.appStoreUrl` en `app.json`: así el texto que
  se comparte desde la app lleva el enlace.
- Probar en un iPhone y en un iPad físicos, en español y en inglés, también en Split View y con
  VoiceOver. En simulador (iPhone 17 Pro e iPad Pro de 13 pulgadas) ya está recorrida entera.

`app.json` ya declara que la app solo usa el cifrado del sistema (`usesNonExemptEncryption: false`),
para que TestFlight no lo pregunte en cada subida.

## Estructura

```text
app/                 pantallas: lectura (index), método, Premium y textos legales
components/reading/  tarjetas de la lectura: régimen, novedades, claves, estrés, tipos, posicionamiento, señales, fuentes
components/          archivo, barra inferior, introducción, marco de pantalla y piezas comunes
hooks/               carga de la lectura y del archivo, estado de la suscripción y petición de valoración
lib/                 cliente de la API, caché, formato, textos, idioma, facturación, compartir y enlaces
shared/              textos legales, que usan tanto la app como el Worker
scripts/             generador del icono y de la imagen de arranque
plugins/             ajuste del proyecto nativo que se genera, para que compile con Xcode 27
store/               capturas para la App Store, en español e inglés, de iPhone y de iPad
__tests__/           pruebas y lecturas reales capturadas
backend-cloudflare/  Worker, reglas de cálculo, páginas públicas, migraciones y carga inicial
docs/                ficha de la App Store y mapa de archivos
```

Mapa de archivos por tema: [docs/ai_lookup.md](docs/ai_lookup.md).

Los documentos de [docs/archive](docs/archive) describen el diseño anterior (cuentas, anuncios, datos
de demostración) y se conservan solo como referencia.
