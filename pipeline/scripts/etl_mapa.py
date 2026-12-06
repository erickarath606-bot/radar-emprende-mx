"""Contornos de los 32 estados desde Natural Earth admin-1 (dominio público), por código ISO 3166-2.

Uso: uv run python scripts/etl_mapa.py <ne_10m_admin_1_states_provinces.geojson> <salida.geojson>
Después: npx mapshaper <salida> -simplify 4% keep-shapes -o precision=0.001 web/public/data/mx-estados.geojson
"""

import json
import sys

ISO = {
    "AGU": "AGS", "BCN": "BC", "BCS": "BCS", "CAM": "CAM", "CHH": "CHH", "CHP": "CHIS", "COA": "COA", "COL": "COL",
    "DIF": "CDMX", "CMX": "CDMX", "DUR": "DUR", "GRO": "GRO", "GUA": "GTO", "HID": "HGO", "JAL": "JAL", "MEX": "MEX",
    "MIC": "MICH", "MOR": "MOR", "NAY": "NAY", "NLE": "NL", "OAX": "OAX", "PUE": "PUE", "QUE": "QRO", "ROO": "QROO",
    "SIN": "SIN", "SLP": "SLP", "SON": "SON", "TAB": "TAB", "TAM": "TAM", "TLA": "TLAX", "VER": "VER", "YUC": "YUC",
    "ZAC": "ZAC",
}

src, dst = sys.argv[1], sys.argv[2]
data = json.load(open(src, encoding="utf-8"))
features = []
for f in data["features"]:
    p = f["properties"]
    suffix = (p.get("iso_3166_2") or "").removeprefix("MX-")
    if p.get("adm0_a3") == "MEX" and suffix in ISO:
        features.append({"type": "Feature", "properties": {"code": ISO[suffix]}, "geometry": f["geometry"]})
assert len({f["properties"]["code"] for f in features}) == 32, "faltan estados"
json.dump({"type": "FeatureCollection", "features": features}, open(dst, "w", encoding="utf-8"))
print(len(features), "estados")
