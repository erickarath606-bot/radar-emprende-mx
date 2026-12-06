"""Proporción de hogares con conexión a internet por estado (ENDUTIH 2024, pregunta P4_4).

Uso: uv run python scripts/etl_endutih.py <tic_2024_hogares.DBF>
Fuente: https://www.inegi.org.mx/programas/endutih/2024/ (microdatos)
"""

import sys
from collections import defaultdict
from pathlib import Path

from dbfread import DBF

from radar.states import STATES

code = {s.inegi: s.code for s in STATES}
yes: dict[str, float] = defaultdict(float)
total: dict[str, float] = defaultdict(float)
for r in DBF(sys.argv[1], load=False):
    if r["P4_4"] not in ("1", "2"):
        continue
    ent, w = r["CVE_ENT"].zfill(2), float(r["FAC_HOG"])
    total[ent] += w
    if r["P4_4"] == "1":
        yes[ent] += w
out = Path(__file__).parents[1] / "data/estatico/internet_2024.csv"
with out.open("w", encoding="utf-8", newline="\n") as f:
    f.write("# fuente: INEGI ENDUTIH 2024, microdatos tic_2024_hogares, P4_4 ponderado por FAC_HOG\n")
    f.write("# url: https://www.inegi.org.mx/programas/endutih/2024/ ; consultado 2026-12-06\n")
    f.write("estado,valor\n")
    for ent in sorted(total):
        f.write(f"{code[ent]},{yes[ent] / total[ent]:.4f}\n")
print("nacional", round(sum(yes.values()) / sum(total.values()), 4))
