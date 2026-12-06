"""Población total por estado (Censo de Población y Vivienda 2020, ITER, filas de total estatal).

Uso: uv run python scripts/etl_censo.py <conjunto_de_datos_iter_00CSV20.csv>
Fuente: https://www.inegi.org.mx/programas/ccpv/2020/ (datos abiertos ITER)
"""

import sys
from pathlib import Path

import pandas as pd

from radar.states import STATES

df = pd.read_csv(sys.argv[1], usecols=["ENTIDAD", "MUN", "LOC", "POBTOT"], dtype=str, encoding="utf-8-sig")
tot = df[(df["ENTIDAD"] != "00") & (df["MUN"] == "000") & (df["LOC"] == "0000")]
code = {s.inegi: s.code for s in STATES}
out = Path(__file__).parents[1] / "data/estatico/poblacion_2020.csv"
with out.open("w", encoding="utf-8", newline="\n") as f:
    f.write("# fuente: INEGI Censo de Población y Vivienda 2020, ITER, total por entidad (POBTOT)\n")
    f.write("# url: https://www.inegi.org.mx/programas/ccpv/2020/ ; consultado 2026-12-06\n")
    f.write("estado,valor\n")
    for _, r in tot.iterrows():
        f.write(f"{code[r['ENTIDAD'].zfill(2)]},{int(r['POBTOT'])}\n")
print("total", tot["POBTOT"].astype(int).sum(), "filas", len(tot))
