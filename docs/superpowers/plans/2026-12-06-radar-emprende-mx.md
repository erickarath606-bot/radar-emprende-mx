# Radar Emprende MX — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sitio público y gratuito donde un emprendedor busca un producto y ve interés por estado, mercado en línea, competencia registrada e Índice de Oportunidad con la razón de cada zona.

**Architecture:** Un *pipeline* en Python junta datos reales cada noche (GitHub Actions) y escribe JSON estáticos en `web/public/data/`. Un sitio React estático (Cloudflare Pages) los lee. Un Cloudflare Worker responde búsquedas fuera del catálogo en vivo, guarda las llaves y anota el término en una cola KV que el pipeline consume.

**Tech Stack:** Python 3.12 + uv, httpx, pytrends, pytest · React 18 + Vite + TypeScript, react-router (HashRouter), CSS con variables (tokens de DESIGN.md), Vitest + Testing Library, Playwright · Cloudflare Worker (TypeScript, KV) · GitHub Actions.

**Spec:** `PLAN.md` (funciones, fuentes, arquitectura, decisión catálogo + búsqueda libre) y `DESIGN.md` (tokens, paletas, tipografía, reglas). Maqueta de referencia: `diseno/mockup.html`.

## Global Constraints

- Todo gratis: sin servidor propio; Cloudflare Pages + Worker + KV en plan gratuito; GitHub Actions en repo público.
- Interfaz solo en español, sin cuentas de usuario.
- Cada cifra visible lleva fuente y fecha (`SourceNote`).
- Nunca afirmar ventas exactas: Mercado Libre se muestra como "publicaciones" y rangos "+N vendidos".
- Las llaves (INEGI, Banxico, YouTube, Mercado Libre, Cloudflare) viven solo en *secrets*; nunca en el bundle del navegador.
- Un recolector sin llave o con error devuelve `None` y registra la causa; el build nunca falla por una fuente caída.
- Paleta por defecto Rosa mexicano; paletas Agave, Talavera, Cempasúchil, Universal y color propio; modo claro/oscuro/sistema; contraste alto; texto 100/112/125 %; preferencias en `localStorage` bajo la clave `radar-prefs`.
- Escala del mapa: `color-mix(in oklab, var(--accent) {12,32,55,78,100}%, var(--surface))`; en Universal, viridis `#FDE725 #5EC962 #21918C #3B528B #440154`.
- Fuentes: Bricolage Grotesque (títulos), Atkinson Hyperlegible (texto).
- Pesos del Índice: interés 0.20, población 0.15, gasto del hogar 0.15, internet 0.15, competencia 0.35 (invertida).
- Términos libres: 2–60 caracteres, sin lista de bloqueo; 20 búsquedas por IP por hora en el Worker; caché KV 24 h; ≥3 búsquedas → entra al catálogo.
- Verificación visual en 320, 390, 768, 1024 y 1440 px con capturas en `diseno/capturas/`.

## Review Focus

1. **Producto sin datos en ninguna fuente** (p. ej. "xqzw"): la ficha debe mostrar un estado vacío que diga qué se buscó y sugerir productos parecidos, no gráficas en cero ni un error. → Tarea 9, `Product.test.tsx::muestra estado vacío`.
2. **Acentos y mayúsculas en la búsqueda** ("Velas Aromaticas", "café"): deben encontrar el mismo producto. → Tarea 6, `search.test.ts::ignora acentos y mayúsculas`.
3. **Estado con población 0 o sin dato** en competencia por 100 mil: no debe dividir entre cero ni mostrar `Infinity`/`NaN`. → Tarea 3, `test_density_sin_poblacion`.
4. **Worker sin llaves o con API caída**: responde 200 con las secciones disponibles y `missing: [...]`, nunca 500. → Tarea 10, `worker.test.ts::fuente caída`.
5. **Preferencias corruptas en localStorage** (JSON roto o tema inexistente): se ignoran y se usa Rosa mexicano. → Tarea 5, `theme.test.ts::prefs corruptas`.

