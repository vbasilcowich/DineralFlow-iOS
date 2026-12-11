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
- **Sin cuentas.** No hay registro ni inicio de sesión, y la app no pide ningún dato personal.
- **Sin anuncios.** El ingreso viene de una suscripción de Apple (mensual o anual), gestionada con
  RevenueCat.

| | Gratis | Premium |
| --- | --- | --- |
| Lectura del día, sus claves y las fuentes | ✓ | ✓ |
| Archivo de los últimos 7 días | ✓ | ✓ |
| Detalle por indicador: componentes del estrés, cuadro completo de tipos, los ocho mercados de futuros y el desglose de señales | | ✓ |
| Archivo de 30 y 90 días | | ✓ |

El bloqueo de Premium está en la app. La API es pública y devuelve la lectura completa a cualquiera
que la consulte.

## Requisitos

- macOS con Xcode y su licencia aceptada (`sudo xcodebuild -license`).
- CocoaPods 1.15 o posterior (`pod --version` debe responder sin errores).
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
npm run prebuild:ios   # genera ios/; repítelo al cambiar app.json o una dependencia nativa
npm run ios            # compila y abre el simulador
```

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

## Antes de TestFlight

- Sustituir el icono y la imagen de arranque de `assets/images`, que siguen siendo los de la
  plantilla de Expo.
- Revisar los textos legales de [lib/copy.ts](lib/copy.ts) (términos, privacidad, fuentes y aviso
  financiero) y publicarlos también en una dirección web: App Store Connect pide el enlace a la
  política de privacidad y a las condiciones de uso.
- Rellenar la ficha de privacidad de la App Store con lo que recoge RevenueCat según su
  documentación.
- Configurar RevenueCat con la clave real y probar compra, prueba gratis, restauración y
  cancelación con un usuario de pruebas.
- Declarar el uso de cifrado (`ios.config.usesNonExemptEncryption` en `app.json`) para que TestFlight
  no lo pregunte en cada subida.
- Probar en un iPhone y en un iPad, en español y en inglés, también en Split View.

## Estructura

```text
app/                 pantallas: lectura (index), método, Premium y textos legales
components/reading/  tarjetas de la lectura: régimen, claves, estrés, tipos, posicionamiento, señales, fuentes
components/          archivo, barra inferior, marco de pantalla y piezas comunes
hooks/               carga de la lectura y del archivo, y estado de la suscripción
lib/                 cliente de la API, caché, formato, textos, idioma y facturación
__tests__/           pruebas y lecturas reales capturadas
backend-cloudflare/  Worker, reglas de cálculo, migraciones y carga inicial
```

Mapa de archivos por tema: [docs/ai_lookup.md](docs/ai_lookup.md).

Los documentos de [docs/archive](docs/archive) describen el diseño anterior (cuentas, anuncios, datos
de demostración) y se conservan solo como referencia.
