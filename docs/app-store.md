# Ficha de la App Store

Textos y respuestas para dar de alta DineralFlow en App Store Connect, en inglés y en español. Es una
propuesta: cámbiala a tu gusto. Los bloques marcados con `field:` los comprueba una prueba
(`__tests__/store-listing.test.ts`), que falla si un texto supera el límite de Apple, si falta en uno
de los dos idiomas o si rompe alguna de las reglas que se indican abajo.

Antes de pegar nada, sustituye `{{DOMINIO}}` por la dirección del Worker desplegado (por ejemplo
`api.tudominio.com`). Las páginas `/support` y `/privacy` las sirve el propio Worker; ver
[backend-cloudflare/README.md](../backend-cloudflare/README.md).

## Idiomas

- Idioma principal: **inglés (EE. UU.)**. Es el que ven las tiendas que no tienen traducción propia.
- Traducciones: **español (España)** y **español (México)**, con el mismo texto. La de México es la
  que ven casi todas las tiendas de Hispanoamérica.

## Nombre y subtítulo

Hasta 30 caracteres cada uno. Son los dos campos que más pesan en las búsquedas, así que llevan las
palabras por las que conviene aparecer. Si prefieres un nombre corto, `DineralFlow` a secas también
vale.

<!-- field: name.en | max: 30 -->
```text
DineralFlow: Market Sentiment
```

<!-- field: name.es | max: 30 -->
```text
DineralFlow: pulso del mercado
```

<!-- field: subtitle.en | max: 30 -->
```text
Risk appetite or risk aversion
```

<!-- field: subtitle.es | max: 30 -->
```text
Apetito o aversión al riesgo
```

## Texto promocional

Hasta 170 caracteres. Sale encima de la descripción y se puede cambiar sin enviar una versión nueva.
No cuenta para las búsquedas.

<!-- field: promo.en | max: 170 -->
```text
One reading a day of the mood of the markets, built only from official US public data and explained in plain words. No account, no ads. Not investment advice.
```

<!-- field: promo.es | max: 170 -->
```text
Una lectura al día del ánimo de los mercados, hecha solo con datos públicos oficiales de EE. UU. y explicada con palabras sencillas. Sin cuenta ni anuncios.
```

## Palabras clave

Hasta 100 bytes (una letra con tilde ocupa dos), separadas por comas y sin espacios. No repiten las
palabras del nombre ni del subtítulo, que Apple ya indexa, ni el nombre de la categoría.

<!-- field: keywords.en | maxBytes: 100 -->
```text
stocks,investing,treasury,yield,bonds,futures,cot,stress,macro,economy,trading,indicator,dollar,gold
```

<!-- field: keywords.es | maxBytes: 100 -->
```text
bolsa,invertir,inversión,tipos,bonos,tesoro,futuros,estrés,macro,economía,indicador,dólar,oro
```

## Descripción

Hasta 4000 caracteres, en texto plano. No lleva precios (Apple los muestra por su cuenta y no los
admite en la ficha). Los tres enlaces del final son obligatorios en una app con suscripción: los
términos de uso, la política de privacidad y una forma de pedir ayuda.

Si configuras una prueba gratis en App Store Connect, añade una frase que lo diga en el párrafo de
Premium.

<!-- field: description.en | max: 4000 -->
```text
DineralFlow gives you one reading a day of the mood of the markets: are investors taking risk, or seeking protection?

It is built only from public data released by official bodies of the United States, and every figure shows where it comes from and how recent it is.

WHAT YOU SEE
• The regime of the day: risk appetite, mixed reading or risk aversion, with a score from −100 to +100.
• The key points behind it, in plain words.
• What changed since the previous edition, and when the next data is expected.
• Financial stress, Treasury yields and how funds are positioned in futures.
• A “What does this mean?” note on every card, for when you are not an expert.
• The readings of the last 7 days.

WHERE THE DATA COMES FROM
• Office of Financial Research: Financial Stress Index.
• US Department of the Treasury: daily yield curves.
• Commodity Futures Trading Commission: Commitments of Traders reports.
DineralFlow is not affiliated with these bodies and they do not endorse it.

WHAT IT IS NOT
DineralFlow describes what public data shows. It does not predict prices, it is not investment advice and it does not carry out trades. Official data arrives a few days late, so the reading describes the recent past.

NO ACCOUNT, NO ADS
There is nothing to sign up for. The app does not ask for your name or your email, and it has no advertising.

DINERALFLOW PREMIUM
The daily reading is free. Premium is an optional subscription that adds:
• The full detail of rates, the eight futures markets and the breakdown of the eight signals.
• The archive of the last 30 and 90 days.
Monthly and annual plans. Payment is charged to your Apple account when you confirm the purchase. The subscription renews automatically unless it is cancelled at least 24 hours before the end of the current period. You can manage and cancel it in your Apple account settings.

Terms of use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy policy: https://{{DOMINIO}}/privacy?lang=en
Help and contact: https://{{DOMINIO}}/support?lang=en
```