---

## Diferido a la versión 2 (está en PLAN.md, no en este plan)

- Razón "logística" (requiere distancias a centros de envío).
- Precios PROFECO y contexto Banxico (no cambian el índice; se agregan como pestaña después).
- Detalle por municipio en el mapa (DENUE lo permite; v1 agrega por estado para mantener los JSON chicos).
- Exportar PDF (v1: CSV y la impresión del navegador con hoja de estilo `@media print`).
- Resumen escrito por IA.

## File Structure

```
Radar-Emprende-MX/
  pipeline/
    pyproject.toml
    catalogo.csv                    # slug,nombre,sinonimos,scian,rubro_enigh,categoria_ml
    radar/
      states.py                     # 32 estados: clave INEGI, abreviatura, nombre, celda del mapa
      static_data.py                # carga data/estatico/*.csv
      scoring.py                    # índice y razón por estado
      sources/trends.py             # Google Trends (pytrends)
      sources/mercadolibre.py
      sources/denue.py
      sources/youtube.py
      queue.py                      # lee/limpia la cola KV de Cloudflare
      build.py                      # orquesta y escribe JSON; CLI
    data/estatico/
      poblacion_2020.csv            # Censo 2020, por estado
      gasto_hogar_2024.csv          # ENIGH 2024, gasto corriente monetario trimestral por hogar y rubro
      internet_2024.csv             # ENDUTIH 2024, % hogares con internet
    tests/
  web/
    src/
      theme/themes.ts, theme.ts, ColorPanel.tsx
      data/types.ts, load.ts, search.ts, live.ts
      lib/states.ts                 # generado desde pipeline (misma tabla)
      components/TileMap.tsx, TrendChart.tsx, OpportunityList.tsx, Kpis.tsx, SourceNote.tsx, SearchBox.tsx, Header.tsx
      pages/Home.tsx, Product.tsx, Compare.tsx, Explore.tsx, Method.tsx
      styles/tokens.css, base.css
    public/data/                    # generado por el pipeline
  worker/
    src/index.ts
    wrangler.toml
  .github/workflows/nightly.yml, deploy.yml
  README.md                         # cuentas, llaves y despliegue paso a paso
```

## Data contract (lo que el pipeline escribe y la web lee)

`web/public/data/catalog.json`: `{ updated: string, products: CatalogEntry[] }` con `CatalogEntry = { slug: string, name: string, synonyms: string[], category: string, trend: "sube" | "baja" | "estable" | null }`.

`web/public/data/products/<slug>.json` = `ProductReport`:

```ts
type StateCode = string; // abreviatura de states.ts, p. ej. "QRO"
type Source = { name: string; url: string; date: string };
type ProductReport = {
  slug: string; name: string; updated: string; partial: boolean;
  trends: { monthly: { date: string; value: number }[]; byState: Record<StateCode, number>; yoy: number | null } | null;
  marketplace: { listings: number; priceP25: number; priceP75: number; soldRanges: string[]; sellersByState: Record<StateCode, number> } | null;
  competition: { byState: Record<StateCode, { count: number; per100k: number | null }> } | null;
  social: { videos: number; views: number } | null;
  opportunity: { state: StateCode; score: number; reason: Reason }[]; // ordenado desc por score
  sources: Source[];
  missing: string[]; // nombres de fuentes que no respondieron
};
type Reason = "hueco_real" | "sin_demanda" | "bajo_poder_compra" | "poblacion_chica" | "brecha_digital" | "mucha_competencia" | "mercado_normal";
```

`web/public/data/explore.json`: `{ updated, rising: { slug, name, yoy }[], byState: Record<StateCode, { slug, name, score }[]> }` (top 5 por estado).

---

### Task 1: Repositorio y tabla de estados

**Files:**
- Create: `pipeline/pyproject.toml`, `pipeline/radar/__init__.py`, `pipeline/radar/states.py`, `pipeline/tests/test_states.py`, `.gitignore`

