"""Gasto corriente monetario trimestral promedio por hogar, por estado y rubro (ENIGH 2024).

Uso: uv run python scripts/etl_enigh.py <concentradohogar.csv>
Fuente: https://www.inegi.org.mx/programas/enigh/nc/2024/ (microdatos, concentradohogar)
"""

import sys
from pathlib import Path

import pandas as pd

from radar.states import STATES

RUBROS = {
    "gasto_total": "gasto_mon",
    "alimentos": "alimentos",
    "vestido_calzado": "vesti_calz",
    "vivienda": "vivienda",
    "limpieza_cuidado_casa": "limpieza",
    "salud": "salud",
    "transporte": "transporte",
    "educacion_esparcimiento": "educa_espa",
    "cuidado_personal": "personales",
}

src = Path(sys.argv[1])
df = pd.read_csv(src, usecols=["ubica_geo", "factor", *RUBROS.values()], dtype={"ubica_geo": str})
df["inegi"] = df["ubica_geo"].str.zfill(5).str[:2]
code = {s.inegi: s.code for s in STATES}
rows = []
for inegi, g in df.groupby("inegi"):
    w = g["factor"]
    for rubro, col in RUBROS.items():
        rows.append({"estado": code[inegi], "rubro": rubro, "valor": round((g[col] * w).sum() / w.sum(), 2)})
out = Path(__file__).parents[1] / "data/estatico/gasto_hogar_2024.csv"
with out.open("w", encoding="utf-8", newline="") as f:
    f.write("# fuente: INEGI ENIGH 2024 (nueva serie), microdatos concentradohogar; promedio ponderado por factor; pesos trimestrales por hogar\n")
    f.write("# url: https://www.inegi.org.mx/programas/enigh/nc/2024/ ; consultado 2026-12-06\n")
    pd.DataFrame(rows).to_csv(f, index=False)
print(len(rows), "filas")
