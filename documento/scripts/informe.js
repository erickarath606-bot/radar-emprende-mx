// Genera el informe técnico de Radar Emprende MX en Word.
// Uso: node documento/scripts/informe.js [URL_DEL_SITIO]
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, TableOfContents, Table, TableRow, TableCell,
  WidthType, ShadingType, ImageRun, PageBreak, Footer, PageNumber, NumberFormat, LevelFormat, BorderStyle,
  ExternalHyperlink, HighlightColor, SectionType, TabStopType,
} = require('docx')

const ROOT = path.resolve(__dirname, '..', '..')
const FIG = path.join(ROOT, 'documento', 'figuras')
const OUT = path.join(ROOT, 'documento', 'Informe_tecnico_Radar_Emprende_MX_v2.docx')
const SITE = process.argv[2] || ''

const FONT = 'Arial'
const INK = '1B1F3B'
const ACCENT = 'D1006F'
const TEXT_W = 9360 // ancho útil en DXA (carta, márgenes 2.5 cm aprox.)

// ---------- ayudas ----------
const t = (text, o = {}) => new TextRun({ text, font: FONT, ...o })
function p(parts, o = {}) {
  const children = (Array.isArray(parts) ? parts : [parts]).map((x) => (typeof x === 'string' ? t(x) : x))
  return new Paragraph({ children, alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: 360 }, ...o })
}
const h1 = (text, brk = true) => new Paragraph({ text, heading: HeadingLevel.HEADING_1, pageBreakBefore: brk })
const h2 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_2 })
const h3 = (text) => new Paragraph({ text, heading: HeadingLevel.HEADING_3 })
const bullet = (parts) => p(parts, { numbering: { reference: 'vinetas', level: 0 }, spacing: { after: 60, line: 340 } })
const step = (parts) => p(parts, { numbering: { reference: 'pasos', level: 0 }, spacing: { after: 60, line: 340 } })
const placeholder = (text) => t(text, { highlight: HighlightColor.YELLOW })

let figN = 0
let tabN = 0

function pngSize(file) {
  const b = fs.readFileSync(file)
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

function figure(file, title, note, maxW = 600, maxH = 700) {
  figN += 1
  const full = path.join(FIG, file)
  const { w, h } = pngSize(full)
  const k = Math.min(maxW / w, maxH / h)
  return [
    new Paragraph({ children: [t(`Figura ${figN}. `, { bold: true }), t(title, { italics: true })], spacing: { before: 200, after: 80 }, keepNext: true }),
    new Paragraph({
      children: [new ImageRun({ type: 'png', data: fs.readFileSync(full), transformation: { width: Math.round(w * k), height: Math.round(h * k) }, altText: { title, description: title, name: file } })],
      alignment: AlignmentType.CENTER, keepNext: true,
    }),
    new Paragraph({ children: [t('Nota. ', { italics: true, size: 20 }), t(note, { size: 20 })], spacing: { after: 240 } }),
  ]
}

function table(title, header, rows, widths, note) {
  tabN += 1
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'C9CEDB' }
  const borders = { top: border, bottom: border, left: border, right: border }
  const cell = (text, i, head) => new TableCell({
    borders,
    width: { size: widths[i], type: WidthType.DXA },
    shading: head ? { fill: '1B1F3B', type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [t(text, { size: 20, bold: head, color: head ? 'FFFFFF' : INK })] })],
  })
  return [
    new Paragraph({ children: [t(`Tabla ${tabN}. `, { bold: true }), t(title, { italics: true })], spacing: { before: 200, after: 80 }, keepNext: true }),
    new Table({
      width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({ tableHeader: true, cantSplit: true, children: header.map((x, i) => cell(x, i, true)) }),
        ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((x, i) => cell(x, i, false)) })),
      ],
    }),
    new Paragraph({ children: [t('Nota. ', { italics: true, size: 20 }), t(note, { size: 20 })], spacing: { before: 80, after: 240 } }),
  ]
}

function ref(text, url) {
  const children = [t(text)]
  if (url) children.push(new ExternalHyperlink({ link: url, children: [t(url, { style: 'Hyperlink' })] }))
  return new Paragraph({ children, indent: { left: 720, hanging: 720 }, spacing: { after: 120, line: 360 } })
}