**Interfaces:**
- Produces: `STATES: list[State]` con `State = dataclass(code: str, inegi: str, name: str, col: int, row: int)`; `by_code(code: str) -> State`; `by_name(name: str) -> State` (ignora acentos y mayúsculas; acepta "Estado de México", "México", "CDMX", "Ciudad de México").

- [ ] **Step 1: `git init`, `.gitignore` (node_modules, .venv, dist, .wrangler, .env*), `uv init pipeline` con dependencias `httpx pytrends pandas` y dev `pytest respx`.**
- [ ] **Step 2: Test que falla**

```python
def test_hay_32_estados_unicos():
    assert len(STATES) == 32
    assert len({s.code for s in STATES}) == 32
    assert len({(s.col, s.row) for s in STATES}) == 32

def test_by_name_ignora_acentos():
    assert by_name("queretaro").code == "QRO"
    assert by_name("Estado de México").code == "MEX"
    assert by_name("Ciudad de México").code == "CDMX"
```

- [ ] **Step 3: `uv run pytest` → FAIL (módulo no existe).**
- [ ] **Step 4: Implementar `states.py`.** Celdas: copiar exactamente el arreglo `STATES` de `diseno/mockup.html` (col, row); claves INEGI 01–32 en orden oficial.
- [ ] **Step 5: `uv run pytest` → PASS. Commit `feat: tabla de estados`.**

### Task 2: Datos estáticos reales (Censo, ENIGH, ENDUTIH)

**Files:**
- Create: `pipeline/data/estatico/*.csv`, `pipeline/radar/static_data.py`, `pipeline/tests/test_static_data.py`

**Interfaces:**
- Consumes: `STATES`, `by_name`.
- Produces: `population() -> dict[str, int]`; `household_spend(rubro: str) -> dict[str, float]` (pesos trimestrales por hogar); `internet_share() -> dict[str, float]` (0–1). Rubros ENIGH válidos: `alimentos`, `vestido_calzado`, `vivienda`, `limpieza_cuidado_casa`, `salud`, `transporte`, `educacion_esparcimiento`, `cuidado_personal`.

- [ ] **Step 1: Descargar de INEGI** los tabulados oficiales (Censo 2020 población total por entidad; ENIGH 2024 gasto corriente monetario trimestral por grandes rubros y entidad; ENDUTIH 2024 hogares con internet por entidad) y guardarlos como CSV `estado,valor[,rubro]` con una línea de comentario `# fuente: <url>, consultado <fecha>`. Si ENIGH 2024 no trae rubro por entidad en tabulado, usar la ENIGH 2022 y anotarlo en la fuente.
- [ ] **Step 2: Test que falla**

```python
def test_poblacion_total_mexico():
    assert 126_000_000 < sum(population().values()) < 126_100_000  # Censo 2020: 126,014,024

def test_cada_tabla_cubre_32_estados():
    assert set(population()) == set(internet_share()) == set(household_spend("cuidado_personal")) == {s.code for s in STATES}

def test_internet_es_proporcion():
    assert all(0 < v < 1 for v in internet_share().values())
```

- [ ] **Step 3: FAIL → implementar cargadores (pandas, `comment="#"`, nombres vía `by_name`) → PASS. Commit `feat: datos estáticos INEGI`.**

### Task 3: Índice de Oportunidad y razones

**Files:**
- Create: `pipeline/radar/scoring.py`, `pipeline/tests/test_scoring.py`

**Interfaces:**
- Produces: `density(counts: dict[str,int], pop: dict[str,int]) -> dict[str, float | None]` (negocios por 100 mil; `None` si población 0 o falta); `opportunity(interest, pop, spend, internet, competition) -> list[dict]` → `[{"state", "score", "reason"}]` ordenado desc. Cualquier argumento puede ser `None` (fuente caída): su peso se reparte proporcionalmente entre los demás.

