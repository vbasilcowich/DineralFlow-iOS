import { useLanguage, type AppLanguage } from '@/lib/language';
import type { SubscriptionPlan, TrialUnit } from '@/lib/monetization';
import type { HistoryWindow } from '@/lib/reading-api';

// Every piece of interface text, in English and Spanish.
//
// Data labels and the sentences that describe a reading are not here: the
// server writes those. This file only holds what the app itself says.

const NBSP = ' ';

const en = {
  common: {
    back: 'Back',
    retry: 'Try again',
    premium: 'Premium',
    errorCode: (code: string) => `Code: ${code}`,
  },
  dock: {
    home: 'Reading',
    homeHint: 'Shows the latest market reading',
    method: 'Method',
    methodHint: 'Explains how the reading is calculated',
    premium: 'Premium',
    premiumHint: 'Shows what Premium includes and its price',
    languageHint: 'Changes the language of the app',
    languageNames: { en: 'English', es: 'Spanish' } as Record<AppLanguage, string>,
  },
  home: {
    title: 'Market reading',
    edition: (date: string) => `Edition of ${date}`,
    dataThrough: (date: string) => `Data through ${date}`,
    updatedAt: (time: string) => `Checked at ${time}`,
    loading: 'Loading the reading…',
    errorTitle: 'The reading could not be loaded',
    offlineTitle: 'Could not check for a newer reading',
    offlineBody: (date: string) =>
      `You are seeing the last reading saved on this device, received on ${date}.`,
    oldEditionTitle: 'No recent edition',
    oldEditionBody: (date: string) =>
      `The latest edition is from ${date}. None has been published since.`,
    legalTerms: 'Terms',
    legalPrivacy: 'Privacy',
    legalDisclaimer: 'Financial notice',
    legalSources: 'Sources',
    methodLink: 'How the reading is calculated',
  },
  share: {
    label: 'Share',
    hint: 'Opens the share sheet with a summary of this reading',
    title: (date: string) => `Market reading · ${date}`,
    regime: (label: string, score: string) => `${label} (score ${score})`,
  },
  welcome: {
    skip: 'Skip',
    next: 'Next',
    start: 'Start',
    step: (current: number, total: number) => `Step ${current} of ${total}`,
    replay: 'See the introduction again',
    pages: [
      {
        title: 'One reading a day',
        body: 'DineralFlow sums up what official public data shows about the mood of the markets: are investors taking risk or seeking protection?',
      },
      {
        title: 'How to read it',
        body: 'A label, a score from −100 to +100 and the signals behind it. On every card, “What does this mean?” explains it in plain words.',
      },
      {
        title: 'What it is not',
        body: 'It is not investment advice and it does not predict prices. The data is official and arrives a few days late. The daily reading is free; Premium adds more detail.',
      },
    ],
  },
  explain: {
    show: 'What does this mean?',
    hide: 'Hide the explanation',
    hero: [
      'The score sums up eight signals in one figure, from −100 to +100. The higher it is, the more willing investors are to take risk; the lower it is, the more they seek protection.',
      'The regime is the label for that figure: risk appetite, risk aversion or a mixed reading. Small moves do not change it.',
      'It describes what public data already shows. It does not predict prices and it is not a recommendation.',
    ],
    stress: [
      'Financial stress measures strain in the markets: how hard it is to borrow, how much prices swing and how much investors crowd into safe assets.',
      'When stress is low, investors are usually more willing to take risk. When it rises quickly, they usually protect themselves.',
      'The index is calculated every day by the Office of Financial Research, part of the US Treasury.',
    ],
    rates: [
      'The yield of a Treasury bond is the interest the US government pays to borrow. It is the reference for mortgages and loans, and for valuing every other investment.',
      'When yields rise, borrowing costs more and safe bonds compete with riskier investments.',
      'When the 2-year bond yields more than the 10-year one, the curve is said to be inverted. That has come before several US recessions.',
    ],
    flows: [
      'A future is a contract to buy or sell something later at a price agreed today. Every week the CFTC publishes how many contracts funds hold on each side.',
      'The net position is what they have bought minus what they have sold. If it rises, funds are betting more on that market; if it falls, less.',
      'Money moving into equities points to risk appetite. Money moving into Treasuries, the dollar or gold points to caution.',
    ],
  },
  change: {
    eyebrow: 'What is new',
    next: (date: string) => `Next edition expected: ${date}`,
  },
  loadErrors: {
    network_error: 'The server could not be reached. Check your internet connection and try again.',
    timeout: 'The server took too long to respond. Try again in a moment.',
    reading_not_available:
      'No reading has been published yet. The first one will appear as soon as the sources release new data.',
    incompatible_reading: 'The server sent a reading this version of the app cannot read. Update the app.',
    fallback: 'Something unexpected went wrong. Try again.',
  } as Record<string, string>,
  hero: {
    eyebrow: 'Market regime',
    score: 'Score',
    scaleLow: 'Risk aversion',
    scaleHigh: 'Risk appetite',
    scoreHelp: 'From −100 (risk aversion) to +100 (risk appetite).',
    agreement: (aligned: number, total: number) =>
      `${aligned} of ${total} signals ${aligned === 1 ? 'points' : 'point'} the same way`,
    supportive: 'Appetite',
    defensive: 'Caution',
    neutral: 'Neutral',
    firstEdition: 'First edition with this reading',
    since: (editions: number, date: string) => `${editions} editions in a row, since ${date}`,
    changedFrom: (previous: string) => `Changed from the previous edition (${previous})`,
    coverage: (available: number, expected: number) => `${available} of ${expected} indicators available`,
    partial: 'Partial reading',
    reconstructed: 'Reconstructed edition',
  },
  brief: {
    title: 'Key points',
    caveats: 'Keep in mind',
  },
  indicators: {
    asOf: (date: string) => `Data from ${date}`,
    stale: 'Old data',
    unavailable: 'There is not enough data for this part of the reading.',
    above: (share: string) => `Above ${share} of its last 3 years`,
    below: (share: string) => `Below ${share} of its last 3 years`,
    atHigh: 'At its 3-year high',
    atLow: 'At its 3-year low',
    oneWeek: '1 week',
    oneMonth: '1 month',
    fourWeeks: '4 weeks',
    changeOver: (period: string) => `Change over ${period}`,
  },
  stress: {
    eyebrow: 'Financial stress',
    title: 'OFR Financial Stress Index',
    average: (days: number) => `${days}-day average`,
    latest: 'Latest value',
    above: 'Above its long-run average',
    below: 'Below its long-run average',
    zeroNote: 'Zero is the long-run average of the index. Higher means more stress.',
    components: 'Components',
    componentsNote: 'Latest value and change over one month.',
    regions: 'By region',
    sample: 'Sample of Premium detail',
  },
  rates: {
    eyebrow: 'US interest rates',
    title: 'Treasury yields',
    tenYear: '10-year Treasury',
    twoYear: '2-year Treasury',
    slope: '10-year minus 2-year',
    inverted: 'Inverted curve',
    real: '10-year real yield',
    breakeven: '10-year expected inflation',
    note: 'Rates give context. They do not count towards the score.',
  },
  flows: {
    eyebrow: 'Futures positioning',
    title: 'Where funds are adding and cutting',
    body: 'Net position of funds as a share of open interest, from the weekly CFTC report.',
    leadingInflow: 'Largest rise in 4 weeks',
    leadingOutflow: 'Largest cut in 4 weeks',
    noLeader: 'No notable move',
    allMarkets: 'All markets',
  },
  signals: {
    eyebrow: 'Signals',
    title: 'How the score is built',
    body: 'Each signal runs from −100 to +100. A positive value supports risk appetite.',
    stressSignal: 'Stress signal',
    flowSignal: 'Positioning signal',
    score: 'Score',
    scoreNote: 'The score is the average of the two.',
  },
  locked: {
    indicator_detail: {
      title: 'Indicator detail',
      body: 'The full rate picture, all eight futures markets and the signal breakdown, in the same depth as the stress detail, which is open as a sample.',
    },
    full_archive: {
      title: 'Full archive',
      body: 'Editions from the last 30 and 90 days, with every regime change.',
    },
    cta: 'See Premium',
  },
  history: {
    eyebrow: 'Archive',
    title: 'Past editions',
    windows: { '7d': '7 days', '30d': '30 days', '90d': '90 days' } as Record<HistoryWindow, string>,
    windowHint: 'Shows the editions of this period',
    lockedHint: 'Opens Premium',
    loading: 'Loading the archive…',
    error: 'The archive could not be loaded.',
    empty: 'There are no editions in this period yet.',
    editions: 'Editions',
    regimeChanges: 'Regime changes',
    changed: 'Regime change',
    reconstructed: 'Reconstructed',
    reconstructedNote: (count: number) =>
      count === 1
        ? '1 of these editions was reconstructed afterwards, using only the data already published on its date.'
        : `${count} of these editions were reconstructed afterwards, using only the data already published on each date.`,
    showAll: (count: number) => `Show all ${count}`,
    showFewer: 'Show fewer',
    score: 'Score',
  },
  sources: {
    eyebrow: 'Sources',
    title: 'Public, official data',
    latest: (date: string) => `Latest data: ${date}`,
    next: (date: string) => `Next data expected: ${date}`,
    openHint: 'Opens the source in the browser',
  },
  method: {
    eyebrow: 'Method',
    title: 'How the reading is calculated',
    intro:
      'DineralFlow publishes at most one edition a day. It is built only from public data released by official bodies, and it describes what that data shows. It does not predict prices and it is not advice.',
    sections: [
      {
        title: 'The data',
        paragraphs: [
          'Financial stress: the Financial Stress Index of the Office of Financial Research, part of the US Treasury. It is daily and is published with a delay of two business days.',
          'Interest rates: the yield curves published every day by the US Treasury, both nominal and after inflation.',
          'Positioning: the weekly Commitments of Traders report of the CFTC. It shows the positions held each Tuesday and is published the following Friday.',
        ],
      },
      {
        title: 'Each figure against its own history',
        paragraphs: [
          'No figure is judged on a fixed scale. Each one is compared with its own values over the last three years, which tells where it stands: higher than 80% of them, lower than 90%, and so on.',
          'A position is marked as stretched when it is above 90% or below 10% of its last three years.',
        ],
      },
      {
        title: 'The eight signals',
        paragraphs: [
          'Each signal runs from −100 to +100. A positive value supports risk appetite and a negative one points to caution. Between −20 and +20 it counts as neutral.',
          'Two come from stress: its level and how it has moved over one month. Both use the average of the last five values, because the index moves a lot from one day to the next. Low stress and falling stress support risk appetite.',
          'Six come from positioning, each measuring how unusual the last four weeks were: US equities, US tech and emerging markets as risk assets; US Treasuries, the dollar and gold as defensive assets. Money moving into a defensive asset counts against risk appetite.',
          'Oil and bitcoin are shown for context and do not count.',
        ],
      },
      {
        title: 'The score and the regime',
        paragraphs: [
          'The stress signal is the average of its two signals. The positioning signal is half the gap between the risk assets and the defensive ones. The score is the average of both.',
          'The regime changes to risk appetite when the score reaches +25 and to risk aversion when it reaches −25. It only goes back to a mixed reading when the score returns inside ±10, so small moves do not flip the label every day.',
        ],
      },
      {
        title: 'What the counts mean',
        paragraphs: [
          'The number of signals pointing the same way shows how much the data agrees. It is not a probability and it says nothing about what will happen next.',
          'Coverage says how many of the thirteen indicators could be calculated: two for stress, eight for positioning and three for rates. If a source is late, the reading says so and marks itself as partial.',
          'Rates are shown as context and do not count towards the score.',
        ],
      },
      {
        title: 'Limits',
        paragraphs: [
          'The data arrives late: stress by two business days and positioning by up to a week. The reading describes the recent past, not this minute.',
          'An edition never changes once published. Editions marked as reconstructed were calculated afterwards, using only the data that had already been published on their date.',
          'The dates given for the next edition and the next data follow the usual schedule of each source and ignore US public holidays, so they can be off by a day.',
        ],
      },
    ],
  },
  paywall: {
    title: 'DineralFlow Premium',
    subtitle: 'More detail on the same reading. No ads and no account to create.',
    includes: 'What Premium adds',
    stillFree: 'The daily reading, its key points, the stress detail and the sources stay free.',
    plans: 'Plans',
    planNames: { annual: 'Annual', monthly: 'Monthly' } as Record<SubscriptionPlan, string>,
    price: (plan: SubscriptionPlan, price: string) => (plan === 'annual' ? `${price} per year` : `${price} per month`),
    perMonth: (price: string) => `Works out to ${price} per month`,
    trial: (count: number, unit: TrialUnit) => `${count}-${unit} free trial`,
    thenPrice: (plan: SubscriptionPlan, price: string) =>
      plan === 'annual' ? `Then ${price} per year.` : `Then ${price} per month.`,
    subscribe: 'Subscribe',
    startTrial: 'Start free trial',
    purchaseHint: 'Opens the App Store purchase sheet',
    renewal:
      'The subscription renews automatically unless it is cancelled at least 24 hours before the end of the period. You can manage or cancel it in your Apple account settings.',
    trialTerms: 'If you cancel at least 24 hours before the trial ends, you are not charged.',
    sampleNotice: 'Development mode: these prices are examples and nothing is charged.',
    loadingOffers: 'Loading prices…',
    offersError: 'The prices could not be loaded.',
    unavailable: 'Purchases are not available in this version of the app.',
    requiresNativeBuild: 'Purchases need a native build of the app. They do not work in Expo Go.',
    restore: 'Restore purchases',
    restoreHint: 'Recovers a subscription bought with this Apple account',
    activeTitle: 'Premium is active',
    activePlan: (plan: SubscriptionPlan): string => (plan === 'annual' ? 'Annual plan' : 'Monthly plan'),
    renewsOn: (date: string) => `Renews on ${date}`,
    endsOn: (date: string) => `Ends on ${date} and will not renew`,
    trialUntil: (date: string) => `Free trial until ${date}`,
    mockActive: 'Test subscription (development mode)',
    manage: 'Manage subscription',
    resetToFree: 'Back to the free plan',
    legal: 'Legal',
    terms: 'Terms of use',
    privacy: 'Privacy policy',
    notices: {
      purchased: 'Thank you. Premium is now active.',
      restored: 'Purchase restored. Premium is active.',
      nothing_to_restore: 'There is no active subscription to restore with this Apple account.',
    },
    errors: {
      network_error: 'The App Store could not be reached. Try again.',
      payment_pending: 'The payment is waiting for approval. Premium will be activated once it is confirmed.',
      purchase_not_allowed: 'Purchases are not allowed on this device.',
      product_unavailable: 'This plan is not available right now.',
      store_problem: 'The App Store had a problem. Try again later.',
      billing_unavailable: 'Purchases are not available in this version of the app.',
      purchase_not_active:
        'The purchase went through, but Premium does not show as active yet. Tap “Restore purchases” in a few minutes.',
      fallback: 'The operation could not be completed. Try again.',
    } as Record<string, string>,
  },
  legal: {
    eyebrow: 'Legal',
    terms: {
      title: 'Terms of use',
      body: 'DineralFlow is an information tool. It describes public market data and does not give personal financial advice or carry out trades.',
      points: [
        'We do not guarantee that the service is always available, that it is free of errors or that it arrives without delay.',
        'The sources can be late, stop publishing or revise their data afterwards.',
        'Premium is an auto-renewing subscription sold through the App Store. Apple handles the payment, the renewal and the refunds.',
        'Before any financial decision, check the information yourself and consider independent advice.',
      ],
    },
    privacy: {
      title: 'Privacy policy',
      body: 'DineralFlow has no accounts. It does not ask for your name, your email or any other personal data.',
      points: [
        'On your device the app keeps the language you chose, the last reading received and whether Premium is active.',
        'To fetch the reading the app calls our server. The request carries no identifier of you or of your device. Like any internet service, the server sees the IP address of the connection.',
        'Purchases are handled by Apple. To check the subscription we use RevenueCat, which receives an anonymous identifier of the installation, technical details of the app and the device, and the details of the purchase.',
        'The app has no advertising, and we add no analytics or tracking tools of our own.',
      ],
    },
    sources: {
      title: 'Sources and attribution',
      body: 'The reading is built only from public data released by official bodies of the United States. DineralFlow is not affiliated with them and they do not endorse it.',
      points: [
        'Office of Financial Research (US Treasury): Financial Stress Index.',
        'US Department of the Treasury: daily Treasury yield curves, nominal and real.',
        'Commodity Futures Trading Commission: weekly Commitments of Traders reports.',
        'Each edition shows the date of the latest data from every source.',
      ],
    },
    disclaimer: {
      title: 'Financial notice',
      body: 'DineralFlow is not a broker or a financial adviser. The reading describes public data and is not a recommendation to buy or sell anything.',
      points: [
        'The app does not carry out trades or give advice adapted to your situation.',
        'The score and the signal counts sum up data that is already public. They are not a probability of profit and they do not predict prices.',
        'The data arrives with the delay of each source, so the reading describes the recent past.',
        'Before any financial decision, check the information yourself and consider independent advice.',
      ],
    },
  },
};

