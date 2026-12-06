"""Orquesta los recolectores y escribe los JSON que lee el sitio.

Uso: uv run python -m radar.build --limit 60 --out ../web/public/data
"""

from __future__ import annotations

import argparse
import json
import logging
import re
from datetime import date
from pathlib import Path

import pandas as pd

from radar import queue
from radar.cities import find_city
from radar.scoring import density, opportunity
from radar.sources import denue, mercadolibre, trends, youtube
from radar.states import normalize
from radar.static_data import RUBROS, household_spend, internet_share, population

ROOT = Path(__file__).resolve().parents[2]
CATALOG_CSV = ROOT / "catalogo.csv"
TODAY = date.today().isoformat()
SOURCES = {
    "Google Trends": "https://trends.google.com/trends/explore?geo=MX",
    "Mercado Libre": "https://www.mercadolibre.com.mx",
    "INEGI DENUE": "https://www.inegi.org.mx/app/mapa/denue/",
    "YouTube": "https://www.youtube.com",
    "INEGI Censo 2020": "https://www.inegi.org.mx/programas/ccpv/2020/",
    "INEGI ENIGH 2024": "https://www.inegi.org.mx/programas/enigh/nc/2024/",
    "INEGI ENDUTIH 2024": "https://www.inegi.org.mx/programas/endutih/2024/",
}
log = logging.getLogger("radar.build")


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", normalize(text)).strip("-")


def _write(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def _points(ml: dict | None, dn: dict | None) -> list[dict] | None:
    if ml is None and dn is None:
        return None
    acc: dict[tuple[str, str], dict] = {}

    def slot(name: str | None, state: str | None) -> dict | None:
        city = find_city(name, state) if name and state else None
        if city is None:
            return None
        key = (city.state, city.name)
        if key not in acc:
            acc[key] = {"name": city.name, "municipality": city.municipality, "state": city.state,
                        "lat": city.lat, "lon": city.lon, "businesses": 0, "sellers": 0,
                        "salesMxnMin": None, "salesMxnMax": None}
        return acc[key]

    for row in (dn or {}).get("byLocality", []):
        p = slot(row["locality"], row["state"])
        if p:
            p["businesses"] += row["count"]
    for item in (ml or {}).get("detail", []):
        p = slot(item["city"], item["state"])
        if not p:
            continue
        p["sellers"] += 1
        if item["soldMin"] is not None:
            p["salesMxnMin"] = (p["salesMxnMin"] or 0) + round(item["soldMin"] * item["price"])
            p["salesMxnMax"] = (p["salesMxnMax"] or 0) + round(item["soldMax"] * item["price"])
    return sorted(acc.values(), key=lambda p: (p["salesMxnMax"] or -1, p["businesses"]), reverse=True)


def online_competition(ml: dict, pop: dict[str, int]) -> dict[str, float | None]:
    """Vendedores de Mercado Libre por 100 mil hab. Un estado sin vendedores tiene 0, no 'sin dato'."""
    sellers = ml.get("sellersByState") or {}
    return density({s: sellers.get(s, 0) for s in pop}, pop)


def report(slug: str, name: str, term: str, rubro: str) -> dict:
    tr, ml, dn, yt = trends.fetch(term), mercadolibre.fetch(term), denue.fetch(term), youtube.fetch(term)
    missing = [n for n, v in (("Google Trends", tr), ("Mercado Libre", ml), ("INEGI DENUE", dn), ("YouTube", yt)) if v is None]
    pop = population()
    competition = None
    if dn is not None:
        dens = density(dn["byState"], pop)
        competition = {"byState": {s: {"count": dn["byState"].get(s), "per100k": d} for s, d in dens.items()}}
    if ml is not None and dn is None:  # sin DENUE, la competencia en línea sustituye
        dens = online_competition(ml, pop)
    elif dn is None:
        dens = None
    opp = opportunity(
        interest=tr["byState"] if tr else None,
        pop=pop,
        spend=household_spend(rubro),
        internet=internet_share(),
        competition=dens,
    )
    used = [n for n in ("Google Trends", "Mercado Libre", "INEGI DENUE", "YouTube") if n not in missing]
    used += ["INEGI Censo 2020", "INEGI ENIGH 2024", "INEGI ENDUTIH 2024"]
    return {
        "slug": slug,
        "name": name,
        "updated": TODAY,
        "partial": tr is None,
        "trends": tr,
        "marketplace": {k: v for k, v in ml.items() if k != "detail"} if ml else None,
        "competition": competition,
        "social": yt,
        "opportunity": opp,
        "points": _points(ml, dn),
        "sources": [{"name": n, "url": SOURCES[n], "date": TODAY} for n in used],
        "missing": missing,
    }


def _trend_label(yoy: float | None) -> str | None:
    if yoy is None:
        return None
    return "sube" if yoy > 10 else "baja" if yoy < -10 else "estable"


def _has_competition(rep: dict) -> bool:
    return bool(rep.get("competition")) or bool(rep.get("marketplace"))


def _load_reports(out: Path) -> dict[str, dict]:
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (out / "products").glob("*.json")}