<!-- field: description.es | max: 4000 -->
```text
DineralFlow te da una lectura al día del ánimo de los mercados: ¿los inversores asumen riesgo o buscan protección?

Se construye solo con datos públicos de organismos oficiales de Estados Unidos, y cada cifra indica de dónde sale y de qué fecha es.

QUÉ VES
• El régimen del día: apetito por el riesgo, lectura mixta o aversión al riesgo, con una puntuación de −100 a +100.
• Las claves que lo explican, con palabras sencillas.
• Qué ha cambiado desde la edición anterior y cuándo se esperan los próximos datos.
• El estrés financiero, los tipos del Tesoro y cómo se posicionan los fondos en los futuros.
• Una nota «¿Qué significa?» en cada tarjeta, para quien no es experto.
• Las lecturas de los últimos 7 días.

DE DÓNDE SALEN LOS DATOS
• Office of Financial Research: índice de estrés financiero.
• Departamento del Tesoro de EE. UU.: curvas diarias de tipos.
• Commodity Futures Trading Commission: informes Commitments of Traders.
DineralFlow no está afiliada a estos organismos ni cuenta con su respaldo.

LO QUE NO ES
DineralFlow describe lo que muestran los datos públicos. No predice precios, no es asesoramiento de inversión y no ejecuta operaciones. Los datos oficiales llegan con unos días de retraso, así que la lectura describe el pasado reciente.

SIN CUENTA Y SIN ANUNCIOS
No hay que registrarse. La app no te pide tu nombre ni tu correo, y no tiene publicidad.

DINERALFLOW PREMIUM
La lectura diaria es gratis. Premium es una suscripción opcional que añade:
• El detalle completo de los tipos, los ocho mercados de futuros y el desglose de las ocho señales.
• El archivo de los últimos 30 y 90 días.
Planes mensual y anual. El pago se carga en tu cuenta de Apple al confirmar la compra. La suscripción se renueva automáticamente salvo que la canceles al menos 24 horas antes de que acabe el periodo en curso. Puedes gestionarla y cancelarla en los ajustes de tu cuenta de Apple.

Términos de uso (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Política de privacidad: https://{{DOMINIO}}/privacy?lang=es
Ayuda y contacto: https://{{DOMINIO}}/support?lang=es
```

## Novedades de la versión

<!-- field: whatsNew.en | max: 4000 -->
```text
First version.
```

<!-- field: whatsNew.es | max: 4000 -->
```text
Primera versión.
```

## Direcciones y datos generales

| Campo | Valor |
| --- | --- |
| URL de soporte (obligatoria) | `https://{{DOMINIO}}/support` |
| URL de la política de privacidad (obligatoria) | `https://{{DOMINIO}}/privacy` |
| URL de marketing (opcional) | `https://{{DOMINIO}}/` |
| Contrato de licencia | El estándar de Apple. No hace falta subir uno propio. |
| Categoría | Finanzas |
| Copyright | El año y tu nombre o el de tu empresa, por ejemplo `2026 Nombre`. El símbolo lo añade Apple. |
| Precio de la app | Gratis |

Las páginas responden en el idioma del navegador; con `?lang=es` o `?lang=en` se fuerza uno.

Para que la página de soporte muestre una dirección de contacto, define `SUPPORT_EMAIL` en el Worker.
La revisión de Apple pide que la página de soporte y la app ofrezcan una forma de contactar: la app
enlaza a esa página desde la lectura y desde la pantalla de Premium.

## Suscripciones