Algoritmo (cada indicador se normaliza min–max a 0–1 entre los 32 estados; `pop` usa log10 antes de normalizar; competencia `None` por estado = 0.5):

```
score = 100 * (0.20*interés + 0.15*pob + 0.15*gasto + 0.15*internet + 0.35*(1 - competencia))
razón, en este orden:
  interés < 0.25            → sin_demanda
  gasto < 0.30              → bajo_poder_compra
  pob < 0.15                → poblacion_chica
  internet < 0.35           → brecha_digital
  competencia > 0.70        → mucha_competencia
  score >= 65               → hueco_real
  si no                     → mercado_normal
```

- [ ] **Step 1: Tests que fallan**

```python
def test_density_sin_poblacion():
    assert density({"QRO": 5, "COL": 3}, {"QRO": 0, "COL": 731_391})["QRO"] is None

def test_hueco_real_gana(): ...      # estado con todo alto y competencia 0 → reason "hueco_real", primer lugar
def test_sin_demanda_tiene_prioridad(): ...  # interés mínimo aunque competencia 0 → "sin_demanda"
def test_fuente_caida_redistribuye_peso():
    r = opportunity(interest=None, pop=..., spend=..., internet=..., competition=...)
    assert all(0 <= x["score"] <= 100 for x in r) and len(r) == 32
```

- [ ] **Step 2: FAIL → implementar → PASS. Commit `feat: índice de oportunidad`.**

### Task 4: Recolectores y build

**Files:**
- Create: `pipeline/radar/sources/{trends,mercadolibre,denue,youtube}.py`, `pipeline/radar/queue.py`, `pipeline/radar/build.py`, `pipeline/catalogo.csv`, `pipeline/tests/test_sources.py`, `pipeline/tests/test_build.py`, `pipeline/tests/fixtures/*.json`

**Interfaces:**
- Consumes: `STATES`, `static_data.*`, `scoring.*`.
- Produces:
  - `trends.fetch(term: str) -> dict | None` → `{"monthly": [...5 años], "byState": {...}, "yoy": float|None}`. pytrends `geo="MX"`, `resolution="REGION"`; `time.sleep(8)` entre términos; 3 reintentos con espera 60 s ante 429.
  - `mercadolibre.fetch(term) -> dict | None` → `GET https://api.mercadolibre.com/sites/MLM/search?q=` con `Authorization: Bearer` si existe `ML_TOKEN` (renovado con `ML_CLIENT_ID`/`ML_CLIENT_SECRET`); `listings = paging.total`; precios P25/P75 de los primeros 200; `sellersByState` desde `seller_address.state.name` vía `by_name`.
  - `denue.fetch(term) -> dict | None` → por estado, `https://www.inegi.org.mx/app/api/denue/v1/consulta/BuscarEntidad/{term}/{inegi}/1/1000/{DENUE_TOKEN}`; cuenta resultados.
  - `youtube.fetch(term) -> dict | None` → `search.list` con `regionCode=MX`, `relevanceLanguage=es`, `totalResults` y suma de vistas de los 25 primeros.
  - `queue.pull() -> list[str]` y `queue.ack(terms)` sobre KV `RADAR_QUEUE` vía API REST de Cloudflare (`CF_ACCOUNT_ID`, `CF_API_TOKEN`, `CF_KV_NAMESPACE`); sin variables → `[]`.
  - `build.main(limit: int | None, only: list[str] | None, out: Path)`; CLI `uv run python -m radar.build --limit 20 --out ../web/public/data`.
- `catalogo.csv`: 300 filas `slug,nombre,sinonimos(;),scian,rubro_enigh,categoria_ml`. Arrancar con 40 reales (velas aromáticas, salsa macha, café de especialidad, ropa de segunda mano, fundas de celular, joyería artesanal, postres en vaso, plantas de interior, jabones artesanales, uñas acrílicas, ...); completar a 300 en la tarea 12.