// ---------- portada ----------
const portada = [
  new Paragraph({ spacing: { before: 1400 } }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t('INFORME TÉCNICO DE PROYECTO', { size: 24, color: '5B6078', characterSpacing: 40 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 200 }, children: [t('Radar Emprende MX', { size: 56, bold: true, color: ACCENT })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1200 }, children: [t('Plataforma web gratuita para estimar dónde se vende un producto en México con datos públicos', { size: 28, color: INK })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Presenta:', { size: 22, color: '5B6078' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 300 }, children: [placeholder('[Tu nombre completo]')] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [placeholder('[Institución, carrera o programa]')] }),
  new Paragraph({ spacing: { before: 1600 } }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Pachuca de Soto, Hidalgo · diciembre de 2026', { size: 22 })] }),
]

// ---------- preliminares ----------
const preliminares = [
  new Paragraph({ text: 'Resumen', heading: HeadingLevel.HEADING_1 }),
  p('Radar Emprende MX es un sitio web gratuito y abierto que construí para que una persona que quiere emprender escriba un producto y vea en qué estados de México lo buscan, cuántos negocios ya lo venden, a qué precio se ofrece en línea y en qué lugares no parece haber nadie vendiéndolo. Ninguna fuente pública mexicana informa cuánto se vende de un producto por ciudad; por eso el sitio combina cinco aproximaciones con nombre y fecha: Google Trends, la API de Mercado Libre México, el DENUE de INEGI, la YouTube Data API y tres levantamientos de INEGI (Censo 2020, ENIGH 2024 y ENDUTIH 2024). Con ellas calcula un Índice de Oportunidad de 0 a 100 por estado y asigna a cada estado una razón explícita, por ejemplo «hueco real» o «bajo poder de compra».'),
  p('El código lo escribió Claude, el modelo de inteligencia artificial de Anthropic (Claude Opus 5.5), dentro de la aplicación de escritorio Claude, a partir de los requisitos, decisiones y diseños que yo le di. Yo bosquejé la interfaz en Figma, definí el alcance y aprobé cada etapa. El resultado tiene tres partes que no dependen de mi computadora: un trabajo nocturno en GitHub Actions que genera los datos, el sitio, servido como archivos estáticos desde Cloudflare Workers, y otro Worker de Cloudflare para búsquedas fuera del catálogo. La versión entregada pasa 154 pruebas automatizadas, se revisó en cinco anchos de pantalla y tres temas de color, y no presenta errores graves de accesibilidad según axe-core.'),
  p([t('Palabras clave: ', { bold: true }), t('emprendimiento, datos abiertos, INEGI, inteligencia artificial generativa, diseño de interfaces, accesibilidad web.')]),
  new Paragraph({ text: 'Abstract', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  p('Radar Emprende MX is a free, open website I built so that aspiring entrepreneurs in Mexico can type a product and see which states search for it, how many businesses already sell it, the price range it is offered at online, and where nobody seems to be selling it yet. No Mexican public source reports unit sales by city, so the site combines five named and dated proxies: Google Trends, the Mercado Libre Mexico API, INEGI\'s DENUE business directory, the YouTube Data API, and three INEGI surveys (2020 Census, ENIGH 2024, ENDUTIH 2024). From them it computes a 0–100 Opportunity Index per state and labels each state with an explicit reason.'),
  p('The code was written by Claude, Anthropic\'s AI model (Claude Opus 5.5), inside the Claude desktop app, from the requirements, decisions and designs I provided. I sketched the interface in Figma, set the scope and approved each stage. The delivered version passes 154 automated tests, was checked at five screen widths and three color themes, and shows no serious accessibility violations under axe-core.'),
  p([t('Keywords: ', { bold: true }), t('entrepreneurship, open data, INEGI, generative AI, interface design, web accessibility.')]),
  new Paragraph({ children: [t('Índice', { bold: true, size: 32, color: ACCENT })], pageBreakBefore: true, spacing: { after: 240 } }),
  new TableOfContents('Índice', { hyperlink: true, headingStyleRange: '1-3' }),
]

// ---------- cuerpo ----------
const urlText = SITE
  ? [t('El sitio está publicado en '), new ExternalHyperlink({ link: SITE, children: [t(SITE, { style: 'Hyperlink' })] }), t('. El trabajo nocturno lo actualiza cada día a las 2:00 a. m., hora del centro de México. Lo planeé para Cloudflare Pages, pero al publicarlo Cloudflare ya había integrado Pages dentro de Workers; el sitio quedó como archivos estáticos de un Worker, con el mismo costo cero y sin cambiar el código.')]
  : [t('Al cerrar este informe el sitio está listo para publicarse; la dirección será '), placeholder('https://radar-emprende.pages.dev'), t(' cuando termine la configuración de cuentas descrita en el Anexo A.')]

const cuerpo = [
  h1('1. Introducción', false),
  h2('1.1 Planteamiento del problema'),
  p('Quien empieza un negocio pequeño en México suele decidir qué vender y dónde con intuición y con lo que ve en redes. Las cifras que ayudarían existen, pero están dispersas: el interés de búsqueda está en Google Trends, la oferta registrada en el DENUE, el gasto de los hogares en la ENIGH y la venta en línea en las publicaciones de Mercado Libre. Ninguna de esas fuentes responde la pregunta tal como la hace una persona que emprende: ¿cuánto se vende esto y dónde?'),
  p('Hay además un límite que conviene decir desde el principio. Ni INEGI ni Mercado Libre ni las redes sociales publican ventas exactas por producto y ciudad. Cualquier herramienta que muestre «se venden 3 400 piezas en Pachuca» está inventando el dato. El problema que me propuse resolver fue más modesto y, creo, más útil: reunir aproximaciones honestas, decir de dónde sale cada número y explicar por qué un lugar parece tener o no tener mercado.'),
  h2('1.2 Objetivos'),
  h3('1.2.1 Objetivo general'),
  p('Desarrollar una plataforma web gratuita, pública y sin dependencia de mi equipo personal que, a partir del nombre de un producto, muestre con datos públicos reales dónde se busca, dónde se vende, quién lo vende ya y qué zonas de México no tienen mercado y por qué.'),
  h3('1.2.2 Objetivos específicos'),
  bullet('Construir un catálogo de productos típicos de emprendimiento con búsqueda tolerante a acentos y errores de escritura («¿Quisiste decir…?»).'),
  bullet('Generar cada noche, sin intervención, un reporte por producto con interés de búsqueda, oferta en línea, negocios registrados, presencia en YouTube y un Índice de Oportunidad por estado.'),
  bullet('Mostrar en un mapa de México las ciudades y localidades donde se concentran las ventas estimadas, con filtros de monto mínimo y máximo, y expresar todas las cantidades en pesos mexicanos (MXN).'),
  bullet('Permitir búsquedas fuera del catálogo con un resultado parcial inmediato y el reporte completo al día siguiente.'),
  bullet('Cumplir el nivel AA de las pautas WCAG 2.1 y ofrecer una paleta segura para personas con daltonismo.'),
  h2('1.3 Justificación'),
  p('Las herramientas comerciales de estudio de mercado cuestan entre cientos y miles de pesos al mes y casi siempre están pensadas para Estados Unidos. En cambio, INEGI publica datos de muy buena calidad sin costo, y las API de Mercado Libre, Google y YouTube tienen cuotas gratuitas suficientes para un proyecto de este tamaño. Un sitio que las combine y las explique en lenguaje llano baja la barrera de entrada para quien tiene poco capital y necesita equivocarse menos.'),
  p('La segunda razón es tecnológica. Quise probar hasta dónde llega hoy un asistente de programación con inteligencia artificial cuando se le dirige con método: plan escrito, pruebas antes del código y revisión independiente. Este informe documenta ese proceso con la misma franqueza con la que el sitio documenta sus datos.'),
  h2('1.4 Alcances y limitaciones'),
  p('El sitio cubre los 32 estados y un catálogo inicial de 336 productos en 18 categorías. Las limitaciones más importantes son estas:'),
  bullet('Las «ventas estimadas» del mapa son rangos construidos con los vendidos que Mercado Libre muestra por publicación («+100 vendidos») multiplicados por el precio. No son ventas totales del mercado.'),
  bullet('Google Trends entrega interés relativo (0 a 100), no número de búsquedas, y limita las consultas seguidas; por eso el catálogo se recorre por lotes de 60 productos por noche y tarda unas seis noches en actualizarse completo.'),
  bullet('El DENUE solo registra negocios con local y su API devuelve como máximo 1 000 por estado y consulta, de modo que en la Ciudad de México y el Estado de México subestima la competencia de productos muy comunes.'),
  bullet('TikTok e Instagram no ofrecen API pública de búsquedas; el sitio solo enlaza a sus buscadores.'),
  bullet('Sin llaves de acceso a las fuentes, el sitio funciona pero muestra únicamente lo que entrega Google Trends.'),

  h1('2. Marco de referencia'),
  h2('2.1 Fuentes de datos'),
  p('Elegí fuentes que cumplieran tres condiciones: ser gratuitas, tener un responsable identificable y poder citarse con fecha. La Tabla 1 resume qué mide cada una y su nivel geográfico.'),
  ...table('Fuentes de datos utilizadas', ['Fuente', 'Qué mide', 'Nivel', 'Límite principal'], [
    ['Google Trends', 'Interés de búsqueda relativo, 5 años', 'Estado', 'No da volumen absoluto'],
    ['API de Mercado Libre México', 'Publicaciones, precios, rangos de vendidos, estado del vendedor', 'Ciudad del vendedor', 'Ventas exactas solo para el propio vendedor'],
    ['DENUE (INEGI)', 'Negocios registrados por actividad, con dirección', 'Localidad', 'Solo negocios con local; 1 000 por estado'],
    ['Censo 2020 (INEGI)', 'Población por estado y localidad', 'Localidad', 'Cifras de 2020'],
    ['ENIGH 2024 (INEGI)', 'Gasto trimestral de los hogares por rubro', 'Estado', 'Rubros amplios'],
    ['ENDUTIH 2024 (INEGI)', 'Hogares con internet', 'Estado', 'No mide compras en línea por producto'],
    ['YouTube Data API v3', 'Videos y vistas por palabra clave', 'País', '10 000 unidades de cuota al día'],
  ], [2100, 3060, 1500, 2700], 'Elaboración propia con base en la documentación de cada proveedor (Google, 2026; INEGI, 2021, 2025a, 2025b, 2026; Mercado Libre, 2026).'),
  h2('2.2 Índice de Oportunidad'),
  p('El índice resume en un número de 0 a 100 qué tan conveniente parece un estado para vender un producto. Para cada estado tomo cinco datos, los llevo a una escala de 0 a 1 con normalización mínimo-máximo (el estado con el valor más bajo queda en 0 y el más alto en 1) y los sumo con los pesos de la Tabla 2. La competencia entra al revés: menos negocios por cada 100 mil habitantes suma más puntos.'),
  ...table('Pesos del Índice de Oportunidad', ['Dato', 'Peso', 'Cómo cuenta'], [
    ['Interés en Google', '20 %', 'Más interés, más puntos'],
    ['Población', '15 %', 'En escala logarítmica, para que la Ciudad de México no aplaste al resto'],
    ['Gasto de los hogares en el rubro', '15 %', 'Más gasto, más puntos'],
    ['Hogares con internet', '15 %', 'Más internet, más fácil vender en línea'],
    ['Competencia (negocios por 100 mil hab.)', '35 %', 'Al revés: menos negocios, más puntos'],
  ], [3600, 1100, 4660], 'Los pesos son una decisión de diseño, no un resultado empírico; están publicados en la página «Cómo leemos los datos» para que cualquiera pueda discutirlos.'),
  p('Si una fuente no respondió, su peso se reparte entre las demás y el sitio lo avisa. Hay un caso en el que decidí no calcular nada: cuando faltan a la vez el interés y la competencia, el índice solo mediría qué estados son grandes y ricos, y saldría igual para cualquier producto. Mostrar ese número habría sido engañoso.'),
  p('Cada estado recibe además una razón, evaluada en este orden: sin demanda (interés normalizado menor a 0.25), bajo poder de compra (gasto menor a 0.30), población chica (menor a 0.15), brecha digital (internet menor a 0.35), mucha competencia (mayor a 0.70), sin datos de competencia, hueco real (índice de 65 o más) y mercado normal. Las reglas son deliberadamente simples para que una persona sin formación estadística pueda verificarlas.'),
  h2('2.3 Accesibilidad y color'),
  p('Tomé como referencia las Pautas de Accesibilidad para el Contenido Web 2.1, nivel AA (W3C, 2018), que piden un contraste mínimo de 4.5:1 para texto normal. Para quien tiene daltonismo, la paleta «Universal» usa los colores de Okabe e Ito (2008) en gráficas y la escala viridis (Smith y van der Walt, 2015) en el mapa, que conserva el orden de claro a oscuro aunque se pierda el tono. Ninguna razón ni categoría se comunica solo con color: siempre va acompañada de texto.'),

  h1('3. Metodología y herramientas'),
  h2('3.1 Inteligencia artificial utilizada'),
  p('Desarrollé el proyecto con Claude, el modelo de inteligencia artificial de Anthropic, en su versión Claude Opus 5.5, operado desde la pestaña Code de la aplicación de escritorio Claude para Windows (Anthropic, 2026). En la práctica funcionó como un equipo de desarrollo al que yo dirigía: le describía lo que quería, me proponía un plan, yo lo aprobaba o lo corregía, y luego escribía el código, lo probaba y me mostraba el resultado en el navegador.'),
  p('Dentro de esa misma sesión, Claude lanzó dos agentes revisores independientes, también con el modelo Opus, que leyeron todo el código sin haber participado en escribirlo: uno revisó calidad y lógica, y el otro, seguridad. Usé además varias habilidades instaladas que le dan al modelo un método de trabajo concreto (Tabla 3).'),
  ...table('Habilidades de la IA empleadas y para qué', ['Habilidad', 'Para qué la usé'], [
    ['superpowers: brainstorming', 'Aclarar qué quería construir antes de diseñar'],
    ['superpowers: writing-plans y executing-plans', 'Partir el trabajo en 12 tareas con un registro de decisiones'],
    ['superpowers: test-driven-development', 'Escribir cada prueba antes del código y verla fallar'],
    ['frontend-design', 'Dirección visual: tipografía, color y composición propias del tema'],
    ['dataviz', 'Reglas de color y marcas para las gráficas del sitio y de este informe'],
    ['docx', 'Generar este documento con índice nativo de Word'],
  ], [3900, 5460], 'Las habilidades son instrucciones reutilizables que el modelo carga cuando la tarea lo pide; no son programas aparte.'),
  h2('3.2 Herramientas de desarrollo'),
  ...table('Tecnologías del proyecto', ['Parte', 'Herramientas', 'Costo'], [
    ['Datos nocturnos', 'Python 3, uv, pandas, httpx, pytrends, pytest', 'Gratis'],
    ['Sitio web', 'React 19, Vite 8, TypeScript, React Router, MapLibre GL JS, Vitest, Testing Library', 'Gratis'],
    ['Búsqueda en vivo', 'Cloudflare Workers y Workers KV, Wrangler', 'Gratis hasta 100 mil peticiones al día'],
    ['Automatización', 'GitHub Actions (cada noche y al publicar)', 'Gratis en repositorio público'],
    ['Publicación', 'Cloudflare Workers (archivos estáticos)', 'Gratis'],
    ['Verificación', 'Playwright con Chromium, axe-core', 'Gratis'],
    ['Diseño', 'Figma (bocetos), maqueta HTML, Graphviz y matplotlib (figuras)', 'Gratis en su plan básico'],
  ], [2100, 5560, 1700], 'Elegí solo herramientas de uso gratuito, porque el sitio tenía que funcionar sin pagar servidores.'),
  h2('3.3 Proceso de trabajo'),
  p('La Figura 1 resume el proceso. Lo más importante fue el orden: primero se escribió qué iba a hacer el sitio (PLAN.md), luego cómo se iba a ver (DESIGN.md) y después un plan de implementación en 12 tareas. En cada tarea la IA escribió primero una prueba automatizada, comprobó que fallaba, escribió el código mínimo para que pasara y volvió a correr todas las pruebas.'),
  ...figure('fig_proceso.png', 'Proceso que seguí con la IA, de la idea a la versión fusionada', 'Elaboración propia con Graphviz.', 380, 560),
  p('A mitad del desarrollo pedí cambios importantes: un mapa con los puntos de venta, filtros de monto mínimo y máximo, todo en pesos mexicanos y un autocorrector en el buscador. En lugar de improvisarlos, quedaron escritos como una sección nueva del plan y cada uno tuvo sus pruebas. Cada vez que la IA tomó una decisión que el plan no resolvía, la registró como «decisión» con su costo si resultaba equivocada; al final del proyecto había 29 decisiones registradas y yo las revisé.'),

  h1('4. Diseño de la interfaz'),
  h2('4.1 Bocetos en Figma'),
  p('Antes de que existiera una línea de código, diseñé en Figma la estructura de las pantallas: la portada con el buscador como elemento principal, la ficha de producto organizada en pestañas y el mapa de México como pieza central. Trabajar primero en Figma me permitió decidir la jerarquía (qué ve la persona en los primeros segundos) sin discutir todavía colores ni tipografías, y me dio una referencia concreta para revisar lo que la IA proponía.'),
  p('Con esos bocetos como guía, Claude construyó una maqueta navegable en HTML (diseno/mockup.html) con cinco paletas para comparar: Rosa mexicano, Agave, Talavera, Cempasúchil y Universal. Le pedí que la paleta fuera personalizable por cada visitante; la elección de la paleta principal se la delegué y propuso el rosa mexicano, que yo aprobé. La Figura 2 muestra el panel de colores tal como quedó.'),
  ...figure('cap_paletas.png', 'Maqueta con el panel «Colores del sitio» abierto', 'Captura de la maqueta en 1440 px de ancho. El panel permite elegir paleta, color propio, modo claro u oscuro, contraste alto y tamaño de texto.'),
  h2('4.2 Sistema de diseño'),
  p('Las decisiones visuales quedaron fijadas en el archivo DESIGN.md para que no cambiaran de una pantalla a otra. La Tabla 5 resume los elementos principales.'),
  ...table('Elementos del sistema de diseño', ['Elemento', 'Decisión', 'Motivo'], [
    ['Color principal', 'Rosa mexicano #D1006F (oscuro: #FF4FA3)', 'Color con identidad nacional sin recurrir a clichés; contraste de 5.33:1 con texto blanco'],
    ['Texto y fondo', 'Tinta #1B1F3B sobre #F3F5F9', 'Contraste alto sin negro puro'],
    ['Títulos', 'Bricolage Grotesque 800', 'Carácter propio y buena lectura en tamaños grandes'],
    ['Texto', 'Atkinson Hyperlegible 400/700', 'Diseñada para baja visión (Braille Institute of America, 2019)'],
    ['Mapa', 'Cuadros por estado (10 × 5) con 5 tonos del color principal', 'Cada estado pesa lo mismo visualmente, sin que Chihuahua domine por tamaño'],
    ['Mapa de negocios', 'Calles de OpenFreeMap con un punto oscuro por negocio del DENUE', 'Ubicación real sin pagar ni pedir llave; en modo oscuro cambia de estilo'],
    ['Formas', 'Radios de 6, 12 y 22 px según jerarquía', 'Distinguir chip, tarjeta y contenedor'],
    ['Movimiento', 'Solo en respuesta a acciones; se apaga con «reducir movimiento»', 'Accesibilidad y rendimiento'],
  ], [1800, 3600, 3960], 'Las fuentes se sirven desde el propio sitio para no hacer peticiones a servidores de terceros.'),
  h2('4.3 Del diseño al código'),
  p('Claude tradujo DESIGN.md a variables de CSS, de modo que cambiar de paleta solo cambia un puñado de valores y el mapa, las gráficas y los botones se ajustan solos. La escala del mapa se calcula mezclando el color principal con el fondo en el espacio de color OKLab, lo que evita que el rosa vire a morado en modo oscuro. Para la dirección visual se apoyó en la habilidad frontend-design, que exige justificar cada elección de tipografía y color frente al tema del proyecto en lugar de usar plantillas genéricas.'),
  p('La Figura 3 muestra la portada terminada y la Figura 4, la ficha de un producto con la paleta Universal.'),
  ...figure('cap_inicio.png', 'Portada del sitio con la paleta Rosa mexicano', 'Captura automatizada con Playwright a 1440 px de ancho.'),
  ...figure('cap_ficha.png', 'Ficha de «Velas aromáticas» con la paleta Universal', 'Captura a 1024 px. El aviso superior indica qué fuentes no respondieron; cada cifra lleva su fuente y fecha al pie.'),
  h2('4.4 Diseño para teléfono'),
  p('La mayoría de las personas a quienes va dirigido el sitio lo abrirán en un teléfono, así que cada pantalla se revisó en 320 y 390 px de ancho. En esos tamaños el menú baja a una segunda fila, el mapa reduce el espacio entre cuadros y las tablas anchas se desplazan horizontalmente dentro de su propio marco (Figura 5).'),
  ...figure('cap_movil.png', 'Portada en un teléfono de 390 px, modo oscuro', 'Captura automatizada con Playwright.', 300, 620),

  h1('5. Arquitectura e implementación'),
  h2('5.1 Arquitectura general'),
  p('La condición más fuerte del proyecto era que el sitio no dependiera de que mi computadora estuviera encendida. La Figura 6 muestra cómo lo resolví: todo corre en servicios gratuitos de GitHub y Cloudflare.'),
  ...figure('fig_arquitectura.png', 'Arquitectura de Radar Emprende MX', 'Elaboración propia con Graphviz. Las líneas punteadas son las consultas que el Worker hace en el momento.', 600, 600),
  h2('5.2 Datos nocturnos'),
  p('Cada noche a las 2:00 a. m. (hora del centro) GitHub Actions ejecuta un programa en Python que primero atiende hasta 40 términos que la gente buscó fuera del catálogo y después actualiza los 60 productos del catálogo con datos más viejos. Para cada producto consulta las fuentes, calcula densidades por cada 100 mil habitantes, el índice y los puntos del mapa, y guarda un archivo JSON. Si algo cambió, el programa hace un commit en el repositorio y eso dispara la publicación del sitio.'),
  p('La Figura 7 muestra cómo se reparte el catálogo inicial entre categorías. Alimentos concentra 61 productos porque es el giro más común de los negocios pequeños.'),
  ...figure('fig_catalogo.png', 'Productos del catálogo por categoría', 'Elaboración propia con matplotlib a partir de pipeline/catalogo.csv (336 productos).', 520, 520),
  h2('5.3 Sitio web'),
  p('El sitio es una aplicación de React 19 construida con Vite y TypeScript. Tiene cinco páginas: Inicio, Explorar, Comparar, Cómo leemos los datos y la ficha de producto con siete pestañas (Resumen, Mapa, Negocios, En línea, Competencia, Redes y Oportunidad). El mapa de puntos usa MapLibre GL JS con las calles de OpenFreeMap y se descarga solo cuando la persona abre esa pestaña, para que la primera carga sea ligera. Todas las cantidades de dinero pasan por una sola función de formato que escribe pesos con la convención mexicana y el sufijo MXN; una prueba recorre todas las pestañas y falla si aparece un signo de pesos sin «MXN».'),
  p('El buscador ignora acentos y mayúsculas y, cuando no encuentra el producto, propone la palabra más parecida («¿Quisiste decir salsa macha?»). La ficha incluye una calculadora que toma como precio inicial el punto medio de los precios de Mercado Libre y, además del punto de equilibrio, estima el ingreso y la ganancia del mes según las piezas que la persona espera vender y le dice si su precio queda abajo, dentro o arriba del rango típico. También hay favoritos guardados en el navegador, descarga en CSV y comparación de hasta tres productos.'),
  p('La pestaña Negocios responde a quién vende ya el producto. Junta los negocios con local del DENUE, las publicaciones de Mercado Libre y los videos de YouTube, y muestra qué porcentaje de los negocios es micro, pequeño, mediano o grande, a qué actividad se dedican y en qué estados se concentran. Debajo viene una lista con nombre, tamaño, dirección y enlaces a Google Maps y al sitio web de cada negocio, que se puede filtrar por nombre, ciudad o estado. La lista es una muestra de hasta 400 negocios repartida entre estados; los porcentajes, en cambio, usan todos los que devolvió el DENUE. Instagram y TikTok no publican cuántas tiendas existen, y la página lo dice en lugar de inventar una cifra.'),
  h2('5.4 Búsqueda en vivo'),
  p('Cuando alguien busca algo fuera del catálogo, el sitio llama a un Worker de Cloudflare que consulta en ese momento Mercado Libre, el DENUE y YouTube, calcula un índice provisional y anota el término en una cola. Esa misma noche el término entra al proceso completo y al día siguiente ya tiene mapa e interés de Google. El Worker guarda cada resultado 24 horas para no repetir consultas, o una hora si alguna fuente falló.'),
  h2('5.5 Seguridad'),
  p('Ninguna llave de acceso vive en el código: todas se guardan como secretos de GitHub o de Cloudflare. Como cualquier persona puede escribir un término y ese término termina publicado, el sistema lo valida dos veces (en el Worker y otra vez en la noche): solo acepta letras, números, espacios, punto, guion y apóstrofo, exige al menos una letra y rechaza una lista de términos de armas y drogas. Para que nadie agote las cuotas gratuitas, el Worker acepta 20 búsquedas nuevas por persona por hora y 80 en todo el sitio por día.'),

  h1('6. Pruebas y resultados'),
  h2('6.1 Pruebas automatizadas'),
  p('Todo el código se escribió con desarrollo guiado por pruebas (Beck, 2003): primero la prueba, luego el código. La Tabla 6 muestra el resultado final.'),
  ...table('Pruebas automatizadas al cierre del proyecto', ['Parte', 'Herramienta', 'Pruebas', 'Resultado'], [
    ['Sitio web', 'Vitest + Testing Library', '81', 'Todas pasan'],
    ['Datos nocturnos', 'pytest', '63', 'Todas pasan'],
    ['Búsqueda en vivo', 'Vitest', '28', 'Todas pasan'],
    ['Total', '', '172', 'Todas pasan'],
  ], [2600, 3160, 1500, 2100], 'Las pruebas de cálculo del Worker comparan su resultado contra el del programa en Python con los mismos datos, para que el índice salga igual en ambos lados.'),
  h2('6.2 Verificación visual y accesibilidad'),
  p('Un programa con Playwright abrió las cuatro páginas principales en 320, 390, 768, 1024 y 1440 px con las paletas Rosa claro, Rosa oscuro y Universal, tomó 60 capturas y midió si alguna página se salía horizontalmente de la pantalla. En la misma pasada, axe-core revisó las reglas de WCAG 2.1 AA.'),
  p('La primera revisión no salió limpia, y vale la pena decirlo: axe-core encontró texto blanco sobre rosa con contraste de 3.47:1 en el mapa, la portada se desbordaba 38 px en pantallas de 320 px y tres tablas con desplazamiento no se podían alcanzar con el teclado. Las tres fallas se corrigieron y la segunda pasada terminó sin desbordes ni errores graves. Las capturas también mostraron un problema que ninguna prueba automática detectó: con 336 productos, la página Comparar era un muro de botones. Le agregué un cuadro de búsqueda (Figura 8).'),
  ...figure('cap_comparar.png', 'Página Comparar en 390 px con el nuevo cuadro de búsqueda', 'Muestra 24 productos y los elegidos; el resto aparece al escribir.', 300, 620),
  h2('6.3 Revisión de código y de seguridad'),
  p('Los dos agentes revisores no encontraron fallas críticas, pero sí cinco problemas importantes de lógica y varios de seguridad. Los más relevantes, todos corregidos con una prueba que primero falló, fueron:'),
  bullet('Un estado donde el DENUE no respondía aparecía con cero negocios y, por lo tanto, como la mejor oportunidad. Ahora se marca como «sin dato».'),
  bullet('Productos sin datos de competencia subían a lo alto de la página Explorar solo porque la Ciudad de México es grande. Ahora no participan en ese ranking.'),
  bullet('Un término con diagonales podía alterar la dirección de la consulta al DENUE, y las llaves de acceso aparecían en los registros del proceso nocturno.'),
  bullet('Un nombre que empezara con «=» podía ejecutarse como fórmula al abrir el CSV en Excel.'),
  bullet('Al cambiar entre modo claro y oscuro, el mapa podía perder los puntos de los negocios, y un solo cuadro del mapa que no cargara lo pasaba para siempre al mapa simple de estados.'),
  bullet('Ya publicado apareció una falla que ninguna prueba había previsto: cuando un estado no tiene negocios del producto, INEGI contesta con el texto «No hay resultados.» y no con una lista vacía, y eso hacía caer el DENUE completo. Ahora ese estado cuenta como cero. La encontré porque el Worker anota en su registro el motivo de cada fuente caída.'),
  p('Algunas recomendaciones no las apliqué, y quedaron registradas con su costo: por ejemplo, no exigí que un término lo buscaran varias personas antes de publicarlo. Para un sitio pequeño me pareció suficiente la doble validación y el tope diario; si el sitio crece, esa decisión debe revisarse.'),
  h2('6.4 Publicación'),
  p(urlText),

  h1('7. Conclusiones'),
  p('El objetivo general se cumplió con una salvedad que el propio sitio declara: lo que muestra son aproximaciones con fuente, no ventas exactas. Los cinco objetivos específicos tienen una función que los atiende y una prueba que lo demuestra: el catálogo con autocorrector, el reporte nocturno, el mapa con filtros en pesos, la búsqueda en vivo y la accesibilidad AA.'),
  p('Sobre el uso de inteligencia artificial, mi conclusión es menos simple de lo que esperaba. La IA escribió prácticamente todo el código y lo hizo bien, pero lo que hizo confiable el resultado no fue la velocidad sino el método: el plan escrito, las pruebas antes del código y, sobre todo, la revisión por agentes que no habían escrito ese código. Esa revisión encontró errores que ni las 154 pruebas ni yo habíamos visto, como el del estado sin respuesta que parecía una oportunidad. Mi trabajo se desplazó de escribir código a decidir, revisar y diseñar, y no fue un trabajo menor.'),
  p('Queda trabajo pendiente: medir con usuarios reales si el Índice de Oportunidad ayuda a decidir, ajustar los pesos con esa evidencia, agregar precios de tiendas físicas de PROFECO y ampliar el catálogo con los términos que la gente más busque.'),

  new Paragraph({ text: 'Referencias', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  ref('Anthropic. (2026). Claude Code [Software]. ', 'https://www.anthropic.com/claude-code'),
  ref('Beck, K. (2003). Test-driven development: By example. Addison-Wesley.'),
  ref('Braille Institute of America. (2019). Atkinson Hyperlegible [Tipografía]. ', 'https://www.brailleinstitute.org/freefont/'),
  ref('Cloudflare. (2026). Cloudflare Workers documentation. ', 'https://developers.cloudflare.com/workers/'),
  ref('Google. (2026). Google Trends. ', 'https://trends.google.com/'),
  ref('Instituto Nacional de Estadística y Geografía. (2021). Censo de Población y Vivienda 2020. ', 'https://www.inegi.org.mx/programas/ccpv/2020/'),
  ref('Instituto Nacional de Estadística y Geografía. (2025a). Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024. ', 'https://www.inegi.org.mx/programas/enigh/nc/2024/'),
  ref('Instituto Nacional de Estadística y Geografía. (2025b). Encuesta Nacional sobre Disponibilidad y Uso de Tecnologías de la Información en los Hogares (ENDUTIH) 2024. ', 'https://www.inegi.org.mx/programas/endutih/2024/'),
  ref('Instituto Nacional de Estadística y Geografía. (2026). Directorio Estadístico Nacional de Unidades Económicas (DENUE). ', 'https://www.inegi.org.mx/app/mapa/denue/'),
  ref('MapLibre. (2026). MapLibre GL JS [Software]. ', 'https://maplibre.org/'),
  ref('Mercado Libre. (2026). Mercado Libre developers: API de búsqueda. ', 'https://developers.mercadolibre.com.mx/'),
  ref('Okabe, M., & Ito, K. (2008). Color universal design (CUD): How to make figures and presentations that are friendly to colorblind people. ', 'https://jfly.uni-koeln.de/color/'),
  ref('Smith, N. J., & van der Walt, S. (2015, julio). A better default colormap for Matplotlib [Presentación]. SciPy 2015, Austin, TX, Estados Unidos.'),
  ref('World Wide Web Consortium. (2018). Web Content Accessibility Guidelines (WCAG) 2.1. ', 'https://www.w3.org/TR/WCAG21/'),

  new Paragraph({ text: 'Anexo A. Puesta en marcha', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  p('Estos son los pasos, en orden, para publicar el sitio desde cero. Cada uno pide iniciar sesión en una cuenta propia, por lo que no puede automatizarse.'),
  step('Iniciar sesión en GitHub con gh auth login y crear el repositorio público.'),
  step('Crear una cuenta gratuita de Cloudflare, iniciar sesión con npx wrangler login y crear los espacios de almacenamiento RADAR_CACHE y RADAR_QUEUE.'),
  step('Crear dos tokens de Cloudflare: uno para publicar el sitio y el Worker, y otro solo para leer la cola.'),
  step('Solicitar las llaves gratuitas del DENUE, de la YouTube Data API y de Mercado Libre, y guardarlas como secretos.'),
  step('Publicar el sitio y registrar la dirección del Worker en la variable VITE_LIVE_URL.'),
  p('El detalle de cada comando está en el archivo README.md del repositorio.'),
]

// ---------- documento ----------
const footer = (fmt) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] })
const page = { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } }

const doc = new Document({
  creator: 'Radar Emprende MX',
  title: 'Informe técnico: Radar Emprende MX',
  description: 'Informe técnico del proyecto Radar Emprende MX',
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 24, color: INK } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true, color: ACCENT }, paragraph: { spacing: { before: 240, after: 240 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: INK }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 24, bold: true, italics: true, color: INK }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'vinetas', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'pasos', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [
    { properties: { page }, children: portada },
    { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } }, type: SectionType.NEXT_PAGE }, footers: { default: footer() }, children: preliminares },
    { properties: { page: { ...page, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } }, type: SectionType.NEXT_PAGE }, footers: { default: footer() }, children: cuerpo },
  ],
})

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf)
  console.log('escrito', OUT, `${figN} figuras, ${tabN} tablas`)
})
