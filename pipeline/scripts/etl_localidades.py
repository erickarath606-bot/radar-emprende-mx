"""Localidades de 2,500 habitantes o más con coordenadas (Censo 2020, ITER).

Uso: uv run python scripts/etl_localidades.py <conjunto_de_datos_iter_00CSV20.csv>
"""

import re
import sys
from pathlib import Path

import pandas as pd

from radar.states import STATES

MIN_POB = 2500
DMS = re.compile(r"(\d+)\D+(\d+)'([\d.]+)\"\s*([NSEW])")


def dms(text: str) -> float:
    d, m, s, h = DMS.search(text).groups()
    v = int(d) + int(m) / 60 + float(s) / 3600
    return round(-v if h in "SW" else v, 5)


cols = ["ENTIDAD", "NOM_MUN", "LOC", "NOM_LOC", "LONGITUD", "LATITUD", "POBTOT"]
df = pd.read_csv(sys.argv[1], usecols=cols, dtype=str, encoding="utf-8-sig")
df = df[~df["LOC"].isin(["0000", "9998", "9999"])]
df["pob"] = pd.to_numeric(df["POBTOT"], errors="coerce")
df = df[df["pob"] >= MIN_POB]
code = {s.inegi: s.code for s in STATES}
out = pd.DataFrame({
    "estado": df["ENTIDAD"].map(code),
    "municipio": df["NOM_MUN"],
    "nombre": df["NOM_LOC"],
    "lat": df["LATITUD"].map(dms),
    "lon": df["LONGITUD"].map(dms),
    "poblacion": df["pob"].astype(int),
})
path = Path(__file__).parents[1] / "data/estatico/localidades_2020.csv"
with path.open("w", encoding="utf-8", newline="\n") as f:
    f.write("# fuente: INEGI Censo 2020, ITER; localidades con POBTOT >= 2500; coordenadas en grados decimales\n")
    f.write("# url: https://www.inegi.org.mx/programas/ccpv/2020/ ; consultado 2026-12-06\n")
    out.to_csv(f, index=False)
print(len(out), "localidades")