- [ ] **Step 1: Tests con HTTP simulado (respx) y fixtures:** cada `fetch` devuelve el dict esperado con la fixture; devuelve `None` sin llave; devuelve `None` ante 500/timeout. `trends` se prueba con `TrendReq` simulado (monkeypatch).
- [ ] **Step 2: Test de build:** con todas las fuentes simuladas, `build.main(limit=2)` escribe `catalog.json`, `explore.json` y 2 `products/*.json` que cumplen el contrato (claves exactas, `opportunity` de 32 elementos, `missing` lista las fuentes que devolvieron `None`, `partial` = `trends is None`).
- [ ] **Step 3: FAIL → implementar → PASS.**
- [ ] **Step 4: Corrida real con 5 productos** (`--limit 5`; Trends sin llave funciona; las demás saldrán en `missing` hasta tener llaves). Revisar a mano que Querétaro, CDMX, etc. tengan valores razonables. Commit `feat: recolectores y build`.

### Task 5: Web base, tokens y temas

**Files:**
- Create: `web/` (Vite React TS), `web/src/styles/tokens.css`, `web/src/styles/base.css`, `web/src/theme/themes.ts`, `web/src/theme/theme.ts`, `web/src/theme/ColorPanel.tsx`, `web/src/components/Header.tsx`, `web/src/theme/theme.test.ts`

**Interfaces:**
- Produces: `type Prefs = { theme: "rosa"|"agave"|"talavera"|"cempasuchil"|"universal"|"propio"; custom: string; mode: "light"|"dark"|"auto"; contrast: boolean; scale: 1|1.12|1.25 }`; `DEFAULT_PREFS`; `loadPrefs(): Prefs`; `savePrefs(p: Prefs): void`; `applyPrefs(p: Prefs, root: HTMLElement): void` (pone `data-theme`, `data-mode`, `data-contrast`, `--accent` si propio, `--text-scale`); hook `usePrefs(): [Prefs, (p: Prefs) => void]`.
- `tokens.css`: copiar los bloques de variables de `diseno/mockup.html` (incluye las correcciones oklab y contraste del modo oscuro).

- [ ] **Step 1: Tests que fallan**

```ts
test("prefs corruptas usan Rosa mexicano", () => {
  localStorage.setItem("radar-prefs", "{roto"); expect(loadPrefs()).toEqual(DEFAULT_PREFS);
  localStorage.setItem("radar-prefs", JSON.stringify({ theme: "inexistente" })); expect(loadPrefs().theme).toBe("rosa");
});
test("modo auto sigue al sistema", ...);       // matchMedia simulado dark → data-mode="dark"
test("color propio fija --accent", ...);
test("el texto del acento propio es legible", ...); // custom "#FFE000" → --accent-ink oscuro (contraste ≥ 4.5 con luminancia WCAG)
```

- [ ] **Step 2: FAIL → implementar (ColorPanel como `<dialog>` lateral, con foco atrapado, Esc cierra, igual a la maqueta) → PASS. Commit `feat: temas y panel de colores`.**

### Task 6: Catálogo y búsqueda

**Files:**
- Create: `web/src/data/types.ts` (contrato de arriba, tal cual), `web/src/data/load.ts`, `web/src/data/search.ts`, `web/src/data/search.test.ts`, `web/src/components/SearchBox.tsx`

**Interfaces:**
- Produces: `loadCatalog(): Promise<Catalog>`; `loadProduct(slug): Promise<ProductReport | null>`; `normalize(s: string): string` (minúsculas, sin acentos, espacios simples); `searchCatalog(q: string, catalog: Catalog, limit = 8): CatalogEntry[]` (coincidencia en nombre y sinónimos: prefijo > contiene > distancia de Levenshtein ≤ 2 por palabra); `slugify(q): string`.

- [ ] **Step 1: Tests:** `ignora acentos y mayúsculas` ("Velas Aromaticas" → velas-aromaticas); `usa sinónimos` ("sneakers" → tenis); `tolera un error de dedo` ("vela aromatca"); `sin coincidencias devuelve []`.
- [ ] **Step 2: FAIL → implementar → PASS. SearchBox con autocompletado accesible (combobox ARIA, flechas, Enter). Enter sin coincidencia navega a `#/p/<slugify(q)>?libre=1`. Commit `feat: búsqueda en catálogo`.**

