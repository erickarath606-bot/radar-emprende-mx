# Radar Emprende MX — plan de estructura (borrador 1, 2026-12-06)

Nombre provisional. Plataforma web gratuita y pública donde un emprendedor joven escribe un producto ("velas aromáticas", "tenis de segunda mano", "salsa macha") y ve qué tanto se mueve, dónde, quién lo vende ya y dónde no hay nadie vendiéndolo.

## 1. Lo que hay que decir antes de diseñar

**Nadie publica cuánto se vende de un producto por ciudad.** Ni INEGI, ni Mercado Libre, ni las redes. Lo que sí existe, gratis y con nombre:

| Lo que el usuario quiere ver | Dato real que lo aproxima | Fuente | Nivel geográfico |
|---|---|---|---|
| ¿Cuánto interés hay? | Interés de búsqueda 0–100 a 5 años | Google Trends (pytrends hoy; API oficial alpha si nos aceptan) | Estado |
| ¿Cuánto se vende en línea? | Nº de publicaciones, precio, "+500 vendidos" en rangos (exacto solo con token del vendedor) | API de Mercado Libre México (app gratuita) | Estado del vendedor |
| ¿Quién lo vende ya? | Negocios por actividad SCIAN, con coordenadas | DENUE de INEGI (API con token gratis) | Municipio, localidad, punto |
| ¿Quién puede comprarlo? | Población, hogares, edad | Censo 2020 / API de indicadores INEGI | Municipio |
| ¿Cuánto gastan en esa categoría? | Gasto trimestral por hogar por rubro | ENIGH 2024 / ENG 2025 (INEGI), Data México | Estado |
| ¿Hay internet para venderles en línea? | % hogares con internet, compras en línea | ENDUTIH (INEGI) | Estado |
| ¿Cuánto cuesta en tiendas? | Precios por ciudad | PROFECO "Quién es Quién en los Precios" (datos.gob.mx) | Ciudad |
| ¿Se habla de él en redes? | Nº de videos y vistas por palabra clave | YouTube Data API (cuota gratis diaria) | País (no hay estado) |
| Contexto macro | Inflación, tipo de cambio | Banxico SIE (token gratis) | País / ciudad |

TikTok, Instagram y Facebook no dan datos de búsqueda por API pública. Se puede enlazar al TikTok Creative Center para que el usuario lo vea, pero no lo vamos a raspar (rompe sus términos y se cae).

Por eso la página **no dice "se venden 3 400 piezas en Pachuca"**. Dice "interés alto en Hidalgo, 12 negocios registrados en Pachuca para 314 mil habitantes, gasto de los hogares en esta categoría X". Cada número lleva su fuente y su fecha. Esa honestidad es parte del producto.

## 2. Funciones

### Núcleo (versión 1)
1. **Buscador de producto** con autocompletado sobre un catálogo curado (~300 productos típicos de emprendimiento) y búsqueda libre.
2. **Ficha del producto**
   - Tendencia de interés a 5 años + estacionalidad (meses fuertes).
   - Mapa de México por estado: interés de búsqueda (coropleta).
   - Mapa por municipio: competencia (negocios DENUE por 10 mil habitantes).
   - Mercado en línea: nº de publicaciones en ML, rango de precios, publicaciones con más ventas, estados de origen de vendedores.
   - Precio de referencia en tienda física (PROFECO, cuando aplique).
   - Redes: volumen de videos en YouTube y enlaces directos a TikTok/Instagram con la búsqueda armada.
3. **Índice de Oportunidad por zona** (0–100): cruza demanda (interés, población, gasto del hogar, internet) contra oferta (negocios existentes, vendedores en línea). Sale un ranking de "dónde conviene vender".
4. **Zonas sin mercado y por qué.** Para cada estado o municipio con poca oferta, la página clasifica la razón con reglas explícitas:
   - *Hueco real*: hay demanda y casi nadie vende → oportunidad.
   - *Sin demanda*: poco interés de búsqueda.
   - *Bajo poder de compra*: gasto del hogar en la categoría bajo el promedio nacional.
   - *Población chica*: el mercado no alcanza un mínimo.
   - *Brecha digital*: pocos hogares con internet → venta en línea difícil, venta física sí.
   - *Logística*: lejos de centros de envío (aprox. por distancia a la ciudad grande más cercana).
   La regla que se aplicó se muestra; no es una caja negra.
5. **Comparador**: dos o tres productos lado a lado.
6. **Explorar**: productos en subida este mes, por estado ("¿qué está creciendo en Oaxaca?").

### Mejoras que propongo
- **Calculadora de arranque**: precio sugerido, margen, punto de equilibrio con los precios reales observados.
- **Guardar y exportar**: favoritos en el navegador (sin cuentas) y descarga del reporte en PDF/CSV.
- **"Pídelo al radar"**: si buscas algo fuera del catálogo, se muestra lo que se puede consultar en vivo y el producto entra a la cola del próximo análisis nocturno; al día siguiente tiene ficha completa.
- **Glosario y método**: página que explica cada indicador y su límite, en lenguaje de alguien de 19 años.
- **Modo oscuro, móvil primero, funciona con mala conexión** (datos precalculados ligeros).
- Fase 2 opcional: resumen escrito por IA de cada ficha (con un modelo gratuito o local en el proceso nocturno, no en vivo).

## 3. Arquitectura (todo gratis, nada depende de tu computadora)