Un grupo de suscripciones con dos productos de renovación automática. Los nombres visibles no llevan
tildes ni símbolos, porque Apple no los admite en ese campo.

| Campo | Valor |
| --- | --- |
| Nombre de referencia del grupo | `DineralFlow Premium` |
| Identificador del producto mensual | `dineralflow.premium.monthly` |
| Identificador del producto anual | `dineralflow.premium.annual` |
| Duración | 1 mes y 1 año |

Los identificadores son una sugerencia: la app no los lleva escritos, los recibe de RevenueCat. Los
precios y la prueba gratis los decides tú; las cifras que aparecen en las pruebas del repositorio son
solo ejemplos.

<!-- field: subscriptionGroup.en | max: 30 | plain -->
```text
DineralFlow Premium
```

<!-- field: subscriptionGroup.es | max: 30 | plain -->
```text
DineralFlow Premium
```

<!-- field: monthlyName.en | max: 30 | plain -->
```text
Premium Monthly
```

<!-- field: monthlyName.es | max: 30 | plain -->
```text
Premium mensual
```

<!-- field: annualName.en | max: 30 | plain -->
```text
Premium Annual
```

<!-- field: annualName.es | max: 30 | plain -->
```text
Premium anual
```

La descripción de cada producto admite 45 caracteres. La misma sirve para los dos planes.

<!-- field: subscriptionDescription.en | max: 45 -->
```text
Full indicator detail and 90-day archive
```

<!-- field: subscriptionDescription.es | max: 45 -->
```text
Detalle completo y archivo de 90 días
```