### Task 7: Componentes de datos

**Files:**
- Create: `web/src/components/{TileMap,TrendChart,OpportunityList,Kpis,SourceNote}.tsx` y sus `*.test.tsx`

**Interfaces:**
- `TileMap({ values: Record<StateCode, number>, selected?: StateCode, onSelect?(c), label: string })`: cuantiles en 5 niveles `l1..l5`; estados sin valor en gris con patrón; cada cuadro es `<button>` con `aria-label="Querétaro: 82"`; en ≤520 px muestra el nombre del estado seleccionado debajo.
- `TrendChart({ points: {date, value}[], label })`: SVG propio (sin librería), eje con meses en español, marca de los dos picos, texto alterno con los picos para lectores de pantalla.
- `OpportunityList({ items, limit = 5 })`: etiqueta de razón con texto + color (`hueco_real` → "Hueco real", etc.).
- `Kpis({ report })`: interés anual, publicaciones, rango de precio; un KPI ausente se omite, no muestra 0.
- `SourceNote({ sources })`: "Fuente: Google Trends, 2026-12-05 · INEGI DENUE …" con enlaces.

- [ ] **Step 1: Tests:** TileMap asigna 5 niveles y deja sin nivel a un estado ausente; OpportunityList traduce las 7 razones; Kpis omite marketplace `null`; TrendChart con 0 puntos no renderiza `<path>`.
- [ ] **Step 2: FAIL → implementar con las clases de la maqueta → PASS. Commit `feat: componentes de datos`.**

### Task 8: Páginas Inicio, Explorar, Método

**Files:**
- Create: `web/src/App.tsx` (HashRouter: `/`, `/p/:slug`, `/comparar`, `/explorar`, `/explorar/:estado`, `/metodo`), `web/src/pages/{Home,Explore,Method}.tsx`

- [ ] **Step 1: Home** idéntico a la maqueta: titular, buscador, 4 sugerencias desde `explore.rising`, tarjeta de mapa con el producto que más sube.
- [ ] **Step 2: Explore:** lista "Subiendo este mes" y selector de estado con su top 5.
- [ ] **Step 3: Method:** cada fuente con qué mide, nivel geográfico, actualización y límite (texto de PLAN.md §1), pesos y reglas del índice (Task 3), y aviso de que no hay ventas exactas.
- [ ] **Step 4: Test de humo de rutas (Vitest + Testing Library) → PASS. Commit `feat: páginas inicio, explorar y método`.**

### Task 9: Ficha de producto y comparador

**Files:**
- Create: `web/src/pages/Product.tsx`, `web/src/pages/Compare.tsx`, `web/src/pages/Product.test.tsx`

- [ ] **Step 1: Tests:** `muestra estado vacío` (reporte con todas las secciones `null` → texto "No encontramos datos de «xqzw»" + 3 sugerencias del catálogo); `ficha parcial avisa` (`partial: true` → "El interés de búsqueda y el Índice de Oportunidad estarán listos mañana"); pestañas navegables con teclado.
- [ ] **Step 2: Implementar** pestañas Resumen · Mapa · En línea · Competencia · Redes · Oportunidad; Redes incluye enlaces armados a TikTok, Instagram y YouTube con el término; botón "Descargar CSV" del reporte; favoritos en `localStorage` (`radar-favs`).
- [ ] **Step 2b: Calculadora de arranque** (pestaña Oportunidad): `calcMargin({ cost, price, fixedMonthly }) -> { margin, marginPct, breakEvenUnits }` en `web/src/lib/calc.ts` con test (`cost 50, price 129, fixed 2000 → breakEven 26`); el precio se precarga con la mediana entre P25 y P75 de Mercado Libre.
- [ ] **Step 3: Compare:** hasta 3 productos (`#/comparar?p=a,b,c`), tendencias superpuestas (colores Okabe-Ito siempre) y tabla de KPIs.
- [ ] **Step 4: PASS. Commit `feat: ficha de producto y comparador`.**

