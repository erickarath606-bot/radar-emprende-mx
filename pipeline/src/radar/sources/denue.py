"""DENUE (INEGI): negocios registrados cuyo nombre o actividad coincide con el término."""

from __future__ import annotations

import os
from collections import Counter
from urllib.parse import quote

import httpx

from radar.sources import log
from radar.states import STATES

BASE = "https://www.inegi.org.mx/app/api/denue/v1/consulta/BuscarEntidad"
MAX_PER_STATE = 1000


def fetch(term: str) -> dict | None:
    token = os.environ.get("DENUE_TOKEN")
    if not token:
        log.info("DENUE: sin token")
        return None
    by_state: dict[str, int] = {}
    localities: Counter[tuple[str, str]] = Counter()
    ok = 0
    with httpx.Client(timeout=30) as client:
        for s in STATES:
            url = f"{BASE}/{quote(term, safe='')}/{s.inegi}/1/{MAX_PER_STATE}/{token}"
            try:
                r = client.get(url)
                r.raise_for_status()
                rows = r.json() or []
            except (httpx.HTTPError, ValueError) as exc:
                log.warning("DENUE falló en %s: %s", s.code, type(exc).__name__)
                continue
            ok += 1
            by_state[s.code] = len(rows)
            for row in rows:
                locality = (row.get("Ubicacion") or "").split(",")[0].strip()
                if locality:
                    localities[(s.code, locality)] += 1
    if ok == 0:
        return None
    return {
        "byState": by_state,
        "byLocality": [{"state": st, "locality": loc, "count": n} for (st, loc), n in localities.most_common()],
    }
