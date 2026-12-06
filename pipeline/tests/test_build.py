import pandas as pd
import json
from pathlib import Path

import pytest

from radar import build

TOP_KEYS = {"slug", "name", "updated", "partial", "trends", "marketplace", "competition", "social", "opportunity", "points", "sources", "missing"}


@pytest.fixture
def fake_sources(monkeypatch):
    monkeypatch.setattr(build.trends, "fetch", lambda t: {"monthly": [{"date": "2026-01", "value": 50.0}], "byState": {"QRO": 100, "CDMX": 60}, "yoy": 38.0})
    monkeypatch.setattr(build.mercadolibre, "fetch", lambda t: {
        "listings": 4210, "priceP25": 129.0, "priceP75": 349.0, "soldRanges": ["+100 vendidos"],
        "sellersByState": {"HGO": 1, "QRO": 1},
        "detail": [
            {"city": "Pachuca de Soto", "state": "HGO", "price": 100.0, "soldMin": 100, "soldMax": 150},
            {"city": "Ciudad Imaginaria", "state": "QRO", "price": 200.0, "soldMin": 5, "soldMax": 25},
        ],
    })
    monkeypatch.setattr(build.denue, "fetch", lambda t: {
        "byState": {"HGO": 3, "QRO": 0},
        "byLocality": [{"state": "HGO", "locality": "PACHUCA DE SOTO", "count": 2}],
    })
    monkeypatch.setattr(build.youtube, "fetch", lambda t: None)
    monkeypatch.setattr(build.queue, "pull", lambda: [])


def test_build_escribe_contrato(tmp_path: Path, fake_sources):
    build.main(limit=2, only=None, out=tmp_path)
    catalog = json.loads((tmp_path / "catalog.json").read_text(encoding="utf-8"))
    assert len(catalog["products"]) == len(pd.read_csv(build.CATALOG_CSV))
    assert set(catalog["products"][0]) == {"slug", "name", "synonyms", "category", "trend"}
    files = sorted((tmp_path / "products").glob("*.json"))
    assert len(files) == 2
    report = json.loads(files[0].read_text(encoding="utf-8"))
    assert set(report) == TOP_KEYS
    assert len(report["opportunity"]) == 32
    assert report["missing"] == ["YouTube"]
    assert report["partial"] is False
    assert (tmp_path / "explore.json").exists() and (tmp_path / "static.json").exists()


def test_puntos_por_localidad(tmp_path: Path, fake_sources):
    build.main(limit=None, only=["velas-aromaticas"], out=tmp_path)
    report = json.loads((tmp_path / "products" / "velas-aromaticas.json").read_text(encoding="utf-8"))
    pachuca = next(p for p in report["points"] if p["name"] == "Pachuca de Soto")
    assert pachuca["state"] == "HGO" and pachuca["businesses"] == 2 and pachuca["sellers"] == 1
    assert pachuca["salesMxnMin"] == 10000 and pachuca["salesMxnMax"] == 15000
    assert all(p["name"] != "Ciudad Imaginaria" for p in report["points"])


def test_competencia_por_100k(tmp_path: Path, fake_sources):
    build.main(limit=None, only=["velas-aromaticas"], out=tmp_path)
    report = json.loads((tmp_path / "products" / "velas-aromaticas.json").read_text(encoding="utf-8"))
    hgo = report["competition"]["byState"]["HGO"]
    assert hgo["count"] == 3 and hgo["per100k"] == pytest.approx(3 / 3082841 * 100000, rel=1e-3)


def test_sin_trends_es_parcial(tmp_path: Path, fake_sources, monkeypatch):
    monkeypatch.setattr(build.trends, "fetch", lambda t: None)
    build.main(limit=None, only=["salsa-macha"], out=tmp_path)
    report = json.loads((tmp_path / "products" / "salsa-macha.json").read_text(encoding="utf-8"))
    assert report["partial"] is True and "Google Trends" in report["missing"]


def test_termino_libre_de_la_cola(tmp_path: Path, fake_sources, monkeypatch):
    monkeypatch.setattr(build.queue, "pull", lambda: ["Llaveros de resina"])
    acked = []
    monkeypatch.setattr(build.queue, "ack", lambda terms: acked.extend(terms))
    build.main(limit=0, only=None, out=tmp_path)
    assert (tmp_path / "products" / "llaveros-de-resina.json").exists()
    assert acked == ["Llaveros de resina"]


def test_la_cola_tiene_tope_por_noche(tmp_path: Path, fake_sources, monkeypatch):
    terms = [f"producto {i}" for i in range(build.MAX_FREE_PER_RUN + 5)]
    monkeypatch.setattr(build.queue, "pull", lambda: terms)
    acked = []
    monkeypatch.setattr(build.queue, "ack", lambda t: acked.extend(t))
    build.main(limit=0, only=None, out=tmp_path)
    # Solo se procesan y se quitan de la cola los primeros; el resto espera a la noche siguiente.
    assert acked == terms[: build.MAX_FREE_PER_RUN]