### Task 10: Worker de búsqueda en vivo

**Files:**
- Create: `worker/src/index.ts`, `worker/src/index.test.ts`, `worker/wrangler.toml`, `worker/package.json`

**Interfaces:**
- `GET /api/live?q=<término>` → `ProductReport` con `partial: true`, `trends: null`, `opportunity` calculado sin interés (misma regla de Task 3 portada a TS en `worker/src/scoring.ts`, con prueba que compara 3 casos contra salidas del Python guardadas en fixture), `missing` con las fuentes caídas.
- KV `RADAR_CACHE` (clave `live:<normalize(q)>`, TTL 86400) y `RADAR_QUEUE` (clave `q:<normalize(q)>`, valor = conteo).
- Límite: 20 peticiones por IP por hora (KV `rl:<ip>:<hora>`), excedido → 429 con mensaje en español.
- CORS solo para el dominio de Pages y `http://localhost:5173`.
- Para la población/gasto/internet, el Worker importa `web/public/data/static.json` (lo escribe el build de Task 4).

- [ ] **Step 1: Tests (Vitest, `fetch` simulado):** término de 1 o 61 caracteres → 400; término bloqueado → 400; `fuente caída` (ML 500) → 200 con `missing: ["Mercado Libre"]`; segunda llamada igual sale de caché sin `fetch`; 21.ª llamada de la misma IP → 429; cada búsqueda incrementa la cola.
- [ ] **Step 2: FAIL → implementar → PASS.**
- [ ] **Step 3: Web:** `web/src/data/live.ts` `fetchLive(q): Promise<ProductReport>` usando `VITE_LIVE_URL`; Product usa catálogo primero y `fetchLive` si `?libre=1`. Commit `feat: búsqueda libre en vivo`.

### Task 11: Publicación automática

