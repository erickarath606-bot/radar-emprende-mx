const SOURCES = [
  { name: 'Google Trends', what: 'Interés de búsqueda de 0 a 100 en los últimos 5 años', level: 'Estado', every: 'Cada noche, por lotes', limit: 'Es interés relativo, no número de búsquedas ni de compras.' },
  { name: 'Mercado Libre', what: 'Publicaciones activas, precios y rangos de “vendidos” (por ejemplo, +500)', level: 'Ciudad del vendedor', every: 'Cada noche, por lotes', limit: 'Las ventas exactas solo las ve cada vendedor; usamos el rango que muestra la publicación.' },
  { name: 'DENUE (INEGI)', what: 'Negocios registrados por actividad, con dirección', level: 'Localidad', every: 'Cada noche, por lotes', limit: 'Solo negocios con local; no cuenta a quien vende por redes o desde casa. Trae como máximo 1 000 negocios por estado, así que en estados grandes (CDMX, Estado de México) se queda corto en productos muy comunes.' },
  { name: 'Censo 2020 (INEGI)', what: 'Población por estado y por localidad', level: 'Localidad', every: 'Fijo (2020)', limit: 'Las cifras son de 2020.' },
  { name: 'ENIGH 2024 (INEGI)', what: 'Gasto trimestral de los hogares por rubro', level: 'Estado', every: 'Fijo (2024)', limit: 'Mide rubros amplios (por ejemplo, alimentos), no productos sueltos.' },
  { name: 'ENDUTIH 2024 (INEGI)', what: 'Hogares con internet', level: 'Estado', every: 'Fijo (2024)', limit: 'Tener internet no significa comprar en línea.' },
  { name: 'YouTube', what: 'Videos y vistas por palabra clave', level: 'País', every: 'Cada noche, por lotes', limit: 'No hay dato por estado; TikTok e Instagram no ofrecen API pública.' },
]

const WEIGHTS = [
  { part: 'Interés en Google', weight: '20 %', note: 'Más interés, más puntos.' },
  { part: 'Población', weight: '15 %', note: 'En escala logarítmica, para que la Ciudad de México no aplaste al resto.' },
  { part: 'Gasto de los hogares en el rubro', weight: '15 %', note: 'Más gasto, más puntos.' },
  { part: 'Hogares con internet', weight: '15 %', note: 'Más internet, más fácil vender en línea.' },
  { part: 'Competencia (negocios por 100 mil habitantes)', weight: '35 %', note: 'Al revés: menos negocios, más puntos.' },
]

const RULES = [
  ['Sin demanda', 'el interés queda abajo de 0.25.'],
  ['Bajo poder de compra', 'el gasto en el rubro queda abajo de 0.30.'],
  ['Población chica', 'la población queda abajo de 0.15.'],
  ['Brecha digital', 'los hogares con internet quedan abajo de 0.35.'],
  ['Mucha competencia', 'la densidad de negocios queda arriba de 0.70.'],
  ['Sin datos de competencia', 'DENUE no devolvió negocios para el producto, así que no sabemos si hay hueco.'],
  ['Hueco real', 'pasa todos los filtros anteriores y el índice es de 65 o más.'],
  ['Mercado normal', 'ninguno de los casos anteriores.'],
]

export function Method() {
  return (
    <article className="prose">
      <h1>Cómo leemos los datos</h1>
      <p>
        Nadie publica cuánto se vende de un producto en cada ciudad: ni INEGI, ni Mercado Libre, ni las redes. Por eso
        este sitio no muestra ventas exactas. Junta datos públicos que se acercan a la respuesta y dice de dónde sale
        cada uno.
      </p>

      <h2>Fuentes</h2>
      <div className="table-scroll" role="region" aria-label="Fuentes de datos" tabIndex={0}>
        <table className="table">
          <thead>
            <tr><th scope="col">Fuente</th><th scope="col">Qué mide</th><th scope="col">Nivel</th><th scope="col">Se actualiza</th><th scope="col">Límite</th></tr>
          </thead>
          <tbody>
            {SOURCES.map((s) => (
              <tr key={s.name}>
                <th scope="row">{s.name}</th><td>{s.what}</td><td>{s.level}</td><td>{s.every}</td><td>{s.limit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Ventas estimadas en el mapa</h2>
      <p>
        Los puntos del mapa salen de las publicaciones de Mercado Libre: la ciudad del vendedor, el rango de vendidos
        que muestra cada publicación y su precio. Multiplicamos ambos y sumamos por ciudad, así que cada punto es un
        rango en pesos mexicanos (MXN), no una cifra exacta. Una ciudad con muchos negocios en DENUE y sin ventas en
        línea aparece con su número de negocios.
      </p>

      <h2>Índice de oportunidad (0 a 100)</h2>
      <p>
        Para cada estado normalizamos cinco datos entre 0 y 1 y los sumamos con estos pesos. Si una fuente no
        respondió, su peso se reparte entre las demás y la ficha lo avisa.
      </p>
      <table className="table">
        <thead><tr><th scope="col">Dato</th><th scope="col" className="num">Peso</th><th scope="col">Cómo cuenta</th></tr></thead>
        <tbody>
          {WEIGHTS.map((w) => (
            <tr key={w.part}><td>{w.part}</td><td className="num">{w.weight}</td><td>{w.note}</td></tr>
          ))}
        </tbody>
      </table>

      <h2>Por qué un estado sale como sale</h2>
      <p>
        Cada dato se pasa a una escala de 0 a 1, donde el estado con el valor más bajo queda en 0 y el más alto en 1.
        Revisamos las reglas en este orden y nos quedamos con la primera que se cumple:
      </p>
      <ol>
        {RULES.map(([name, rule]) => (
          <li key={name}><strong>{name}:</strong> {rule}</li>
        ))}
      </ol>
      <p>
        Un índice alto no garantiza ventas. Sirve para decidir dónde investigar primero: visita el lugar, pregunta
        precios y prueba con poco inventario.
      </p>
    </article>
  )
}