def _write_indexes(catalog: pd.DataFrame, out: Path) -> None:
    reports = _load_reports(out)
    products = []
    for r in catalog.itertuples():
        rep = reports.get(r.slug)
        yoy = (rep.get("trends") or {}).get("yoy") if rep else None
        products.append({"slug": r.slug, "name": r.nombre, "synonyms": [s for s in str(r.sinonimos).split(";") if s],
                         "category": r.categoria, "trend": _trend_label(yoy)})
    _write(out / "catalog.json", {"updated": TODAY, "products": products})
    rising = sorted(
        ({"slug": s, "name": rep["name"], "yoy": rep["trends"]["yoy"]} for s, rep in reports.items()
         if rep.get("trends") and rep["trends"].get("yoy") is not None),
        key=lambda x: x["yoy"], reverse=True)[:10]
    by_state: dict[str, list[dict]] = {}
    in_catalog = set(catalog["slug"])
    # Explorar compara productos del catálogo con datos de competencia: sin ella el índice
    # solo dice qué estado es grande y rico, y un término libre no debe aparecer a otros.
    for s, rep in reports.items():
        if s not in in_catalog or not _has_competition(rep):
            continue
        for o in rep["opportunity"]:
            by_state.setdefault(o["state"], []).append({"slug": s, "name": rep["name"], "score": o["score"]})
    by_state = {k: sorted(v, key=lambda x: x["score"], reverse=True)[:5] for k, v in by_state.items()}
    _write(out / "explore.json", {"updated": TODAY, "rising": rising, "byState": by_state})
    _write(out / "static.json", {"updated": TODAY, "population": population(), "internet": internet_share(),
                                 "spend": {r: household_spend(r) for r in RUBROS}})


def _pick(catalog: pd.DataFrame, out: Path, limit: int | None, only: list[str] | None) -> pd.DataFrame:
    if only is not None:
        return catalog[catalog["slug"].isin(only)]
    reports = _load_reports(out)
    age = catalog["slug"].map(lambda s: reports.get(s, {}).get("updated", ""))
    ordered = catalog.assign(_age=age).sort_values("_age", kind="stable")
    return ordered if limit is None else ordered.head(limit)


def _quiet_http() -> None:
    """httpx registra cada URL en INFO, y las URLs llevan llaves (DENUE, YouTube)."""
    for name in ("httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.WARNING)


_quiet_http()


# Con la pausa de Trends (8 s + reintentos), 40 términos libres caben holgados en la tanda nocturna.
MAX_FREE_PER_RUN = 40


def main(limit: int | None, only: list[str] | None, out: Path) -> None:
    catalog = pd.read_csv(CATALOG_CSV, dtype=str).fillna("")
    known = set(catalog["slug"])
    pulled = queue.pull()
    usable = [(k, t) for k, t in pulled if queue.valid_term(t) and slugify(t) and slugify(t) not in known]
    free = usable[:MAX_FREE_PER_RUN]
    for _, term in free:
        log.info("Término libre: %s", term)
        _write(out / "products" / f"{slugify(term)}.json", report(slugify(term), term.strip(), term, "gasto_total"))
    # Lo inválido o ya del catálogo se borra de la cola; lo válido que no cupo espera a mañana.
    waiting = {k for k, _ in usable[MAX_FREE_PER_RUN:]}
    done = [k for k, _ in pulled if k not in waiting]
    if done:
        queue.ack(done)
    for r in _pick(catalog, out, limit, only).itertuples():
        log.info("Producto: %s", r.nombre)
        _write(out / "products" / f"{r.slug}.json", report(r.slug, r.nombre, r.nombre, r.rubro_enigh))
    _write_indexes(catalog, out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Genera los datos de Radar Emprende MX")
    parser.add_argument("--limit", type=int, default=None, help="productos del catálogo a actualizar (los más viejos)")
    parser.add_argument("--only", nargs="*", default=None, help="slugs específicos")
    parser.add_argument("--out", type=Path, default=ROOT.parent / "web" / "public" / "data")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    _quiet_http()
    main(args.limit, args.only, args.out)