export type AppCopy = typeof en;

const es: AppCopy = {
  common: {
    back: 'Volver',
    retry: 'Reintentar',
    premium: 'Premium',
    errorCode: (code) => `Código: ${code}`,
  },
  dock: {
    home: 'Lectura',
    homeHint: 'Muestra la última lectura del mercado',
    method: 'Método',
    methodHint: 'Explica cómo se calcula la lectura',
    premium: 'Premium',
    premiumHint: 'Muestra qué incluye Premium y su precio',
    languageHint: 'Cambia el idioma de la app',
    languageNames: { en: 'Inglés', es: 'Español' },
  },
  home: {
    title: 'Lectura del mercado',
    edition: (date) => `Edición del ${date}`,
    dataThrough: (date) => `Datos hasta el ${date}`,
    updatedAt: (time) => `Comprobado a las ${time}`,
    loading: 'Cargando la lectura…',
    errorTitle: 'No se ha podido cargar la lectura',
    offlineTitle: 'No se ha podido comprobar si hay una lectura más reciente',
    offlineBody: (date) => `Estás viendo la última lectura guardada en este dispositivo, recibida el ${date}.`,
    oldEditionTitle: 'Sin ediciones recientes',
    oldEditionBody: (date) => `La última edición es del ${date}. No se ha publicado ninguna desde entonces.`,
    legalTerms: 'Términos',
    legalPrivacy: 'Privacidad',
    legalDisclaimer: 'Aviso financiero',
    legalSources: 'Fuentes',
    methodLink: 'Cómo se calcula la lectura',
  },
  share: {
    label: 'Compartir',
    hint: 'Abre el menú de compartir con un resumen de esta lectura',
    title: (date) => `Lectura del mercado · ${date}`,
    regime: (label, score) => `${label} (puntuación ${score})`,
  },
  welcome: {
    skip: 'Saltar',
    next: 'Siguiente',
    start: 'Empezar',
    step: (current, total) => `Paso ${current} de ${total}`,
    replay: 'Ver la introducción otra vez',
    pages: [
      {
        title: 'Una lectura al día',
        body: 'DineralFlow resume lo que muestran los datos públicos oficiales sobre el ánimo de los mercados: ¿los inversores asumen riesgo o buscan protección?',
      },
      {
        title: 'Cómo leerla',
        body: 'Una etiqueta, una puntuación de −100 a +100 y las señales que la explican. En cada tarjeta, «¿Qué significa?» lo cuenta con palabras sencillas.',
      },
      {
        title: 'Lo que no es',
        body: 'No es asesoramiento de inversión ni predice precios. Los datos son oficiales y llegan con unos días de retraso. La lectura diaria es gratis; Premium añade más detalle.',
      },
    ],
  },
  explain: {
    show: '¿Qué significa?',
    hide: 'Ocultar la explicación',
    hero: [
      'La puntuación resume ocho señales en una cifra, de −100 a +100. Cuanto más alta, más dispuestos están los inversores a asumir riesgo; cuanto más baja, más buscan protegerse.',
      'El régimen es la etiqueta de esa cifra: apetito por el riesgo, aversión al riesgo o lectura mixta. Los movimientos pequeños no la cambian.',
      'Describe lo que ya muestran los datos públicos. No predice precios ni es una recomendación.',
    ],
    stress: [
      'El estrés financiero mide la tensión en los mercados: lo difícil que es financiarse, cuánto oscilan los precios y cuánto se refugian los inversores en activos seguros.',
      'Con poco estrés, los inversores suelen estar más dispuestos a asumir riesgo. Cuando sube deprisa, suelen protegerse.',
      'El índice lo calcula cada día la Office of Financial Research, que depende del Tesoro de EE. UU.',
    ],
    rates: [
      'El rendimiento de un bono del Tesoro es el interés que paga el Estado de EE. UU. por financiarse. Sirve de referencia para hipotecas y préstamos, y para valorar el resto de inversiones.',
      'Cuando los rendimientos suben, financiarse cuesta más y los bonos seguros compiten con las inversiones de más riesgo.',
      'Cuando el bono a 2 años rinde más que el de 10, se dice que la curva está invertida. Ha ocurrido antes de varias recesiones en EE. UU.',
    ],
    flows: [
      'Un futuro es un contrato para comprar o vender algo más adelante a un precio acordado hoy. Cada semana, la CFTC publica cuántos contratos tienen los fondos en cada lado.',
      'La posición neta es lo que han comprado menos lo que han vendido. Si sube, los fondos apuestan más por ese mercado; si baja, menos.',
      'El dinero que entra en bolsa apunta al apetito por el riesgo. El que entra en bonos del Tesoro, en el dólar o en el oro apunta a la cautela.',
    ],
  },
  change: {
    eyebrow: 'Novedades',
    next: (date) => `Próxima edición prevista: ${date}`,
  },
  loadErrors: {
    network_error: 'No hay conexión con el servidor. Comprueba tu conexión a internet y vuelve a intentarlo.',
    timeout: 'El servidor ha tardado demasiado en responder. Vuelve a intentarlo en un momento.',
    reading_not_available:
      'Todavía no se ha publicado ninguna lectura. La primera aparecerá en cuanto las fuentes publiquen datos nuevos.',
    incompatible_reading:
      'El servidor ha enviado una lectura que esta versión de la app no sabe leer. Actualiza la app.',
    fallback: 'Ha ocurrido un error inesperado. Vuelve a intentarlo.',
  },
  hero: {
    eyebrow: 'Régimen de mercado',
    score: 'Puntuación',
    scaleLow: 'Aversión al riesgo',
    scaleHigh: 'Apetito por el riesgo',
    scoreHelp: 'De −100 (aversión al riesgo) a +100 (apetito por el riesgo).',
    agreement: (aligned, total) =>
      `${aligned} de ${total} señales ${aligned === 1 ? 'apunta' : 'apuntan'} en la misma dirección`,
    supportive: 'Apetito',
    defensive: 'Cautela',
    neutral: 'Neutrales',
    firstEdition: 'Primera edición con esta lectura',
    since: (editions, date) => `${editions} ediciones seguidas, desde el ${date}`,
    changedFrom: (previous) => `Cambia respecto a la edición anterior (${previous})`,
    coverage: (available, expected) => `${available} de ${expected} indicadores disponibles`,
    partial: 'Lectura parcial',
    reconstructed: 'Edición reconstruida',
  },
  brief: {
    title: 'Claves de la lectura',
    caveats: 'A tener en cuenta',
  },
  indicators: {
    asOf: (date) => `Dato del ${date}`,
    stale: 'Dato antiguo',
    unavailable: 'No hay datos suficientes para esta parte de la lectura.',
    above: (share) => `Por encima del ${share} de sus últimos 3 años`,
    below: (share) => `Por debajo del ${share} de sus últimos 3 años`,
    atHigh: 'En su máximo de 3 años',
    atLow: 'En su mínimo de 3 años',
    oneWeek: '1 semana',
    oneMonth: '1 mes',
    fourWeeks: '4 semanas',
    changeOver: (period) => `Cambio en ${period}`,
  },
  stress: {
    eyebrow: 'Estrés financiero',
    title: 'Índice de estrés financiero de la OFR',
    average: (days) => `Media de ${days} días`,
    latest: 'Último valor',
    above: 'Por encima de su media histórica',
    below: 'Por debajo de su media histórica',
    zeroNote: 'Cero es la media histórica del índice. Cuanto más alto, más estrés.',
    components: 'Componentes',
    componentsNote: 'Último valor y cambio en un mes.',
    regions: 'Por región',
    sample: 'Muestra del detalle Premium',
  },
  rates: {
    eyebrow: 'Tipos de interés de EE. UU.',
    title: 'Rendimiento de los bonos del Tesoro',
    tenYear: 'Bono a 10 años',
    twoYear: 'Bono a 2 años',
    slope: '10 años menos 2 años',
    inverted: 'Curva invertida',
    real: 'Rendimiento real a 10 años',
    breakeven: 'Inflación esperada a 10 años',
    note: 'Los tipos dan contexto. No cuentan para la puntuación.',
  },
  flows: {
    eyebrow: 'Posicionamiento en futuros',
    title: 'Dónde suben y dónde recortan los fondos',
    body: 'Posición neta de los fondos como porcentaje del interés abierto, según el informe semanal de la CFTC.',
    leadingInflow: 'Mayor subida en 4 semanas',
    leadingOutflow: 'Mayor recorte en 4 semanas',
    noLeader: 'Sin movimientos destacados',
    allMarkets: 'Todos los mercados',
  },
  signals: {
    eyebrow: 'Señales',
    title: 'Cómo se llega a la puntuación',
    body: 'Cada señal va de −100 a +100. Un valor positivo apoya el apetito por el riesgo.',
    stressSignal: 'Señal de estrés',
    flowSignal: 'Señal de posicionamiento',
    score: 'Puntuación',
    scoreNote: 'La puntuación es la media de las dos.',
  },
  locked: {
    indicator_detail: {
      title: 'Detalle por indicador',
      body: 'El cuadro completo de tipos, los ocho mercados de futuros y el desglose de señales, con el mismo detalle que el del estrés, que está abierto como muestra.',
    },
    full_archive: {
      title: 'Archivo completo',
      body: 'Ediciones de los últimos 30 y 90 días, con todos los cambios de régimen.',
    },
    cta: 'Ver Premium',
  },
  history: {
    eyebrow: 'Archivo',
    title: 'Ediciones anteriores',
    windows: { '7d': '7 días', '30d': '30 días', '90d': '90 días' },
    windowHint: 'Muestra las ediciones de este periodo',
    lockedHint: 'Abre Premium',
    loading: 'Cargando el archivo…',
    error: 'No se ha podido cargar el archivo.',
    empty: 'Todavía no hay ediciones en este periodo.',
    editions: 'Ediciones',
    regimeChanges: 'Cambios de régimen',
    changed: 'Cambio de régimen',
    reconstructed: 'Reconstruida',
    reconstructedNote: (count) =>
      count === 1
        ? '1 de estas ediciones se reconstruyó después, solo con los datos ya publicados en su fecha.'
        : `${count} de estas ediciones se reconstruyeron después, solo con los datos ya publicados en cada fecha.`,
    showAll: (count) => `Ver las ${count}`,
    showFewer: 'Ver menos',
    score: 'Puntuación',
  },
  sources: {
    eyebrow: 'Fuentes',
    title: 'Datos públicos y oficiales',
    latest: (date) => `Último dato: ${date}`,
    next: (date) => `Próximo dato previsto: ${date}`,
    openHint: 'Abre la fuente en el navegador',
  },
  method: {
    eyebrow: 'Método',
    title: 'Cómo se calcula la lectura',
    intro:
      'DineralFlow publica como mucho una edición al día. Se construye solo con datos públicos de organismos oficiales y describe lo que muestran esos datos. No predice precios ni es un consejo.',
    sections: [
      {
        title: 'Los datos',
        paragraphs: [
          'Estrés financiero: el índice de estrés financiero de la Office of Financial Research, que depende del Tesoro de EE. UU. Es diario y se publica con dos días hábiles de retraso.',
          'Tipos de interés: las curvas de rendimiento que publica cada día el Tesoro de EE. UU., nominales y descontada la inflación.',
          'Posicionamiento: el informe semanal Commitments of Traders de la CFTC. Recoge las posiciones de cada martes y se publica el viernes siguiente.',
        ],
      },
      {
        title: 'Cada cifra frente a su propia historia',
        paragraphs: [
          `Ninguna cifra se juzga con una escala fija. Cada una se compara con sus propios valores de los últimos tres años, y eso dice dónde está: más alta que el 80${NBSP}% de ellos, más baja que el 90${NBSP}%, etcétera.`,
          `Una posición se marca como extrema cuando está por encima del 90${NBSP}% o por debajo del 10${NBSP}% de sus últimos tres años.`,
        ],
      },
      {
        title: 'Las ocho señales',
        paragraphs: [
          'Cada señal va de −100 a +100. Un valor positivo apoya el apetito por el riesgo y uno negativo apunta a la cautela. Entre −20 y +20 cuenta como neutral.',
          'Dos salen del estrés: su nivel y cómo se ha movido en un mes. Las dos usan la media de los cinco últimos valores, porque el índice se mueve mucho de un día para otro. Un estrés bajo y un estrés que baja apoyan el apetito por el riesgo.',
          'Seis salen del posicionamiento, y cada una mide lo inusual que han sido las últimas cuatro semanas: la bolsa de EE. UU., las tecnológicas de EE. UU. y los mercados emergentes como activos de riesgo; los bonos del Tesoro, el dólar y el oro como activos defensivos. El dinero que entra en un activo defensivo cuenta en contra del apetito por el riesgo.',
          'El petróleo y el bitcoin se muestran como contexto y no cuentan.',
        ],
      },
      {
        title: 'La puntuación y el régimen',
        paragraphs: [
          'La señal de estrés es la media de sus dos señales. La señal de posicionamiento es la mitad de la diferencia entre los activos de riesgo y los defensivos. La puntuación es la media de ambas.',
          'El régimen pasa a apetito por el riesgo cuando la puntuación llega a +25 y a aversión al riesgo cuando llega a −25. Solo vuelve a lectura mixta cuando la puntuación regresa al tramo de ±10, para que los movimientos pequeños no cambien la etiqueta cada día.',
        ],
      },
      {
        title: 'Qué significan los recuentos',
        paragraphs: [
          'El número de señales que apuntan en la misma dirección indica cuánto coinciden los datos. No es una probabilidad ni dice nada de lo que pasará después.',
          'La cobertura indica cuántos de los trece indicadores se han podido calcular: dos de estrés, ocho de posicionamiento y tres de tipos. Si una fuente se retrasa, la lectura lo dice y se marca como parcial.',
          'Los tipos se muestran como contexto y no cuentan para la puntuación.',
        ],
      },
      {
        title: 'Límites',
        paragraphs: [
          'Los datos llegan con retraso: el estrés, dos días hábiles; el posicionamiento, hasta una semana. La lectura describe el pasado reciente, no este minuto.',
          'Una edición no cambia una vez publicada. Las marcadas como reconstruidas se calcularon después, solo con los datos que ya estaban publicados en su fecha.',
          'Las fechas previstas para la próxima edición y los próximos datos siguen el calendario habitual de cada fuente y no tienen en cuenta los festivos de EE. UU., así que pueden variar un día.',
        ],
      },
    ],
  },
  paywall: {
    title: 'DineralFlow Premium',
    subtitle: 'Más detalle sobre la misma lectura. Sin anuncios y sin crear una cuenta.',
    includes: 'Qué añade Premium',
    stillFree: 'La lectura diaria, sus claves, el detalle del estrés y las fuentes siguen siendo gratis.',
    plans: 'Planes',
    planNames: { annual: 'Anual', monthly: 'Mensual' },
    price: (plan, price) => (plan === 'annual' ? `${price} al año` : `${price} al mes`),
    perMonth: (price) => `Equivale a ${price} al mes`,
    trial: (count, unit) => {
      const units: Record<TrialUnit, [string, string]> = {
        day: ['día', 'días'],
        week: ['semana', 'semanas'],
        month: ['mes', 'meses'],
        year: ['año', 'años'],
      };
      return `${count} ${units[unit][count === 1 ? 0 : 1]} de prueba gratis`;
    },
    thenPrice: (plan, price) => (plan === 'annual' ? `Después, ${price} al año.` : `Después, ${price} al mes.`),
    subscribe: 'Suscribirme',
    startTrial: 'Empezar la prueba gratis',
    purchaseHint: 'Abre la hoja de compra de la App Store',
    renewal:
      'La suscripción se renueva automáticamente salvo que la canceles al menos 24 horas antes de que acabe el periodo. Puedes gestionarla o cancelarla en los ajustes de tu cuenta de Apple.',
    trialTerms: 'Si cancelas al menos 24 horas antes de que termine la prueba, no se te cobra nada.',
    sampleNotice: 'Modo de desarrollo: estos precios son de ejemplo y no se cobra nada.',
    loadingOffers: 'Cargando precios…',
    offersError: 'No se han podido cargar los precios.',
    unavailable: 'Las compras no están disponibles en esta versión de la app.',
    requiresNativeBuild: 'Las compras necesitan una compilación nativa de la app. No funcionan en Expo Go.',
    restore: 'Restaurar compras',
    restoreHint: 'Recupera una suscripción comprada con esta cuenta de Apple',
    activeTitle: 'Premium está activo',
    activePlan: (plan) => (plan === 'annual' ? 'Plan anual' : 'Plan mensual'),
    renewsOn: (date) => `Se renueva el ${date}`,
    endsOn: (date) => `Termina el ${date} y no se renovará`,
    trialUntil: (date) => `Prueba gratis hasta el ${date}`,
    mockActive: 'Suscripción de prueba (modo de desarrollo)',
    manage: 'Gestionar la suscripción',
    resetToFree: 'Volver al plan gratis',
    legal: 'Legal',
    terms: 'Términos de uso',
    privacy: 'Política de privacidad',
    notices: {
      purchased: 'Gracias. Premium ya está activo.',
      restored: 'Compra restaurada. Premium está activo.',
      nothing_to_restore: 'No hay ninguna suscripción activa que restaurar con esta cuenta de Apple.',
    },
    errors: {
      network_error: 'No hay conexión con la App Store. Vuelve a intentarlo.',
      payment_pending: 'El pago está pendiente de aprobación. Premium se activará cuando se confirme.',
      purchase_not_allowed: 'Este dispositivo no permite hacer compras.',
      product_unavailable: 'Este plan no está disponible ahora mismo.',
      store_problem: 'La App Store ha tenido un problema. Vuelve a intentarlo más tarde.',
      billing_unavailable: 'Las compras no están disponibles en esta versión de la app.',
      purchase_not_active:
        'La compra se ha completado, pero Premium todavía no aparece activo. Pulsa «Restaurar compras» dentro de unos minutos.',
      fallback: 'No se ha podido completar la operación. Vuelve a intentarlo.',
    },
  },
  legal: {
    eyebrow: 'Legal',
    terms: {
      title: 'Términos de uso',
      body: 'DineralFlow es una herramienta informativa. Describe datos públicos de mercado y no ofrece asesoramiento financiero personal ni ejecuta operaciones.',
      points: [
        'No garantizamos que el servicio esté siempre disponible, que no tenga errores ni que llegue sin retraso.',
        'Las fuentes pueden retrasarse, dejar de publicar o revisar sus datos más adelante.',
        'Premium es una suscripción de renovación automática que se vende a través de la App Store. Apple gestiona el pago, la renovación y los reembolsos.',
        'Antes de tomar una decisión financiera, comprueba la información por tu cuenta y valora pedir asesoramiento independiente.',
      ],
    },
    privacy: {
      title: 'Política de privacidad',
      body: 'DineralFlow no tiene cuentas. No te pide tu nombre, tu correo ni ningún otro dato personal.',
      points: [
        'En tu dispositivo la app guarda el idioma que elegiste, la última lectura recibida y si Premium está activo.',
        'Para obtener la lectura, la app consulta nuestro servidor. La petición no lleva ningún identificador tuyo ni de tu dispositivo. Como cualquier servicio de internet, el servidor ve la dirección IP de la conexión.',
        'Las compras las gestiona Apple. Para comprobar la suscripción usamos RevenueCat, que recibe un identificador anónimo de la instalación, datos técnicos de la app y del dispositivo, y los datos de la compra.',
        'La app no tiene publicidad, y no añadimos herramientas propias de analítica ni de seguimiento.',
      ],
    },
    sources: {
      title: 'Fuentes y atribución',
      body: 'La lectura se construye solo con datos públicos de organismos oficiales de Estados Unidos. DineralFlow no está afiliada a ellos ni cuenta con su respaldo.',
      points: [
        'Office of Financial Research (Tesoro de EE. UU.): índice de estrés financiero.',
        'Departamento del Tesoro de EE. UU.: curvas diarias de rendimiento, nominales y reales.',
        'Commodity Futures Trading Commission: informes semanales Commitments of Traders.',
        'Cada edición muestra la fecha del último dato de cada fuente.',
      ],
    },
    disclaimer: {
      title: 'Aviso financiero',
      body: 'DineralFlow no es un bróker ni un asesor financiero. La lectura describe datos públicos y no es una recomendación de comprar ni de vender nada.',
      points: [
        'La app no ejecuta operaciones ni da consejos adaptados a tu situación.',
        'La puntuación y los recuentos de señales resumen datos que ya son públicos. No son una probabilidad de ganar ni predicen precios.',
        'Los datos llegan con el retraso de cada fuente, así que la lectura describe el pasado reciente.',
        'Antes de tomar una decisión financiera, comprueba la información por tu cuenta y valora pedir asesoramiento independiente.',
      ],
    },
  },
};

export const COPY: Record<AppLanguage, AppCopy> = { en, es };

export function useCopy(): AppCopy {
  return COPY[useLanguage().language];
}

// Looks a failure code up in a table of messages, with a general fallback.
export function messageForCode(messages: Record<string, string>, code: string | null | undefined): string {
  return (code ? messages[code] : undefined) ?? messages.fallback;
}
