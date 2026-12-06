"""Mercado Libre México: publicaciones, precios, rangos de vendidos y ciudad del vendedor."""

from __future__ import annotations

import os
from bisect import bisect_right

import httpx
import pandas as pd

from radar.sources import log
from radar.states import by_name

SEARCH = "https://api.mercadolibre.com/sites/MLM/search"
TOKEN_URL = "https://api.mercadolibre.com/oauth/token"
PAGE = 50
# Escalones que Mercado Libre publica como "+N vendidos".
LADDER = (5, 25, 50, 100, 150, 200, 250, 500, 1000, 5000, 10000, 50000)


def sold_range(value: int) -> tuple[int, int]:
    """Piso y techo del rango de vendidos que representa un valor referencial de ML."""
    if value <= 0:
        return (0, 0)
    if value not in LADDER:
        return (value, value)
    i = bisect_right(LADDER, value)
    return (value, LADDER[i] if i < len(LADDER) else value)


def _token(client: httpx.Client) -> str | None:
    if os.environ.get("ML_TOKEN"):
        return os.environ["ML_TOKEN"]
    cid, secret = os.environ.get("ML_CLIENT_ID"), os.environ.get("ML_CLIENT_SECRET")
    if not (cid and secret):
        return None
    r = client.post(TOKEN_URL, data={"grant_type": "client_credentials", "client_id": cid, "client_secret": secret})
    r.raise_for_status()
    return r.json()["access_token"]


def _state(item: dict) -> str | None:
    name = (item.get("seller_address") or {}).get("state", {}).get("name")
    try:
        return by_name(name).code if name else None
    except KeyError:
        return None


def fetch(term: str, pages: int = 4) -> dict | None:
    try:
        with httpx.Client(timeout=20) as client:
            token = _token(client)
            if not token:
                log.info("Mercado Libre: sin credenciales")
                return None
            items: list[dict] = []
            total = 0
            for page in range(pages):
                r = client.get(
                    SEARCH,
                    params={"q": term, "limit": PAGE, "offset": page * PAGE},
                    headers={"Authorization": f"Bearer {token}"},
                )
                r.raise_for_status()
                body = r.json()
                total = body.get("paging", {}).get("total", total)
                items.extend(body.get("results", []))
                if len(body.get("results", [])) < PAGE:
                    break
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        log.warning("Mercado Libre falló para %r: %s", term, type(exc).__name__)
        return None
    items = [i for i in items if i.get("currency_id", "MXN") == "MXN" and i.get("price")]
    if not items:
        return None
    prices = pd.Series([float(i["price"]) for i in items])
    detail, sellers = [], {}
    for item in items:
        state = _state(item)
        if state:
            sellers[state] = sellers.get(state, 0) + 1
        sold = item.get("sold_quantity")
        lo, hi = sold_range(int(sold)) if sold is not None else (None, None)
        city = ((item.get("seller_address") or {}).get("city") or {}).get("name")
        detail.append({"city": city, "state": state, "price": float(item["price"]), "soldMin": lo, "soldMax": hi})
    sold_floors = sorted({d["soldMin"] for d in detail if d["soldMin"]}, reverse=True)
    return {
        "listings": int(total),
        "priceP25": round(float(prices.quantile(0.25)), 2),
        "priceP75": round(float(prices.quantile(0.75)), 2),
        "soldRanges": [f"+{n} vendidos" for n in sold_floors[:3]],
        "sellersByState": sellers,
        "detail": detail,
    }
