"""Google Trends (pytrends, no oficial): interés a 5 años y por estado."""

from __future__ import annotations

import time

from pytrends.request import TrendReq

from radar.sources import log
from radar.states import by_name

PAUSE_SECONDS = 8
RETRY_SECONDS = 60
ATTEMPTS = 3


def _query(term: str) -> dict:
    req = TrendReq(hl="es-MX", tz=360)
    req.build_payload([term], geo="MX", timeframe="today 5-y")
    iot = req.interest_over_time()
    if iot.empty:
        raise LookupError("sin datos")
    series = iot[term]
    monthly = series.resample("MS").mean().round(1)
    last, prev = series.iloc[-52:].mean(), series.iloc[-104:-52].mean()
    yoy = round((last / prev - 1) * 100, 1) if len(series) >= 104 and prev > 0 else None
    by_state: dict[str, int] = {}
    for name, value in req.interest_by_region(resolution="REGION", inc_low_vol=True)[term].items():
        try:
            if value > 0:
                by_state[by_name(str(name)).code] = int(value)
        except KeyError:
            continue
    return {
        "monthly": [{"date": d.strftime("%Y-%m"), "value": float(v)} for d, v in monthly.items()],
        "byState": by_state,
        "yoy": yoy,
    }


def fetch(term: str) -> dict | None:
    for attempt in range(ATTEMPTS):
        time.sleep(PAUSE_SECONDS)
        try:
            return _query(term)
        except LookupError:
            return None
        except Exception as exc:  # pytrends lanza errores variados (429, JSON, red)
            log.warning("Trends intento %d falló para %r: %s", attempt + 1, term, exc)
            time.sleep(RETRY_SECONDS)
    return None
