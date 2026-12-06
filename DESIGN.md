# Radar Emprende MX — sistema de diseño

Fuente visual: `diseno/mockup.html`. Capturas en `diseno/capturas/`.

## Paleta principal: Rosa mexicano (elegida 2026-12-06)

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--accent` | #D1006F | #FF4FA3 | Botón principal, nivel máximo del mapa, línea de gráficas |
| `--accent-ink` | #FFFFFF | #12141F | Texto sobre acento |
| `--ink` | #1B1F3B | #ECEEF6 | Texto |
| `--paper` | #F3F5F9 | #12141F | Fondo |
| `--surface` | #FFFFFF | #1C1F2E | Tarjetas y paneles |
| `--muted` | #5B6078 | #A3A8C3 | Texto secundario |
| `--up` / `--down` | #127A47 / #C0392B | #4ADE95 / #FF7A6E | Subida, hueco real / brecha, bajada |

Por qué esta: el rosa mexicano es un color con nombre propio en el país (lo bautizó el diseñador Ramón Valdiosera a mediados del siglo XX) y se reconoce sin recurrir a papel picado ni sarapes. Contraste medido (WCAG): blanco sobre #D1006F 5.33:1; #D1006F sobre el fondo 4.88:1; texto oscuro sobre #FF4FA3 6.02:1. Los tres pasan AA.

Escala del mapa: 5 pasos `color-mix(in oklab, acento 12/32/55/78/100 %, surface)`. Se usa oklab, no oklch, para que el rosa no vire a morado en modo oscuro.

## Paletas alternativas (panel «Colores»)
Agave #0F6B5C · Talavera #1E3FA8 · Cempasúchil #C25A00 · Universal (Okabe-Ito #0072B2 / #009E73 / #D55E00, mapa viridis #FDE725→#440154) · Color propio (input de color; la escala se deriva sola). Modo claro, oscuro o del sistema; contraste alto; texto 100/112/125 %. Preferencias en `localStorage`.

## Tipografía
- Títulos: Bricolage Grotesque 800, tracking −0.035em, h1 `clamp(2.3rem, 5.4vw, 4.4rem)`.
- Texto: Atkinson Hyperlegible 400/700, 1.55 de interlineado, líneas ≤ 80 caracteres.

## Forma
Radios 6 / 12 / 22 px según jerarquía (chip, tarjeta, contenedor grande). Sin sombras salvo el panel flotante. Mapa en cuadros por estado (10 × 5).

## Reglas
- Cada cifra lleva fuente y fecha debajo.
- Etiquetas de razón con color y texto (nunca solo color).
- Foco visible de 3 px en acento. `prefers-reduced-motion` desactiva transiciones.
- Verificar en 320, 390, 768, 1024 y 1440 px.
