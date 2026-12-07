# Radar Emprende MX

Sitio gratuito para quien quiere empezar a vender algo en México. Escribes un producto y ves en qué estados lo buscan en Google, cuánto se ofrece en Mercado Libre y a qué precio, cuántos negocios ya lo venden según el DENUE de INEGI, en qué ciudades y pueblos se concentran las ventas estimadas (en pesos mexicanos) y dónde hay un hueco.

Nadie publica ventas exactas por ciudad. El sitio junta datos públicos que se acercan a la respuesta y pone la fuente y la fecha junto a cada cifra. La página «Cómo leemos los datos» explica el cálculo.

## Cómo está armado

| Parte | Carpeta | Dónde corre | Costo |
|---|---|---|---|
| Datos nocturnos (Python) | `pipeline/` | GitHub Actions, 2:00 a. m. hora del centro | Gratis en repositorio público |
| Sitio (React + Vite) | `web/` | Cloudflare Workers (archivos estáticos) | Gratis |
| Búsqueda libre en vivo | `worker/` | Cloudflare Workers + KV | Gratis hasta 100 mil peticiones al día |

Tu computadora no tiene que estar prendida: los datos se generan y el sitio se publica en servidores de GitHub y Cloudflare.

## Puesta en marcha (una sola vez)

Cada paso pide iniciar sesión en tu cuenta; esos pasos los haces tú. Ninguna llave va dentro del código: todas se guardan como *secrets*.

### 1. GitHub

```powershell
gh auth login
```

Crea el repositorio **público** (Actions es gratis sin límite de minutos en repositorios públicos) y súbelo:

```powershell
gh repo create radar-emprende-mx --public --source . --push
```

Antes de subirlo, revisa qué correo firma tus commits con `git config user.email`. Si no quieres que sea público, usa el correo privado que GitHub te da en *Settings → Emails* (termina en `@users.noreply.github.com`).

### 2. Cloudflare

1. Crea una cuenta gratuita en <https://dash.cloudflare.com/sign-up>.
2. Inicia sesión desde la terminal y crea los dos espacios de KV:

   ```powershell
   cd worker
   npx wrangler login
   npx wrangler kv namespace create RADAR_CACHE
   npx wrangler kv namespace create RADAR_QUEUE
   ```

3. Copia los dos `id` que te devuelve en `worker/wrangler.toml`, en lugar de `REEMPLAZAR_CON_ID_...`.
4. El sitio se publica como archivos estáticos en Workers (Pages ya forma parte de Workers); su configuración está en `web/wrangler.jsonc` y no hay que crear nada más.
5. En el panel, *My Profile → API Tokens → Create Token*, usa la plantilla **Edit Cloudflare Workers** y agrega el permiso **Account → Workers KV Storage → Edit**. Guarda el token; lo usarás en el paso 4. Tu *Account ID* aparece en la página principal del panel.
6. Crea un **segundo** token, solo con **Account → Workers KV Storage → Edit**. Es el que usa el trabajo nocturno para leer la cola; como ese trabajo procesa lo que escribe cualquier visitante, no debe tener permiso para publicar el sitio.

### 3. Llaves de datos (todas gratis)

| Fuente | Dónde se pide | Nombre del secret |
|---|---|---|
| DENUE de INEGI | <https://www.inegi.org.mx/servicios/api_denue.html> (llega por correo) | `DENUE_TOKEN` |
| YouTube Data API v3 | Google Cloud Console → crea un proyecto → habilita «YouTube Data API v3» → Credenciales → Clave de API | `YOUTUBE_KEY` |
| Mercado Libre | <https://developers.mercadolibre.com.mx/> → *Mis aplicaciones* → crea una app | `ML_CLIENT_ID` y `ML_CLIENT_SECRET` |

Google Trends no pide llave.

### 4. Cargar los secrets

En la carpeta del proyecto (cada comando te pide pegar el valor):

```powershell
gh secret set CLOUDFLARE_API_TOKEN
```

```powershell
gh secret set CLOUDFLARE_ACCOUNT_ID
```

```powershell
gh secret set CF_KV_QUEUE_ID
```

```powershell
gh secret set CF_KV_API_TOKEN
```

```powershell
gh secret set DENUE_TOKEN
```

```powershell
gh secret set YOUTUBE_KEY
```

```powershell
gh secret set ML_CLIENT_ID
```

```powershell
gh secret set ML_CLIENT_SECRET
```

`CF_KV_QUEUE_ID` es el `id` de `RADAR_QUEUE` y `CF_KV_API_TOKEN` es el segundo token del paso 2. El Worker necesita las mismas llaves de datos:

```powershell
cd worker; npx wrangler secret put DENUE_TOKEN; npx wrangler secret put YOUTUBE_KEY; npx wrangler secret put ML_CLIENT_ID; npx wrangler secret put ML_CLIENT_SECRET
```

### 5. Primer despliegue

1. Sube los cambios de `wrangler.toml` a `main`. El flujo «Publicar sitio» corre solo.
2. Cuando termine, el sitio queda en `https://radar-emprende.<tu-subdominio>.workers.dev` y el Worker en `https://radar-emprende-live.<tu-subdominio>.workers.dev`.
3. Guarda la dirección del Worker como variable del repositorio para que el buscador libre la use, y vuelve a publicar:

   ```powershell
   gh variable set VITE_LIVE_URL --body "https://radar-emprende-live.<tu-subdominio>.workers.dev"
   ```

   ```powershell
   gh workflow run "Publicar sitio"
   ```

4. Si la dirección del sitio es otra, cámbiala en `ALLOWED_ORIGINS` de `worker/wrangler.toml`.
5. Para no esperar a la noche, corre los datos a mano: `gh workflow run "Datos nocturnos"`.

## Trabajar en local

```powershell
cd web; npm install; npm run dev
```

```powershell
cd pipeline; uv sync; uv run pytest
```

```powershell
cd worker; npm install; npm test
```

Para generar datos de un producto en tu equipo: `uv run python -m radar.build --only salsa-macha` (sin llaves solo sale Google Trends; el reporte avisa qué fuentes faltaron).

## Límites que conviene saber

- Google Trends limita las consultas seguidas; por eso cada noche se actualizan 60 productos del catálogo y hasta 40 búsquedas libres.
- Una búsqueda libre muestra al momento lo que dan Mercado Libre, DENUE y YouTube. El interés de Google y el mapa de puntos llegan a la mañana siguiente.
- El Worker acepta 20 búsquedas nuevas por persona por hora y 80 búsquedas nuevas al día en todo el sitio (la cuota gratuita de YouTube alcanza para unas 100). Una búsqueda que ya está en caché no cuenta.
- Los términos libres solo pueden llevar letras, números, espacios, punto, guion y apóstrofo. Se revisan otra vez en la noche antes de publicarse, y no aparecen en «Explorar».
- TikTok e Instagram no tienen API pública de búsquedas; el sitio enlaza a su buscador.
