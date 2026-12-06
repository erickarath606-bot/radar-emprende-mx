"""Cola de términos libres que el Worker anota en Cloudflare KV (claves "q:<término>")."""

from __future__ import annotations

import os

import httpx

from radar.sources import log

API = "https://api.cloudflare.com/client/v4/accounts/{account}/storage/kv/namespaces/{ns}"
PREFIX = "q:"


def _base() -> tuple[str, dict[str, str]] | None:
    account, ns, token = (os.environ.get(k) for k in ("CF_ACCOUNT_ID", "CF_KV_NAMESPACE", "CF_API_TOKEN"))
    if not (account and ns and token):
        return None
    return API.format(account=account, ns=ns), {"Authorization": f"Bearer {token}"}


def pull() -> list[str]:
    """Términos pendientes, sin el prefijo. Lista vacía si no hay configuración o falla."""
    cfg = _base()
    if not cfg:
        return []
    base, headers = cfg
    try:
        r = httpx.get(f"{base}/keys", params={"prefix": PREFIX, "limit": 1000}, headers=headers, timeout=20)
        r.raise_for_status()
        return [k["name"][len(PREFIX):] for k in r.json().get("result", [])]
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        log.warning("Cola KV no disponible: %s", exc)
        return []


def ack(terms: list[str]) -> None:
    cfg = _base()
    if not cfg or not terms:
        return
    base, headers = cfg
    try:
        httpx.post(f"{base}/bulk/delete", json=[PREFIX + t for t in terms], headers=headers, timeout=20).raise_for_status()
    except httpx.HTTPError as exc:
        log.warning("No se pudo limpiar la cola: %s", exc)