En RevenueCat: un derecho `premium` asociado a los dos productos y una oferta con los paquetes
mensual y anual, marcada como actual. Los pasos están en el [README](../README.md#suscripción).

Cada suscripción pide una captura para la revisión: sirve una de la pantalla de Premium con los dos
planes a la vista.

## Privacidad de la app

Respuestas para el cuestionario «Privacidad de la app» de App Store Connect, según lo que hace el
código hoy.

| Pregunta | Respuesta |
| --- | --- |
| ¿Tú o tus socios recogéis datos de esta app? | Sí |
| Tipo de dato | Compras → Historial de compras |
| Para qué se usa | Funcionalidad de la app y Analíticas |
| ¿Está vinculado a la identidad del usuario? | No |
| ¿Se usa para rastrear al usuario? | No |

- El historial de compras lo recibe RevenueCat para comprobar la suscripción. La app se identifica
  ante RevenueCat con un identificador anónimo de la instalación, sin nombre ni correo; por eso no
  está vinculado a la identidad. RevenueCat pide marcar los dos usos a todas las apps que lo emplean.
- No hay nada más que declarar. La app no pide datos de contacto, no usa la ubicación, no lleva
  analítica ni publicidad, y el Worker no guarda ningún registro de las peticiones (los registros de
  invocación de Cloudflare están desactivados en `wrangler.toml`).
- Si algún día añades cuentas, analítica o avisos, hay que revisar estas respuestas y la política de
  privacidad de [shared/legal.json](../shared/legal.json).

## Clasificación por edades

Todas las respuestas del cuestionario son «No» o «Ninguno»: no hay contenido sensible, ni apuestas,
ni navegador integrado (los enlaces se abren en Safari), ni contenido creado por usuarios. El
resultado es la clasificación más baja, 4+.

## Cifrado

`app.json` declara `usesNonExemptEncryption: false`: la app solo usa el cifrado del sistema (HTTPS).
Con eso TestFlight no pregunta por el cifrado en cada subida. Si añades cifrado propio, cámbialo.

## Capturas

Apple pide al menos una captura de iPhone y, como la app también funciona en iPad, al menos una de
iPad de 13 pulgadas. Se admiten hasta diez por tamaño.

Están hechas y guardadas en `store/screenshots/<idioma>/<tamaño>/`, en JPEG, sin transparencia y con
el tamaño exacto que acepta App Store Connect:

| Carpeta | Dispositivo | Tamaño en píxeles |
| --- | --- | --- |
| `iphone-6.9` | iPhone 17 Pro Max | 1320 × 2868 |
| `ipad-13` | iPad Pro de 13 pulgadas | 2064 × 2752 |

En cada idioma (`es` y `en`) hay cinco por tamaño, en el orden en que deben subirse:

| Archivo | iPhone | iPad |
| --- | --- | --- |
| `1-reading.jpg` | La lectura del día, con el régimen y la puntuación. | Lo mismo, con el estrés al lado. |
| `2-news.jpg` | «Novedades» y las claves de la lectura. | Lo mismo, con tipos y posicionamiento. |
| `3-explained.jpg` | Una tarjeta con la nota «¿Qué significa?» abierta. | Lo mismo. |
| `4-archive.jpg` | El archivo de los últimos días. | El archivo junto a las fuentes. |
| `5-sources.jpg` | Las fuentes oficiales, con la fecha de cada dato. | — |
| `5-method.jpg` | — | Cómo se calcula la lectura. |

Se tomaron en simulador con la versión Release de la app, con la edición del 11 de diciembre de 2026
y la barra de estado normalizada (9:41). Enseñan la app tal como la ve quien no está suscrito.

Falta a propósito la pantalla de Premium: tiene que enseñar los precios reales, y esos solo existen
cuando los productos están creados en App Store Connect y enlazados en RevenueCat. Añádela entonces
como sexta captura.

Si cambia la interfaz hay que repetirlas, con la app en Release apuntando a un Worker con datos.

## Notas para la revisión

En inglés, que es como las lee el equipo de revisión.

<!-- field: reviewNotes.en | max: 4000 -->
```text
DineralFlow shows one reading a day of market risk appetite, built only from public data released by official US bodies (Office of Financial Research, Department of the Treasury, CFTC). The data sources are listed on the main screen, with the date of the latest data from each one.

No account is needed and there is no sign-in: the app is fully usable as soon as it opens. The first launch shows a three-page introduction that can be skipped.

The app does not give investment advice and does not carry out trades. This is stated in the introduction, at the foot of the main screen and in “Financial notice”.

Premium is an auto-renewable subscription (monthly and annual) sold with StoreKit through RevenueCat. To see it, tap “Premium” in the bottom bar. The same screen has “Restore purchases”, the renewal terms, and links to the terms of use, the privacy policy and the help page. The daily reading, its key points, the stress detail and the 7-day archive are free; Premium unlocks the detail of the other indicators and the 30- and 90-day archive.

“Help and contact”, at the foot of the main screen and on the Premium screen, opens our support page in the browser.
```

## Antes de enviar a revisión

- [ ] Worker desplegado, con `SUPPORT_EMAIL` definido, y `{{DOMINIO}}` sustituido en esta ficha.
- [ ] `/support` y `/privacy` se abren desde fuera y muestran la dirección de contacto.
- [ ] Textos legales de `shared/legal.json` revisados; lo ideal es que los vea un profesional.
- [ ] Productos creados en App Store Connect y enlazados en RevenueCat; la app compilada con
      `EXPO_PUBLIC_BILLING_PROVIDER=revenuecat` y la clave real de iOS.
- [ ] Compra, restauración y cancelación probadas en TestFlight con un usuario de pruebas.
- [ ] Cuando la app tenga página en la tienda, añade `ios.appStoreUrl` en `app.json` (así el texto que
      se comparte desde la app lleva el enlace) y `APP_STORE_URL` en el Worker.
- [ ] Capturas subidas desde `store/screenshots`, y añadida la de la pantalla de Premium con los
      precios reales.

## De dónde salen los límites

- [Información de la app](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/): nombre, subtítulo, política de privacidad y contrato de licencia.
- [Información de la versión](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/): texto promocional, descripción, palabras clave, novedades y direcciones.
- [Información de las suscripciones](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/auto-renewable-subscription-information/) y [de las compras dentro de la app](https://developer.apple.com/help/app-store-connect/reference/in-app-purchases-and-subscriptions/in-app-purchase-information/): nombres y descripciones.
- [Especificaciones de las capturas](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).
- [Detalles de privacidad de la app](https://developer.apple.com/app-store/app-privacy-details/) y la [guía de RevenueCat](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy) para rellenarlos.
- [Normas de revisión de la App Store](https://developer.apple.com/app-store/review/guidelines/), apartado 3.1.2 sobre suscripciones.

Apple cambia estos límites de vez en cuando. El formulario de App Store Connect es el que manda.