**Files:**
- Create: `.github/workflows/nightly.yml`, `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1: nightly.yml:** cron `0 8 * * *` (2 a. m. CDMX) + manual; `uv run python -m radar.build` con todos los *secrets*; procesa la cola primero y después rota el catálogo en tandas de 60 productos por noche (Trends no aguanta 300 seguidos); commit de `web/public/data` si cambió.
- [ ] **Step 2: deploy.yml:** en push a `main`: `npm ci && npm test && npm run build` en `web/`, `wrangler pages deploy web/dist --project-name radar-emprende`; `wrangler deploy` en `worker/`.
- [ ] **Step 3: README:** pasos para el usuario: `gh auth login`, crear repo público, cuenta Cloudflare, `wrangler login`, crear KV, registrar llaves (INEGI DENUE, YouTube Data API, Mercado Libre Developers), cargarlas como *secrets* con `gh secret set`. Commit `ci: publicación automática`.
- [ ] **Step 4 (lo hace el usuario con guía):** primer despliegue y verificación de la URL `*.pages.dev`.

### Task 12: Catálogo completo, verificación y revisión

- [ ] **Step 1:** completar `catalogo.csv` a 300 productos (categorías de Mercado Libre México × SCIAN de comercio al por menor y servicios de bajo capital), revisando sinónimos.
- [ ] **Step 2:** Playwright: capturas en 320, 390, 768, 1024, 1440 px de Inicio, Ficha, Comparar y Método, en Rosa claro, Rosa oscuro y Universal → `diseno/capturas/sitio-*.png`. Revisar a ojo cada una.
- [ ] **Step 3:** break-ui con nombres largos ("Accesorios para mascotas de razas pequeñas hechos a mano"), 0 resultados, valores extremos; web-design-guidelines; axe-core sin errores serios.
- [ ] **Step 4:** revisión final de código (code-reviewer) y de seguridad del Worker (security-reviewer). Commit `chore: catálogo completo y verificación`.

---

## Cambios pedidos durante la ejecución (2026-12-06)

El usuario pidió: (a) mapa de México con puntos en ciudades y pueblos donde más se vende el producto; (b) filtros de mínimo y máximo de ventas; (c) todo dinero en pesos mexicanos; (d) autocorrector en el buscador.

**Contrato:** `ProductReport` agrega

```ts
points: {
  name: string; municipality: string; state: StateCode; lat: number; lon: number;
  businesses: number;          // negocios DENUE en esa localidad
  sellers: number;             // vendedores de Mercado Libre con esa ciudad
  salesMxnMin: number | null;  // Σ (piso del rango de vendidos × precio) de esos vendedores
  salesMxnMax: number | null;  // Σ (techo del rango × precio); null si ML no dio rango
}[] | null;
```

**Tarea 2b (hecha con la tarea 2):** `radar/cities.py` — `cities() -> tuple[City, ...]`, `find_city(name, state|None) -> City | None`, sobre `data/estatico/localidades_2020.csv` (4,189 localidades ≥ 2,500 hab. con lat/lon del ITER).

**Tarea 4 agrega:** `mercadolibre.fetch` devuelve también `listings_detail: [{city, state, price, soldMin, soldMax}]`; `denue.fetch` devuelve `byLocality: {(state, localidad): count}` usando el campo de localidad y coordenadas del DENUE; `build` agrega por localidad con `find_city` y escribe `points` ordenado por `salesMxnMax` y luego `businesses`. Rango de vendidos de ML: piso = número que publica ("+100" → 100), techo = siguiente escalón de ML (5, 25, 50, 100, 150, 200, 250, 500, 1000, 5000, 10000, 50000) o el piso si es el último.

**Tarea 6 agrega (autocorrector):** `suggest(q: string, vocab: string[]): string | null` en `web/src/data/search.ts` — corrige palabra por palabra contra el vocabulario (nombres y sinónimos del catálogo + `web/src/data/vocab-extra.ts` con ~500 palabras de comercio en español), por distancia de Levenshtein ≤ 2 (≤ 1 si la palabra tiene ≤ 4 letras), y conserva palabras ya válidas. Tests: `"vela aromatcas" → "velas aromáticas"`, `"salza macha" → "salsa macha"`, `"tenis"` sin cambio → `null`. SearchBox muestra "¿Quisiste decir **…**?" y, si la búsqueda original no tiene resultados y la corrección sí, la aplica y avisa "Mostrando resultados de …; buscar en cambio «…»".

**Tarea 7 agrega:**
- `formatMXN(n: number, opts?: { compact?: boolean }): string` en `web/src/lib/money.ts` con `Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" })` → `"$1,234 MXN"`; compacto → `"$1.2 mil MXN"`, `"$3.4 M MXN"`. Toda cifra de dinero en la interfaz pasa por esta función (test que busca `"$"` sin `MXN` en el render de Product).
- `PointMap` (MapLibre GL, sin mapa base de pago): polígonos de estados (Natural Earth admin-1, dominio público, simplificado con mapshaper a < 300 KB) + círculos por localidad, tamaño = ventas estimadas o negocios, color = escala del tema. Clic en un punto → tarjeta con localidad, municipio, estado, negocios, vendedores y ventas estimadas en MXN.
- `SalesFilter`: dos campos y un deslizador doble "Ventas estimadas en línea, de $… a $… MXN", y "Mínimo de negocios"; filtra `points` en vivo; muestra cuántos puntos quedan. Tests: filtro 10,000–50,000 deja solo puntos cuyo rango toca ese intervalo; puntos con `salesMxnMin = null` se muestran solo si el mínimo es 0.

Ruling: los puntos usan vendedores de ML y negocios del DENUE, no ventas reales por ciudad (no existen públicas) — la tarjeta y la página de Método lo dicen — si el usuario esperaba ventas exactas, se aclara en la interfaz.
