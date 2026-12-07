import pandas as pd
import json
from pathlib import Path

import pytest

from radar import build

TOP_KEYS = {"slug", "name", "updated", "partial", "trends", "marketplace", "competition", "social", "opportunity", "points", "businesses", "sources", "missing"}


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
        "businesses": {"total": 3, "list": [], "bySize": {"0 a 5 personas": 3}, "byActivity": []},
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


def test_negocios_del_denue_llegan_al_reporte(tmp_path: Path, fake_sources, monkeypatch):
    build.main(limit=None, only=["velas-aromaticas"], out=tmp_path)
    report = json.loads((tmp_path / "products" / "velas-aromaticas.json").read_text(encoding="utf-8"))
    assert report["businesses"]["total"] == 3 and report["businesses"]["bySize"] == {"0 a 5 personas": 3}
    monkeypatch.setattr(build.denue, "fetch", lambda t: None)
    build.main(limit=None, only=["velas-aromaticas"], out=tmp_path)
    report = json.loads((tmp_path / "products" / "velas-aromaticas.json").read_text(encoding="utf-8"))
    assert report["businesses"] is None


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
    monkeypatch.setattr(build.queue, "pull", lambda: [("llaveros de resina", "Llaveros de resina")])
    acked = []
    monkeypatch.setattr(build.queue, "ack", lambda terms: acked.extend(terms))
    build.main(limit=0, only=None, out=tmp_path)
    rep = json.loads((tmp_path / "products" / "llaveros-de-resina.json").read_text(encoding="utf-8"))
    assert rep["name"] == "Llaveros de resina"
    assert acked == ["llaveros de resina"]


def test_la_cola_tiene_tope_por_noche(tmp_path: Path, fake_sources, monkeypatch):
    terms = [(f"producto {i}", f"producto {i}") for i in range(build.MAX_FREE_PER_RUN + 5)]
    monkeypatch.setattr(build.queue, "pull", lambda: terms)
    acked = []
    monkeypatch.setattr(build.queue, "ack", lambda t: acked.extend(t))
    build.main(limit=0, only=None, out=tmp_path)
    # Solo se procesan y se quitan de la cola los primeros; el resto espera a la noche siguiente.
    assert acked == [k for k, _ in terms[: build.MAX_FREE_PER_RUN]]


@pytest.mark.parametrize("term", ["=HYPERLINK(\"http://x\",\"y\")", "!!", "x/../../otra", "venta de pistolas", "a" * 61, "a", "cafe\u200bteria"])
def test_termino_libre_invalido_se_descarta(term):
    assert build.queue.valid_term(term) is False


@pytest.mark.parametrize("term", ["Llaveros de resina", "café de olla", "tenis talla 27.5"])
def test_termino_libre_valido(term):
    assert build.queue.valid_term(term) is True


def test_la_cola_limpia_tambien_lo_descartado(tmp_path: Path, fake_sources, monkeypatch):
    pulled = [(t.lower(), t) for t in ["Velas aromaticas!", "!!", "=cmd", "Llaveros de resina"]]
    monkeypatch.setattr(build.queue, "pull", lambda: pulled)
    acked: list[str] = []
    monkeypatch.setattr(build.queue, "ack", lambda t: acked.extend(t))
    build.main(limit=0, only=None, out=tmp_path)
    assert sorted(acked) == sorted(k for k, _ in pulled)
    assert [p.name for p in (tmp_path / "products").glob("*.json")] == ["llaveros-de-resina.json"]


def test_explorar_ignora_terminos_libres_y_reportes_sin_competencia(tmp_path: Path, fake_sources, monkeypatch):
    monkeypatch.setattr(build.queue, "pull", lambda: [("llaveros de resina", "Llaveros de resina")])
    monkeypatch.setattr(build.queue, "ack", lambda t: None)
    build.main(limit=None, only=["velas-aromaticas"], out=tmp_path)
    monkeypatch.setattr(build.denue, "fetch", lambda t: None)
    monkeypatch.setattr(build.mercadolibre, "fetch", lambda t: None)
    monkeypatch.setattr(build.queue, "pull", lambda: [])
    build.main(limit=None, only=["salsa-macha"], out=tmp_path)
    explore = json.loads((tmp_path / "explore.json").read_text(encoding="utf-8"))
    slugs = {e["slug"] for rows in explore["byState"].values() for e in rows}
    assert slugs == {"velas-aromaticas"}


def test_estado_sin_vendedores_en_linea_cuenta_como_cero():
    pop = {"HGO": 100_000, "COL": 100_000}
    assert build.online_competition({"sellersByState": {"HGO": 3}}, pop) == {"HGO": 3.0, "COL": 0.0}
