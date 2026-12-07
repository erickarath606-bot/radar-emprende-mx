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
const OUT = path.join(ROOT, 'documento', 'Informe_tecnico_Radar_Emprende_MX_v3.docx')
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
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [t('Plataforma web gratuita para estimar dónde se vende un producto en México, quién lo vende y a qué precio, con datos públicos', { size: 28, color: INK })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1000 }, children: [t('Versión 3 · diciembre de 2026', { size: 22, color: '5B6078' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Presenta:', { size: 22, color: '5B6078' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 300 }, children: [placeholder('[Tu nombre completo]')] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [placeholder('[Institución, carrera o programa]')] }),
  new Paragraph({ spacing: { before: 1600 } }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [t('Pachuca de Soto, Hidalgo · diciembre de 2026', { size: 22 })] }),
]

// ---------- preliminares ----------
const preliminares = [
  new Paragraph({ text: 'Resumen', heading: HeadingLevel.HEADING_1 }),
  p('Radar Emprende MX es un sitio web gratuito que construí para que una persona que quiere emprender escriba un producto y vea en qué estados de México lo buscan, cuántos negocios ya lo venden, quién puede surtirlo al mayoreo y a qué precio lo ofrecen las tiendas físicas y en línea. Ninguna fuente pública mexicana informa cuánto se vende de un producto por ciudad; por eso el sitio combina aproximaciones con nombre y fecha: Google Trends, el DENUE y tres levantamientos de INEGI, la API de Mercado Libre, la YouTube Data API, los precios de «Quién es Quién en los Precios» de Profeco y Google Shopping. Con ellas calcula un Índice de Oportunidad de 0 a 100 por estado y explica con una razón por qué un lugar parece tener o no tener mercado.'),
  p('La interfaz es un diseño propio: no parte de una plantilla, y su paleta, tipografía y composición se definieron para este proyecto. El desarrollo se hizo por etapas, con apoyo de un asistente de programación con inteligencia artificial y con pruebas automatizadas escritas antes del código. El sitio no depende de mi computadora: los datos se generan en servicios en la nube y el sitio se sirve desde Cloudflare, sin costo. La versión 3 pasa 198 pruebas automatizadas y se revisó en cinco anchos de pantalla. Al cierre, el proceso que actualiza los datos cada noche todavía no completa una corrida, y el informe lo declara como el principal pendiente.'),
  p([t('Palabras clave: ', { bold: true }), t('emprendimiento, datos abiertos, INEGI, Profeco, precios, diseño de interfaces, accesibilidad web.')]),
  new Paragraph({ text: 'Abstract', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  p('Radar Emprende MX is a free website I built so that aspiring entrepreneurs in Mexico can type a product and see which states search for it, how many businesses already sell it, who can supply it wholesale, and what physical and online stores charge for it. No Mexican public source reports unit sales by city, so the site combines named and dated proxies: Google Trends, INEGI\'s DENUE directory and three INEGI surveys, the Mercado Libre API, the YouTube Data API, Profeco\'s retail price survey and Google Shopping. From them it computes a 0–100 Opportunity Index per state and labels each state with an explicit reason.'),
  p('The interface is an original design, not a template. Development was staged, assisted by an AI coding assistant, with automated tests written before the code. Version 3 passes 198 automated tests and was checked at five screen widths. At the time of writing, the nightly data job has not yet completed a full run; the report names this as the main open issue.'),
  p([t('Keywords: ', { bold: true }), t('entrepreneurship, open data, INEGI, Profeco, retail prices, interface design, web accessibility.')]),
  new Paragraph({ children: [t('Índice', { bold: true, size: 32, color: ACCENT })], pageBreakBefore: true, spacing: { after: 240 } }),
  new TableOfContents('Índice', { hyperlink: true, headingStyleRange: '1-3' }),
]

// ---------- cuerpo ----------
const SITE_URL = SITE || 'https://radar-emprende.radar-emprende-worker.workers.dev'
const link = (u) => new ExternalHyperlink({ link: u, children: [t(u, { style: 'Hyperlink' })] })

const cuerpo = [
  h1('1. Introducción', false),
  h2('1.1 Origen de la idea'),
  p('La idea salió de una pregunta que escucho seguido entre personas que quieren poner un negocio pequeño: «¿y eso sí se vende?». La respuesta casi siempre se arma con lo que se ve en redes sociales, con lo que hace el vecino o con una corazonada. Mientras tanto, INEGI publica cada año un directorio de más de cinco millones de negocios con dirección, Profeco levanta cada quincena cientos de miles de precios en tiendas de todo el país y Google publica el interés de búsqueda por estado. Los datos existen; lo que falta es juntarlos y explicarlos en el idioma de quien va a arriesgar sus ahorros.'),
  p('De ahí el nombre: un radar no dice qué hacer, pero muestra qué hay alrededor antes de moverse. Me interesó que el sitio fuera gratuito y abierto porque las herramientas de estudio de mercado que hacen algo parecido cobran mensualidades en dólares y están pensadas para Estados Unidos.'),
  p('El proyecto creció por etapas, siguiendo lo que hacía falta al usarlo. Primero respondía dónde se busca un producto. Después pregunté quién lo vende ya, luego dónde conseguirlo al mayoreo y, al final, a cuánto lo venden otros. Cada pregunta se volvió una pestaña del sitio.'),
  h2('1.2 Planteamiento del problema'),
  p('Las cifras que ayudarían a decidir qué vender y dónde están dispersas y no responden la pregunta tal como la hace una persona que emprende. El interés de búsqueda está en Google Trends, la oferta registrada en el DENUE, el gasto de los hogares en la ENIGH, los precios de tienda en Profeco y la venta en línea en Mercado Libre y otras tiendas.'),
  p('Hay un límite que conviene decir desde el principio: ni INEGI, ni Mercado Libre, ni las redes sociales publican ventas exactas por producto y ciudad. Una herramienta que muestre «se venden 3 400 piezas en Pachuca» está inventando el dato. El problema que me propuse resolver fue más modesto y, creo, más útil: reunir aproximaciones honestas, decir de dónde sale cada número y explicar por qué un lugar parece tener o no tener mercado.'),
  h2('1.3 Objetivos'),
  h3('1.3.1 Objetivo general'),
  p('Desarrollar una plataforma web gratuita, pública y sin dependencia de un equipo personal que, a partir del nombre de un producto, muestre con datos públicos reales dónde se busca, quién lo vende, quién lo surte, a qué precio se ofrece y qué zonas de México no tienen mercado y por qué.'),
  h3('1.3.2 Objetivos específicos'),
  bullet('Construir un catálogo de productos típicos de emprendimiento con búsqueda tolerante a acentos y errores de escritura.'),
  bullet('Generar cada noche, sin intervención, un reporte por producto con interés de búsqueda, oferta en línea, negocios registrados, presencia en YouTube y un Índice de Oportunidad por estado.'),
  bullet('Mostrar en un mapa de México dónde se concentra la venta estimada, con filtros por monto y todas las cantidades en pesos mexicanos (MXN).'),
  bullet('Dar contacto de mayoristas y fabricantes registrados, y precios de referencia en tiendas físicas y en línea.'),
  bullet('Ayudar a fijar un precio de venta con una calculadora que descuente comisiones de tienda, costos fijos y envío.'),
  bullet('Cumplir el nivel AA de las pautas WCAG 2.1 y funcionar en un teléfono de 320 px de ancho.'),
  h2('1.4 Justificación'),
  p('INEGI y Profeco publican datos de muy buena calidad sin costo, y Google, Mercado Libre y YouTube ofrecen cuotas gratuitas suficientes para un proyecto de este tamaño. Un sitio que los combine y los explique en lenguaje llano baja la barrera para quien tiene poco capital y necesita equivocarse menos. La segunda razón es de método: quise comprobar que un sitio útil puede construirse y mantenerse sin pagar servidores, con un proceso ordenado de plan, pruebas y revisión.'),
  h2('1.5 Alcances y limitaciones'),
  p('El sitio cubre los 32 estados y un catálogo de 336 productos en 18 categorías. Las limitaciones más importantes son estas:'),
  bullet('Las «ventas estimadas» del mapa son rangos construidos con los vendidos que Mercado Libre muestra por publicación, multiplicados por el precio. No son ventas totales del mercado.'),
  bullet('Google Trends entrega interés relativo (0 a 100), no número de búsquedas, y limita las consultas seguidas.'),
  bullet('El DENUE solo registra negocios con local. Un proveedor que vende solo por internet no aparece.'),
  bullet('Profeco mide sobre todo alimentos, bebidas, higiene, medicinas, útiles y electrónicos; de los 336 productos del catálogo, alrededor de 40 tienen precio de Profeco.'),
  bullet('Google Shopping se consulta con un plan gratuito de 250 búsquedas al mes; el sitio se limita a 240 y guarda cada resultado 30 días.'),
  bullet('TikTok e Instagram no ofrecen una forma pública de consultar ventas o tiendas; el sitio solo enlaza a sus buscadores.'),

  h1('2. Marco de referencia'),
  h2('2.1 Fuentes de datos'),
  p('Elegí fuentes que cumplieran tres condiciones: ser gratuitas, tener un responsable identificable y poder citarse con fecha. La Tabla 1 resume qué mide cada una.'),
  ...table('Fuentes de datos utilizadas', ['Fuente', 'Qué mide', 'Nivel', 'Límite principal'], [
    ['Google Trends', 'Interés de búsqueda relativo, 5 años', 'Estado', 'No da volumen absoluto'],
    ['API de Mercado Libre México', 'Publicaciones, precios y rangos de vendidos', 'Ciudad del vendedor', 'Ventas exactas solo para el propio vendedor'],
    ['DENUE (INEGI)', 'Negocios registrados, con dirección y a veces teléfono y correo', 'Localidad', 'Solo negocios con local'],
    ['Censo 2020 (INEGI)', 'Población por estado y localidad', 'Localidad', 'Cifras de 2020'],
    ['ENIGH 2024 (INEGI)', 'Gasto trimestral de los hogares por rubro', 'Estado', 'Rubros amplios'],
    ['ENDUTIH 2024 (INEGI)', 'Hogares con internet', 'Estado', 'No mide compras en línea por producto'],
    ['YouTube Data API v3', 'Videos y vistas por palabra clave', 'País', 'Cuota diaria'],
    ['Quién es Quién en los Precios (Profeco)', 'Precios al público en 157 cadenas y centrales de abasto, 30 estados', 'Tienda', 'Unos 750 productos, sobre todo de consumo básico'],
    ['Google Shopping (por medio de SerpApi)', 'Precios en tiendas en línea de México', 'País', '250 consultas gratis al mes'],
  ], [2300, 3060, 1300, 2700], 'Elaboración propia con base en la documentación de cada proveedor (Google, 2026; INEGI, 2021, 2025a, 2025b, 2026; Mercado Libre, 2026; Profeco, 2026; SerpApi, 2026).'),
  h2('2.2 Índice de Oportunidad'),
  p('El índice resume en un número de 0 a 100 qué tan conveniente parece un estado para vender un producto. Para cada estado tomo cinco datos, los llevo a una escala de 0 a 1 con normalización mínimo-máximo y los sumo con los pesos de la Tabla 2. La competencia entra al revés: menos negocios por cada 100 mil habitantes suma más puntos.'),
  ...table('Pesos del Índice de Oportunidad', ['Dato', 'Peso', 'Cómo cuenta'], [
    ['Interés en Google', '20 %', 'Más interés, más puntos'],
    ['Población', '15 %', 'En escala logarítmica, para que la Ciudad de México no aplaste al resto'],
    ['Gasto de los hogares en el rubro', '15 %', 'Más gasto, más puntos'],
    ['Hogares con internet', '15 %', 'Más internet, más fácil vender en línea'],
    ['Competencia (negocios por 100 mil hab.)', '35 %', 'Al revés: menos negocios, más puntos'],
  ], [3600, 1100, 4660], 'Los pesos son una decisión de diseño, no un resultado empírico; están publicados en la página «Cómo leemos los datos» para que cualquiera pueda discutirlos.'),
  p('Si una fuente no respondió, su peso se reparte entre las demás y el sitio lo avisa. Cuando faltan a la vez el interés y la competencia, el índice no se calcula, porque solo mediría qué estados son grandes y ricos. Cada estado recibe además una razón con reglas simples y verificables: sin demanda, bajo poder de compra, población chica, brecha digital, mucha competencia, sin datos de competencia, hueco real o mercado normal.'),
  h2('2.3 Precios de referencia'),
  p('Para el precio conviene separar tres preguntas. Lo que cobra una tienda al público lo da Profeco; la central de abasto es lo más cercano al mayoreo que publica una fuente oficial. Lo que cobran las tiendas en línea lo da Google Shopping. Lo que queda en la bolsa después de vender lo calcula la calculadora, que resta la comisión de la tienda (de 10 % a 17 % en Mercado Libre, según la categoría), su costo fijo por venta de $25 MXN a $37 MXN más IVA en productos de menos de $299 MXN, y el envío que paga quien vende.'),
  h2('2.4 Accesibilidad y color'),
  p('Tomé como referencia las Pautas de Accesibilidad para el Contenido Web 2.1, nivel AA (W3C, 2018), que piden un contraste mínimo de 4.5:1 para texto normal. La paleta «Universal» usa los colores de Okabe e Ito (2008) en gráficas y la escala viridis (Smith y van der Walt, 2015) en el mapa. Ninguna razón ni categoría se comunica solo con color.'),

  h1('3. Metodología y desarrollo'),
  h2('3.1 Enfoque de trabajo'),
  p('El código se escribió con apoyo de un asistente de programación con inteligencia artificial (Claude, de Anthropic). Mi papel fue el de quien dirige un equipo: definí qué hacía falta, diseñé la interfaz, aprobé cada plan, revisé el resultado en el navegador y decidí qué se publicaba. Los detalles internos del proceso (instrucciones, configuraciones y llaves de acceso) se mantienen fuera de este informe.'),
  p('El método fue el mismo en todas las etapas: primero se escribe qué se va a construir, luego una prueba automatizada que falla, después el código mínimo para que pase y, al final, una revisión independiente de calidad y de seguridad. Cuando una decisión no estaba en el plan, se registraba con su costo en caso de resultar equivocada.'),
  ...figure('fig_proceso_v3.png', 'Ciclo de trabajo que se repitió en cada etapa', 'Elaboración propia con Graphviz.', 380, 560),
  h2('3.2 Herramientas'),
  ...table('Herramientas del proyecto', ['Parte', 'Herramientas', 'Costo'], [
    ['Diseño', 'Figma (bocetos), maqueta navegable en HTML, guía de diseño escrita', 'Gratis'],
    ['Sitio web', 'React, Vite, TypeScript, MapLibre GL JS', 'Gratis'],
    ['Datos nocturnos', 'Python con pandas y httpx', 'Gratis'],
    ['Búsqueda en vivo y precios en línea', 'Cloudflare Workers y su almacén de datos', 'Gratis hasta 100 mil peticiones al día'],
    ['Automatización y publicación', 'GitHub Actions y Cloudflare', 'Gratis en repositorio público'],
    ['Pruebas', 'Vitest, Testing Library, pytest, Playwright, axe-core', 'Gratis'],
    ['Figuras de este informe', 'Graphviz, matplotlib y capturas automatizadas', 'Gratis'],
  ], [2700, 4960, 1700], 'Elegí solo herramientas de uso gratuito, porque el sitio tenía que funcionar sin pagar servidores.'),
  h2('3.3 Etapas del desarrollo'),
  p('El programa no se construyó de una vez. La Figura 2 muestra las cinco etapas y la Tabla 4 lo que cada una agregó y la decisión que más pesó en ella.'),
  ...figure('fig_etapas.png', 'Etapas del desarrollo de Radar Emprende MX', 'Elaboración propia con Graphviz.', 600, 200),
  ...table('Qué agregó cada etapa', ['Etapa', 'Qué agregó', 'Decisión clave'], [
    ['1. Base del sitio', 'Catálogo con autocorrector, ficha por producto, mapa por estado, Índice de Oportunidad, datos nocturnos', 'Mostrar rangos con fuente en lugar de ventas inventadas'],
    ['2. Publicación', 'Sitio en Cloudflare, búsqueda de productos fuera del catálogo', 'Nada depende de una computadora personal'],
    ['3. Negocios', 'Quién vende ya: tamaño, actividad y estado de cada negocio, con lista filtrable', 'Decir cuando una red social no publica el dato'],
    ['4. Proveedores y tiendas', 'Mayoristas y fabricantes con teléfono, correo y mapa; enlaces a 8 tiendas en línea', 'En el celular el contacto va antes que la dirección'],
    ['5. Precios y calculadora', 'Precios de Profeco, precios de Google Shopping y calculadora con comisión, costo fijo e IVA', 'Solo fuentes gratuitas, con tope de consultas'],
  ], [2000, 4360, 3000], 'Las etapas 1 a 3 se describieron en las versiones anteriores de este informe; la 4 y la 5 son nuevas en esta versión.'),
  p('En la etapa 5 hubo un desvío que vale la pena contar. El plan original era leer los precios directamente de la API de Mercado Libre, pero la cuenta con la que se iba a registrar la aplicación no tenía permiso para crear aplicaciones en esa plataforma. En lugar de esperar, se buscaron fuentes gratuitas que respondieran la misma pregunta: Profeco para tiendas físicas y Google Shopping para tiendas en línea. El resultado cubre más tiendas que la idea original, aunque Mercado Libre quedó solo como enlace.'),

  h1('4. Diseño de la interfaz'),
  h2('4.1 Diseño propio del front-end'),
  p('La interfaz es un diseño propio. No se partió de una plantilla ni de un kit de componentes: la estructura de pantallas, la paleta, la tipografía, el mapa y el comportamiento en teléfono se decidieron para este proyecto, pensando en una persona que lo abre desde el celular y no tiene formación en estadística. El rosa mexicano como color principal, los cuadros iguales por estado en el mapa y las pestañas que siguen el orden de las preguntas de quien emprende son decisiones propias, no valores por defecto de una librería.'),
  h2('4.2 De los bocetos a la maqueta'),
  p('Antes de escribir código diseñé en Figma la estructura de las pantallas: la portada con el buscador como elemento principal, la ficha de producto organizada en pestañas y el mapa de México como pieza central. Con esos bocetos se construyó una maqueta navegable en HTML con cinco paletas para comparar: Rosa mexicano, Agave, Talavera, Cempasúchil y Universal. Elegí el rosa mexicano como principal y pedí que cada visitante pudiera cambiar la paleta (Figura 3).'),
  ...figure('cap_paletas.png', 'Maqueta con el panel «Colores del sitio» abierto', 'Captura de la maqueta en 1440 px de ancho. El panel permite elegir paleta, color propio, modo claro u oscuro, contraste alto y tamaño de texto.'),
  h2('4.3 Sistema de diseño'),
  p('Las decisiones visuales quedaron escritas en una guía de diseño para que no cambiaran de una pantalla a otra (Tabla 5).'),
  ...table('Elementos del sistema de diseño', ['Elemento', 'Decisión', 'Motivo'], [
    ['Color principal', 'Rosa mexicano #D1006F (oscuro: #FF4FA3)', 'Identidad nacional sin clichés; contraste de 5.33:1 con texto blanco'],
    ['Texto y fondo', 'Tinta #1B1F3B sobre #F3F5F9', 'Contraste alto sin negro puro'],
    ['Títulos', 'Bricolage Grotesque 800', 'Carácter propio y buena lectura en tamaños grandes'],
    ['Texto', 'Atkinson Hyperlegible 400/700', 'Diseñada para baja visión (Braille Institute of America, 2019)'],
    ['Mapa', 'Cuadros por estado con 5 tonos del color principal', 'Cada estado pesa lo mismo visualmente'],
    ['Tablas en teléfono', 'La columna más útil va primero o a la derecha, siempre visible', 'En Proveedores el contacto; en Precios el precio'],
    ['Movimiento', 'Solo en respuesta a acciones; se apaga con «reducir movimiento»', 'Accesibilidad y rendimiento'],
  ], [1800, 3600, 3960], 'Las fuentes tipográficas se sirven desde el propio sitio para no hacer peticiones a servidores de terceros.'),
  h2('4.4 Cómo se construyó la interfaz'),
  p('La guía de diseño se tradujo a variables de CSS, de modo que cambiar de paleta solo cambia un puñado de valores y el mapa, las gráficas y los botones se ajustan solos. La escala del mapa mezcla el color principal con el fondo en el espacio de color OKLab, lo que evita que el rosa vire a morado en modo oscuro. Cada pantalla se programó como componentes de React pequeños y reutilizables: la misma tabla, el mismo campo de dinero y la misma nota de fuente aparecen en todas las pestañas.'),
  p('Cada cambio visual se revisó en un navegador real en 320, 390, 768, 1024 y 1440 px de ancho. La Figura 4 muestra la portada y la Figura 5 la ficha de un producto.'),
  ...figure('cap_inicio.png', 'Portada del sitio con la paleta Rosa mexicano', 'Captura automatizada a 1440 px de ancho.'),
  ...figure('cap_ficha.png', 'Ficha de «Velas aromáticas» con la paleta Universal', 'Captura a 1024 px. Cada cifra lleva su fuente y fecha al pie.'),
  h2('4.5 Pestañas nuevas de la versión 3'),
  p('La pestaña Proveedores muestra mayoristas, fabricantes y productores registrados en el DENUE con botones para llamar, escribir un correo o abrir su ubicación en Google Maps (Figura 6). En la captura, los teléfonos y correos aparecen difuminados: son datos públicos del directorio de INEGI, pero no hace falta repetirlos en este documento.'),
  ...figure('cap_proveedores.png', 'Pestaña Proveedores para «Piñatas»', 'Captura a 1024 px. De 4 156 negocios relacionados, el sitio muestra 150 con dirección. Contactos difuminados a propósito.', 560, 560),
  p('La pestaña Precios reúne dos fuentes. Arriba, los precios de Profeco por presentación, con el precio típico, el rango, el precio en central de abasto y las cadenas más baratas. Abajo, los precios de tiendas en línea, que se piden con un botón para no gastar consultas en visitas que no las necesitan (Figura 7). En el teléfono, la tienda va debajo del nombre del producto para que el precio siempre se vea (Figura 8).'),
  ...figure('cap_precios.png', 'Pestaña Precios para «Velas aromáticas»', 'Captura a 1024 px. Profeco no mide velas, y la página lo dice; los precios en línea vienen de Google Shopping.', 560, 640),
  ...figure('cap_precios_movil.png', 'Precios en tiendas en línea en un teléfono de 390 px', 'Captura automatizada.', 260, 600),
  p('La calculadora de la pestaña Oportunidad toma como precio inicial el típico de Profeco o de Mercado Libre, y descuenta la comisión de la tienda, el costo fijo con IVA y el envío para decir cuántas piezas al mes cubren los gastos fijos (Figura 9).'),
  ...figure('cap_calculadora.png', 'Calculadora de arranque con precio tomado de Profeco', 'Captura a 1024 px para «Cerveza»: el precio de $203 MXN se precargó con el típico de Profeco.', 320, 640),

  h1('5. Arquitectura e implementación'),
  h2('5.1 Arquitectura general'),
  p('La condición más fuerte del proyecto era que el sitio no dependiera de que mi computadora estuviera encendida. La Figura 10 muestra cómo se resolvió: todo corre en servicios gratuitos de GitHub y Cloudflare.'),
  ...figure('fig_arquitectura_v3.png', 'Arquitectura de Radar Emprende MX, versión 3', 'Elaboración propia con Graphviz. Las líneas punteadas son consultas que se hacen en el momento.', 624, 600),
  h2('5.2 Datos nocturnos'),
  p('Cada noche, GitHub Actions ejecuta un programa en Python que atiende primero los términos que la gente buscó fuera del catálogo y después actualiza los productos del catálogo con datos más viejos. Para cada producto consulta las fuentes, calcula densidades por cada 100 mil habitantes, el índice y los puntos del mapa, y guarda un archivo de datos. Una vez al mes, el mismo proceso revisa si Profeco publicó un archivo nuevo; solo entonces lo descarga (unos 75 MB comprimidos), conserva el último mes y lo resume por producto y presentación.'),
  h2('5.3 Sitio web'),
  p('La ficha de producto tiene nueve pestañas: Resumen, Mapa, Negocios, Proveedores, Precios, En línea, Competencia, Redes y Oportunidad. Todas las cantidades de dinero pasan por una sola función que escribe pesos con la convención mexicana y el sufijo MXN, y una prueba recorre las pestañas y falla si aparece un signo de pesos sin «MXN». El mapa de puntos se descarga solo cuando la persona abre esa pestaña, para que la primera carga sea ligera.'),
  h2('5.4 Búsqueda en vivo y precios en línea'),
  p('Cuando alguien busca algo fuera del catálogo, un Worker de Cloudflare consulta en ese momento las fuentes que lo permiten, calcula un índice provisional y anota el término para el proceso nocturno. El mismo Worker atiende los precios de Google Shopping: lleva la cuenta de consultas del mes, se detiene antes de llegar al límite del plan gratuito y guarda cada resultado 30 días, de modo que buscar dos veces lo mismo no gasta una consulta nueva. Antes de mostrar un resultado, elimina ofertas repetidas y descarta enlaces que no sean de páginas web normales.'),
  h2('5.5 Seguridad'),
  p('Ninguna llave de acceso vive en el código: todas se guardan como secretos en GitHub o Cloudflare, y no se reproducen en este informe. Como cualquier persona puede escribir un término y ese término termina publicado, el sistema lo valida dos veces y rechaza caracteres extraños y temas prohibidos. Hay topes de consultas por persona y por día para que nadie agote las cuotas gratuitas. Los enlaces que vienen de tiendas o de negocios se revisan antes de mostrarse: solo se aceptan páginas web, teléfonos con un número válido de dígitos y correos con forma de correo.'),

  h1('6. Pruebas y resultados'),
  h2('6.1 Pruebas automatizadas'),
  p('Todo el código se escribió con desarrollo guiado por pruebas (Beck, 2003): primero la prueba, luego el código. La Tabla 6 muestra el estado al cierre de la versión 3.'),
  ...table('Pruebas automatizadas al cierre de la versión 3', ['Parte', 'Herramienta', 'Pruebas', 'Resultado'], [
    ['Sitio web', 'Vitest + Testing Library', '98', 'Todas pasan'],
    ['Datos nocturnos', 'pytest', '67', 'Todas pasan'],
    ['Búsqueda en vivo y precios en línea', 'Vitest', '33', 'Todas pasan'],
    ['Total', '', '198', 'Todas pasan'],
  ], [3000, 2760, 1500, 2100], 'En la versión 2 eran 172 pruebas.'),
  h2('6.2 Verificación visual y accesibilidad'),
  p('Las pantallas nuevas se revisaron en el sitio publicado en 320, 390, 768, 1024 y 1440 px, midiendo si algo se salía de la pantalla, y con axe-core para las reglas de WCAG 2.1 AA. Proveedores y Precios pasaron sin desbordes ni errores graves. En la pestaña Oportunidad, axe-core marcó una etiqueta verde de «favorable» con contraste insuficiente; viene de la versión anterior y queda pendiente.'),
  h2('6.3 Fallas encontradas al probar en vivo'),
  p('Las pruebas automatizadas no lo encuentran todo. Al usar el sitio publicado aparecieron cuatro fallas que se corrigieron, cada una con una prueba que primero falló:'),
  bullet('En el teléfono, la columna de contacto de Proveedores quedaba fuera de la pantalla. Se movió antes que la dirección.'),
  bullet('Google Shopping repetía la misma oferta varias veces. Ahora se muestra una sola.'),
  bullet('En un teléfono de 390 px no se veía el precio de las tiendas en línea, y un nombre de tienda muy largo y sin espacios empujaba la tabla fuera de la pantalla. La tienda ahora va debajo del producto y los nombres largos se parten.'),
  bullet('Al conectar Google Shopping, la consulta fallaba sin explicar por qué. Se agregó un registro del motivo y así se vio que la cuenta del servicio aún no estaba verificada.'),
  h2('6.4 Publicación'),
  p([t('El sitio está publicado en '), link(SITE_URL), t('. Cada cambio aprobado se publica solo, sin pasos manuales.')]),

  h1('7. Operación y continuidad'),
  h2('7.1 Funcionamiento sin mi computadora'),
  p('El sitio no vive en mi equipo. La página se sirve desde Cloudflare, la búsqueda en vivo corre en un Worker de Cloudflare y la actualización de datos corre en GitHub Actions. Si mi computadora está apagada, el sitio sigue abierto para cualquiera que tenga el enlace, desde cualquier teléfono.'),
  h2('7.2 Cuánto tiempo y con qué límites'),
  p('No tiene fecha de vencimiento: sigue funcionando mientras existan las cuentas de Cloudflare y GitHub del proyecto. Todo opera en planes gratuitos, con los límites de la Tabla 7.'),
  ...table('Límites de los planes gratuitos', ['Servicio', 'Límite', 'Qué pasa al llegar'], [
    ['Cloudflare (sitio y Worker)', '100 mil peticiones al día', 'Las peticiones de más fallan hasta el día siguiente'],
    ['GitHub Actions', 'Sin límite de minutos en repositorio público', 'Apaga las tareas programadas tras 60 días sin cambios en el repositorio'],
    ['Google Shopping (SerpApi)', '250 consultas al mes; el sitio usa hasta 240', 'Avisa que se acabaron las consultas del mes'],
    ['Profeco', 'Archivo anual que se actualiza cada mes', 'Ninguno: es un archivo público'],
  ], [2600, 3200, 3560], 'Límites vigentes en diciembre de 2026 según la documentación de cada servicio.'),
  h2('7.3 Riesgos y pendientes'),
  p('Hay tres riesgos que no quiero presentar como resueltos:'),
  bullet('La actualización nocturna todavía no completa una corrida. Las dos corridas manuales del 6 de diciembre de 2026 se cortaron en el paso de generar datos al llegar al límite de tiempo. Por eso, al cierre de este informe solo 18 de los 336 productos del catálogo tienen ficha, y esas fichas se generaron sin datos de Mercado Libre, el DENUE ni YouTube. La búsqueda en vivo sí trae el DENUE y Google Shopping, pero el catálogo depende de que el proceso nocturno funcione. Es el pendiente más urgente.'),
  bullet('Si el proceso nocturno no vuelve a guardar datos, GitHub apagará la tarea programada a los 60 días y los datos quedarían congelados, aunque el sitio siga abierto.'),
  bullet('Google demandó a SerpApi en 2025 por la forma en que obtiene los resultados de búsqueda. Si el servicio cierra o cambia su plan gratuito, la sección de precios en línea dejaría de funcionar; el resto del sitio no depende de ella.'),

  h1('8. Conclusiones'),
  p('El objetivo general se cumplió con dos salvedades. La primera la declara el propio sitio: lo que muestra son aproximaciones con fuente, no ventas exactas. La segunda es de operación: el catálogo todavía no se llena solo cada noche. Los seis objetivos específicos tienen una función que los atiende y una prueba que lo demuestra; el del reporte nocturno es el único que funciona en el código y no todavía en producción.'),
  p('Lo que más cambió entre versiones no fue la técnica sino las preguntas. La versión 1 decía dónde se busca un producto; la 3 dice también quién lo vende, quién lo surte y a cuánto. Cada pregunta nueva salió de usar el sitio y notar qué faltaba para decidir. Varias de las fallas de esta versión solo aparecieron con datos reales en un teléfono real, y ninguna prueba las había previsto.'),
  p('Queda trabajo por hacer: que el proceso nocturno termine dentro del tiempo disponible, medir con usuarios si el Índice de Oportunidad ayuda a decidir, corregir el contraste de la etiqueta «favorable» y, cuando sea posible, volver a conectar los precios de Mercado Libre.'),

  new Paragraph({ text: 'Referencias', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  ref('Anthropic. (2026). Claude Code [Software]. ', 'https://www.anthropic.com/claude-code'),
  ref('Beck, K. (2003). Test-driven development: By example. Addison-Wesley.'),
  ref('Braille Institute of America. (2019). Atkinson Hyperlegible [Tipografía]. ', 'https://www.brailleinstitute.org/freefont/'),
  ref('Cloudflare. (2026). Cloudflare Workers documentation. ', 'https://developers.cloudflare.com/workers/'),
  ref('GitHub. (2026). Events that trigger workflows: schedule. ', 'https://docs.github.com/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule'),
  ref('Google. (2026). Google Trends. ', 'https://trends.google.com/'),
  ref('Instituto Nacional de Estadística y Geografía. (2021). Censo de Población y Vivienda 2020. ', 'https://www.inegi.org.mx/programas/ccpv/2020/'),
  ref('Instituto Nacional de Estadística y Geografía. (2025a). Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024. ', 'https://www.inegi.org.mx/programas/enigh/nc/2024/'),
  ref('Instituto Nacional de Estadística y Geografía. (2025b). Encuesta Nacional sobre Disponibilidad y Uso de Tecnologías de la Información en los Hogares (ENDUTIH) 2024. ', 'https://www.inegi.org.mx/programas/endutih/2024/'),
  ref('Instituto Nacional de Estadística y Geografía. (2026). Directorio Estadístico Nacional de Unidades Económicas (DENUE). ', 'https://www.inegi.org.mx/app/mapa/denue/'),
  ref('MapLibre. (2026). MapLibre GL JS [Software]. ', 'https://maplibre.org/'),
  ref('Mercado Libre. (2026). Mercado Libre developers. ', 'https://developers.mercadolibre.com.mx/'),
  ref('Okabe, M., & Ito, K. (2008). Color universal design (CUD): How to make figures and presentations that are friendly to colorblind people. ', 'https://jfly.uni-koeln.de/color/'),
  ref('Procuraduría Federal del Consumidor. (2026). Quién es Quién en los Precios: datos abiertos. ', 'https://datos.profeco.gob.mx/'),
  ref('SerpApi. (2026). Google Shopping API. ', 'https://serpapi.com/google-shopping-api'),
  ref('Smith, N. J., & van der Walt, S. (2015, julio). A better default colormap for Matplotlib [Presentación]. SciPy 2015, Austin, TX, Estados Unidos.'),
  ref('World Wide Web Consortium. (2018). Web Content Accessibility Guidelines (WCAG) 2.1. ', 'https://www.w3.org/TR/WCAG21/'),

  new Paragraph({ text: 'Anexo A. Puesta en marcha', heading: HeadingLevel.HEADING_1, pageBreakBefore: true }),
  p('Estos son los pasos, en orden, para publicar el sitio desde cero. Cada uno pide iniciar sesión en una cuenta propia, por lo que no puede automatizarse. Los nombres exactos de las llaves y los comandos están en la documentación interna del repositorio.'),
  step('Crear el repositorio público en GitHub.'),
  step('Crear una cuenta gratuita de Cloudflare y el almacén de datos del Worker.'),
  step('Crear los permisos de Cloudflare para publicar el sitio y para leer la cola de términos.'),
  step('Solicitar las llaves gratuitas del DENUE, de la YouTube Data API y de SerpApi; en SerpApi hay que verificar el correo y el teléfono antes de que la llave funcione.'),
  step('Guardar cada llave como secreto en GitHub o en Cloudflare, nunca en el código.'),
  step('Publicar el sitio y registrar la dirección del Worker en la configuración del sitio.'),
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