```
GitHub (repositorio público)
 ├── GitHub Actions — cada noche (cron) ejecuta los recolectores en Python:
 │     Trends · Mercado Libre · DENUE · YouTube · Banxico · PROFECO
 │     → calcula índices → escribe JSON/Parquet pequeños por producto
 ├── Cloudflare Pages — sirve el sitio estático + los JSON (CDN, sin límite de visitas)
 └── Cloudflare Worker (gratis, 100 mil peticiones/día)
       → búsqueda en vivo de productos fuera del catálogo
       → guarda las llaves de API en secreto (nunca en el navegador)
       → caché en Cloudflare KV para no gastar cuota
```

- **Por qué no un servidor con base de datos**: los planes gratis de Supabase/Render se duermen o pausan; un sitio estático + Worker no se duerme nunca.
- **Datos pesados (DENUE completo, censo)** se procesan en Actions y se guardan ya resumidos por municipio; el navegador solo baja lo que muestra.
- **Llaves**: INEGI, Banxico, YouTube y Mercado Libre se registran gratis y van como *secrets* de GitHub/Cloudflare.

### Pila técnica
- Frontend: React + Vite + TypeScript + Tailwind + shadcn/ui (kit web del equipo), Motion para animaciones, Lucide íconos.
- Mapas: MapLibre GL + GeoJSON de estados/municipios de INEGI (marco geoestadístico).
- Gráficas: Observable Plot o Recharts, con la paleta de la skill dataviz.
- Recolectores: Python 3.12 + uv, pandas/polars.
- Pruebas: Vitest + Playwright.

## 4. Pantallas

1. **Inicio**: buscador grande, "lo que está subiendo esta semana", 3 pasos de cómo leer el radar.
2. **Ficha del producto**: pestañas Resumen · Mapa · En línea · Competencia · Redes · Oportunidad.
3. **Mapa de oportunidad**: país completo, filtro por producto y por razón.
4. **Comparar**.
5. **Explorar por estado**.
6. **Método y fuentes**.

## 5. Herramientas de diseño (según tus reglas)
Dirección visual con frontend-design + impeccable + ui-ux-pro-max; sistema de diseño en `DESIGN.md` (design-md) con tokens; gráficas con dataviz; animación con animate y review-animations; revisión con web-design-guidelines y break-ui; verificación en navegador a 320, 390, 768, 1024 y 1440 px con capturas.

## 6. Fases
1. **Datos** (primero): cuentas y llaves, recolectores, prueba con 20 productos, validar que los números tienen sentido.
2. **Diseño**: DESIGN.md, maqueta de inicio y ficha.
3. **Construcción del sitio** con datos de prueba reales.
4. **Publicación** en Cloudflare Pages + Actions nocturno.
5. **Catálogo a 300 productos**, comparador, calculadora.

## 7. Lo que necesitarás hacer tú (no lo puedo hacer por ti)
- Crear/iniciar sesión en GitHub (`gh auth login`) y en Cloudflare.
- Registrar llaves gratuitas: INEGI (DENUE e indicadores), Banxico SIE, Google Cloud (YouTube Data API), app de Mercado Libre Developers.
- Opcional: solicitar acceso a la API alpha de Google Trends.

## 8. Decisión: catálogo + búsqueda libre (elegida 2026-12-06)

Enfoques considerados:
- **Solo catálogo curado**: todo precalculado, rápido y estable, pero el usuario no puede buscar lo que no está.
- **Solo búsqueda en vivo**: cualquier producto, pero Google Trends no responde bien a consultas en vivo y las cuotas gratuitas se acaban.
- **Catálogo + búsqueda libre (elegido)**: ficha completa para ~300 productos; cualquier otro término recibe una ficha parcial en vivo y entra a la cola nocturna.

Cómo funciona la búsqueda libre:
1. El navegador consulta primero el índice del catálogo (JSON local, coincidencia aproximada con sinónimos: "tenis" = "sneakers").
2. Si no hay coincidencia, llama al Worker, que consulta en vivo **Mercado Libre** (publicaciones, precios, rangos de ventas, estado del vendedor), **DENUE** (búsqueda por palabra clave en nombre y actividad, por estado) y **YouTube** (videos y vistas). Respuesta guardada en caché KV 24 h.
3. La ficha parcial muestra un aviso: "Interés de búsqueda e Índice de Oportunidad completos mañana".
4. El Worker anota el término en una cola (KV). El Action nocturno la lee por la API de Cloudflare, corre Trends y los índices, y publica la ficha completa. Términos con ≥3 búsquedas pasan al catálogo de forma permanente.
5. Filtro de términos: largo máximo, lista de palabras bloqueadas, límite de peticiones por IP en el Worker.

Llamadas mías que puedes corregir:
- Catálogo inicial armado cruzando categorías de Mercado Libre México con actividades SCIAN de comercio al por menor y servicios con bajo capital de arranque.
- Pesos del Índice de Oportunidad: demanda 50 % (interés 20, población 15, gasto del hogar 15), acceso 15 % (internet), oferta −35 % (negocios por 10 mil hab. y vendedores en línea). Publicados en la página de Método.
- Solo español, sin cuentas de usuario, dominio gratuito `*.pages.dev` al inicio.

## 9. Riesgos con nombre
- **pytrends no es oficial**: Google lo bloquea a ratos. Mitigación: correr de noche, pocas consultas, reintentos, y pasar a la API oficial si nos aceptan.
- **Mercado Libre cambia reglas**: desde su documentación de enero 2026, ventas en rangos, no exactas.
- **ENIGH/ENG es por rubro amplio** ("cuidado personal"), no por producto; el mapeo producto→rubro es manual y discutible.
- **Trends solo da estado, no municipio**: el detalle municipal sale de DENUE y Censo, no de interés de búsqueda.
