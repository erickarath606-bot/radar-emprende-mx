"""DENUE (INEGI): negocios registrados cuyo nombre o actividad coincide con el término."""

from __future__ import annotations

import math
import os
import re
from collections import Counter
from itertools import zip_longest
from urllib.parse import quote

import httpx

from radar.sources import log
from radar.states import STATES

BASE = "https://www.inegi.org.mx/app/api/denue/v1/consulta/BuscarEntidad"
MAX_PER_STATE = 1000
LIST_MAX = 400  # negocios que viajan al sitio; el total y los porcentajes usan todos
TOP_ACTIVITIES = 8
SUPPLIER_MAX = 150
# Quien vende al por mayor o fabrica/produce puede surtir a quien empieza; el comercio al por menor es competencia.
SUPPLIER = re.compile(r"al por mayor|fabricaci|elaboraci|producci|confecci|cultivo|cr[ií]a de", re.IGNORECASE)


def is_supplier(activity: str) -> bool:
    return bool(SUPPLIER.search(activity or ""))


def _coord(raw: object) -> float | None:
    try:
        v = float(str(raw).strip())
    except ValueError:
        return None
    return v if v != 0 and math.isfinite(v) else None


def business(row: dict, state: str) -> dict | None:
    """Una fila del DENUE en la forma que usa el sitio; None si no trae coordenadas."""
    lat, lon = _coord(row.get("Latitud")), _coord(row.get("Longitud"))
    if lat is None or lon is None:
        return None
    street = " ".join(x.strip() for x in (row.get("Tipo_vialidad"), row.get("Calle"), row.get("Num_Exterior")) if x and x.strip())
    parts = [street, (row.get("Colonia") or "").strip(), f"CP {row['CP'].strip()}" if (row.get("CP") or "").strip() else ""]
    place = [p.strip() for p in (row.get("Ubicacion") or "").split(",")]
    return {
        "name": (row.get("Nombre") or "").strip(),
        "activity": (row.get("Clase_actividad") or "").strip(),
        "size": (row.get("Estrato") or "").strip(),
        "address": ", ".join(p for p in parts if p),
        "city": place[1] if len(place) > 1 else place[0],
        "state": state,
        "lat": lat,
        "lon": lon,
        "web": (row.get("Sitio_internet") or "").strip(),
        "phone": (row.get("Telefono") or "").strip(),
        "email": (row.get("Correo_e") or "").strip().lower(),
    }


def sample(by_state: dict[str, list[dict]], n: int) -> list[dict]:
    """Toma negocios por turnos entre estados para que el mapa no se llene de uno solo."""
    out = [x for row in zip_longest(*by_state.values()) for x in row if x is not None]
    return out[:n]


def fetch(term: str) -> dict | None:
    token = os.environ.get("DENUE_TOKEN")
    if not token:
        log.info("DENUE: sin token")
        return None
    by_state: dict[str, int] = {}
    localities: Counter[tuple[str, str]] = Counter()
    sizes: Counter[str] = Counter()
    activities: Counter[str] = Counter()
    listed: dict[str, list[dict]] = {}
    ok = 0
    supplier_total = 0
    with httpx.Client(timeout=30) as client:
        for s in STATES:
            url = f"{BASE}/{quote(term, safe='')}/{s.inegi}/1/{MAX_PER_STATE}/{token}"
            try:
                r = client.get(url)
                r.raise_for_status()
                # INEGI contesta «No hay resultados.» (texto) cuando el estado no tiene negocios: es 0.
                rows = [] if r.text.lstrip().startswith("No hay resultados") else (r.json() or [])
            except (httpx.HTTPError, ValueError) as exc:
                log.warning("DENUE falló en %s: %s", s.code, type(exc).__name__)
                continue
            ok += 1
            by_state[s.code] = len(rows)
            listed[s.code] = [b for b in (business(row, s.code) for row in rows) if b]
            for row in rows:
                locality = (row.get("Ubicacion") or "").split(",")[0].strip()
                if locality:
                    localities[(s.code, locality)] += 1
                sizes[(row.get("Estrato") or "Sin dato").strip()] += 1
                activities[(row.get("Clase_actividad") or "Sin dato").strip()] += 1
                supplier_total += is_supplier(row.get("Clase_actividad") or "")
    if ok == 0:
        return None
    return {
        "byState": by_state,
        "byLocality": [{"state": st, "locality": loc, "count": n} for (st, loc), n in localities.most_common()],
        "businesses": {
            "total": sum(by_state.values()),
            "list": sample(listed, LIST_MAX),
            "bySize": dict(sizes),
            "byActivity": [{"name": a, "count": n} for a, n in activities.most_common(TOP_ACTIVITIES)],
            "suppliers": {
                "total": supplier_total,
                "list": sample({st: [b for b in bs if is_supplier(b["activity"])] for st, bs in listed.items()}, SUPPLIER_MAX),
            },
        },
    }
