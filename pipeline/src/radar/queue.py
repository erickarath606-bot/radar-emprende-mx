"""Cola de términos libres que el Worker anota en Cloudflare KV (claves "q:<término>")."""

from __future__ import annotations

import os
import re

import httpx

from radar.sources import log

API = "https://api.cloudflare.com/client/v4/accounts/{account}/storage/kv/namespaces/{ns}"
PREFIX = "q:"
# Mismas palabras que bloquea el Worker; la cola se vuelve a revisar aquí porque lo que pasa se publica.
BLOCKED = {"pistola", "pistolas", "arma", "armas", "rifle", "municiones", "cocaina", "fentanilo",
           "metanfetamina", "heroina", "explosivos"}
_ALLOWED = re.compile(r"[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ .\-']{2,60}")


def valid_term(term: str) -> bool:
    """Solo letras, números, espacios y . - ' ; al menos una letra; sin palabras bloqueadas."""
    t = term.strip()
    if not _ALLOWED.fullmatch(t) or not re.search(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]", t):
        return False
    words = re.split(r"[\s.\-']+", t.lower().translate(str.maketrans("áéíóúü", "aeiouu")))
    return not any(w in BLOCKED for w in words)


def _base() -> tuple[str, dict[str, str]] | None:
    account, ns, token = (os.environ.get(k) for k in ("CF_ACCOUNT_ID", "CF_KV_NAMESPACE", "CF_API_TOKEN"))
    if not (account and ns and token):
        return None
    return API.format(account=account, ns=ns), {"Authorization": f"Bearer {token}"}


def pull() -> list[tuple[str, str]]:
    """Pares (clave normalizada, texto como lo escribió la persona), los más pedidos y antiguos primero.

    Lista vacía si no hay configuración o falla. Recorre todas las páginas de KV.
    """
    cfg = _base()
    if not cfg:
        return []
    base, headers = cfg
    found: list[tuple[int, int, str, str]] = []
    cursor = ""
    try:
        while True:
            params = {"prefix": PREFIX, "limit": 1000, **({"cursor": cursor} if cursor else {})}
            r = httpx.get(f"{base}/keys", params=params, headers=headers, timeout=20)
            r.raise_for_status()
            body = r.json()
            for k in body.get("result", []):
                key = k["name"][len(PREFIX):]
                meta = k.get("metadata") or {}
                found.append((int(meta.get("n", 1)), int(meta.get("t", 0)), key, str(meta.get("text") or key)))
            cursor = (body.get("result_info") or {}).get("cursor") or ""
            if not cursor:
                break
    except (httpx.HTTPError, KeyError, ValueError, TypeError) as exc:
        log.warning("Cola KV no disponible: %s", type(exc).__name__)
        return []
    found.sort(key=lambda x: (-x[0], x[1]))  # más pedidos primero; a igualdad, los más antiguos
    return [(key, text) for _, _, key, text in found]


def ack(terms: list[str]) -> None:
    cfg = _base()
    if not cfg or not terms:
        return
    base, headers = cfg
    try:
        httpx.post(f"{base}/bulk/delete", json=[PREFIX + t for t in terms], headers=headers, timeout=20).raise_for_status()
    except httpx.HTTPError as exc:
        log.warning("No se pudo limpiar la cola: %s", type(exc).__name__)
