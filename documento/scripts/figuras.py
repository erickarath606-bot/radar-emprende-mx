"""Figuras del informe: gráfica del catálogo y dos diagramas Graphviz.

Uso (desde pipeline/): uv run --with matplotlib python ../documento/scripts/figuras.py
"""

from pathlib import Path
import subprocess

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "documento" / "figuras"
OUT.mkdir(parents=True, exist_ok=True)

ACCENT = "#D1006F"  # rosa mexicano del sitio (4.88:1 sobre blanco)
INK = "#1B1F3B"
MUTED = "#5B6078"
GRID = "#E3E6EE"


def catalogo() -> None:
    d = pd.read_csv(ROOT / "pipeline" / "catalogo.csv", encoding="utf-8")
    counts = d["categoria"].value_counts().sort_values()
    fig, ax = plt.subplots(figsize=(7.2, 5.6), dpi=200)
    bars = ax.barh(counts.index, counts.values, color=ACCENT, height=0.62)
    for b, v in zip(bars, counts.values):
        ax.text(v + 0.8, b.get_y() + b.get_height() / 2, str(v), va="center", fontsize=8.5, color=INK)
    ax.set_xlabel("Productos en el catálogo", color=MUTED, fontsize=9)
    ax.tick_params(colors=INK, labelsize=9, length=0)
    ax.xaxis.grid(True, color=GRID, linewidth=0.8)
    ax.set_axisbelow(True)
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)
    ax.spines["bottom"].set_color(GRID)
    ax.set_xlim(0, counts.max() * 1.12)
    fig.tight_layout()
    fig.savefig(OUT / "fig_catalogo.png", facecolor="white")
    plt.close(fig)


ARQUITECTURA = r"""
digraph G {
  rankdir=LR; bgcolor="white"; pad=0.3; nodesep=0.25; ranksep=0.7;
  node [shape=box, style="rounded,filled", fontname="Arial", fontsize=11, color="#1B1F3B", fillcolor="#F3F5F9", penwidth=1.2];
  edge [fontname="Arial", fontsize=9, color="#5B6078", fontcolor="#5B6078"];
  subgraph cluster_f { label="Fuentes públicas"; fontname="Arial"; fontsize=11; color="#C9CEDB"; style="rounded,dashed";
    gt [label="Google Trends"]; ml [label="API Mercado Libre"]; dn [label="DENUE (INEGI)"]; yt [label="YouTube Data API"]; inegi [label="Censo 2020\nENIGH 2024\nENDUTIH 2024"];
    qqp [label="Profeco\n(precios en tiendas, mensual)"]; gs [label="Google Shopping\n(vía SerpApi, plan gratis)"]; }
  gha [label="GitHub Actions\n(trabajo nocturno, Python)", fillcolor="#FCE4F0", color="#D1006F"];
  repo [label="Repositorio\ndatos en JSON"];
  pages [label="Cloudflare Workers\nsitio estático React + Vite", fillcolor="#FCE4F0", color="#D1006F"];
  worker [label="Cloudflare Worker\nbúsqueda en vivo", fillcolor="#FCE4F0", color="#D1006F"];
  kv [label="Almacén de Cloudflare\ncaché, cola y contador", shape=cylinder];
  user [label="Persona que emprende\n(navegador)", shape=ellipse, fillcolor="white"];
  gt -> gha; ml -> gha; dn -> gha; yt -> gha; inegi -> gha; qqp -> gha;
  gha -> repo [label="commit diario"]; repo -> pages [label="publicación"];
  user -> pages [label="consulta catálogo"]; user -> worker [label="término libre"];
  worker -> kv [dir=both]; kv -> gha [label="cola de términos"];
  ml -> worker [style=dashed]; dn -> worker [style=dashed]; yt -> worker [style=dashed]; gs -> worker [style=dashed];
}
"""

ETAPAS = r"""
digraph E {
  rankdir=LR; bgcolor="white"; pad=0.3; nodesep=0.3; ranksep=0.4;
  node [shape=box, style="rounded,filled", fontname="Arial", fontsize=10.5, color="#1B1F3B", fillcolor="#F3F5F9", width=2.1];
  edge [color="#5B6078"];
  e1 [label="Etapa 1\nBase del sitio\nbuscador, mapa, índice\ny datos nocturnos"];
  e2 [label="Etapa 2\nPublicación\nsitio en Cloudflare\ny búsqueda en vivo"];
  e3 [label="Etapa 3\nNegocios\nquién vende ya\ny en qué estados"];
  e4 [label="Etapa 4\nProveedores y tiendas\ncontacto de mayoristas\ny 8 tiendas en línea"];
  e5 [label="Etapa 5\nPrecios y calculadora\nProfeco, Google Shopping\ny comisiones", fillcolor="#FCE4F0", color="#D1006F"];
  e1 -> e2 -> e3 -> e4 -> e5;
}
"""

PROCESO_V3 = r"""
digraph P {
  rankdir=TB; bgcolor="white"; pad=0.3; nodesep=0.35; ranksep=0.35;
  node [shape=box, style="rounded,filled", fontname="Arial", fontsize=11, color="#1B1F3B", fillcolor="#F3F5F9", width=3.4];
  edge [color="#5B6078"];
  a [label="Necesidad detectada y requisitos"];
  b [label="Plan escrito de la etapa"];
  c [label="Diseño propio de la interfaz\n(bocetos, paleta y reglas visuales)"];
  d [label="Tareas pequeñas con prueba previa", fillcolor="#FCE4F0", color="#D1006F"];
  f [label="Revisión en navegador: 5 anchos\ny accesibilidad"];
  g [label="Revisión de código y de seguridad"];
  h [label="Publicación automática y prueba en vivo"];
  a -> b -> c -> d -> f -> g -> h; h -> a [label=" siguiente etapa", style=dashed, fontname="Arial", fontsize=9, fontcolor="#5B6078"];
}
"""

PROCESO = r"""
digraph P {
  rankdir=TB; bgcolor="white"; pad=0.3; nodesep=0.35; ranksep=0.35;
  node [shape=box, style="rounded,filled", fontname="Arial", fontsize=11, color="#1B1F3B", fillcolor="#F3F5F9", width=3.2];
  edge [color="#5B6078"];
  a [label="Idea y requisitos (yo)"]; b [label="Plan de estructura PLAN.md (Claude)"];
  c [label="Bocetos y paleta en Figma (yo)\nmaqueta HTML y DESIGN.md (Claude)"];
  d [label="Plan de implementación en 12 tareas"];
  e [label="Cada tarea: prueba que falla → código → prueba que pasa", fillcolor="#FCE4F0", color="#D1006F"];
  f [label="Capturas en 5 anchos y 3 temas + axe-core"];
  g [label="Revisión de código y de seguridad\n(dos agentes revisores)"];
  h [label="Correcciones con prueba previa y fusión a main"];
  a -> b -> c -> d -> e -> f -> g -> h; e -> e [label=" 12 veces", fontname="Arial", fontsize=9, fontcolor="#5B6078"];
}
"""


def dot(src: str, name: str) -> None:
    subprocess.run(["dot", "-Tpng", "-Gdpi=200", "-o", str(OUT / name)], input=src.encode("utf-8"), check=True)


if __name__ == "__main__":
    catalogo()
    dot(ARQUITECTURA, "fig_arquitectura_v3.png")
    dot(ETAPAS, "fig_etapas.png")
    dot(PROCESO_V3, "fig_proceso_v3.png")
    print("listo:", sorted(p.name for p in OUT.iterdir()))
