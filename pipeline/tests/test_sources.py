import httpx
import pandas as pd
import pytest
import respx

from radar.sources import denue, mercadolibre, trends, youtube

ML_URL = "https://api.mercadolibre.com/sites/MLM/search"


def _ml_item(price: float, sold: int | None, city: str, state: str) -> dict:
    item = {"price": price, "currency_id": "MXN", "seller_address": {"city": {"name": city}, "state": {"name": state}}}
    if sold is not None:
        item["sold_quantity"] = sold
    return item


# ---------------- Mercado Libre ----------------


def test_ml_sin_llave_devuelve_none(monkeypatch):
    for k in ("ML_TOKEN", "ML_CLIENT_ID", "ML_CLIENT_SECRET"):
        monkeypatch.delenv(k, raising=False)
    assert mercadolibre.fetch("velas") is None


@respx.mock
def test_ml_resume_publicaciones(monkeypatch):
    monkeypatch.setenv("ML_TOKEN", "t")
    items = [
        _ml_item(100, 25, "Pachuca de Soto", "Hidalgo"),
        _ml_item(200, 5, "Querétaro", "Querétaro"),
        _ml_item(300, None, "Querétaro", "Querétaro"),
        _ml_item(400, 100, "Cuauhtémoc", "Distrito Federal"),
    ]
    route = respx.get(ML_URL).mock(
        return_value=httpx.Response(200, json={"paging": {"total": 4210}, "results": items})
    )
    r = mercadolibre.fetch("velas aromáticas", pages=1)
    assert route.calls[0].request.headers["Authorization"] == "Bearer t"
    assert r["listings"] == 4210
    assert r["priceP25"] == 175.0 and r["priceP75"] == 325.0
    assert r["sellersByState"] == {"HGO": 1, "QRO": 2, "CDMX": 1}
    assert {"city": "Pachuca de Soto", "state": "HGO", "price": 100.0, "soldMin": 25, "soldMax": 50} in r["detail"]
    assert {"city": "Querétaro", "state": "QRO", "price": 300.0, "soldMin": None, "soldMax": None} in r["detail"]


def test_ml_rango_vendidos():
    assert mercadolibre.sold_range(0) == (0, 0)
    assert mercadolibre.sold_range(100) == (100, 150)
    assert mercadolibre.sold_range(50000) == (50000, 50000)
    assert mercadolibre.sold_range(37) == (37, 37)


@respx.mock
def test_ml_error_devuelve_none(monkeypatch):
    monkeypatch.setenv("ML_TOKEN", "t")
    respx.get(ML_URL).mock(return_value=httpx.Response(500))
    assert mercadolibre.fetch("velas", pages=1) is None


# ---------------- DENUE ----------------


def test_denue_sin_llave_devuelve_none(monkeypatch):
    monkeypatch.delenv("DENUE_TOKEN", raising=False)
    assert denue.fetch("velas") is None


@respx.mock
def test_denue_cuenta_por_estado_y_localidad(monkeypatch):
    monkeypatch.setenv("DENUE_TOKEN", "k")
    hgo = [
        {"Nombre": "VELAS LUZ", "Ubicacion": "PACHUCA DE SOTO, Pachuca de Soto, HIDALGO"},
        {"Nombre": "AROMAS", "Ubicacion": "PACHUCA DE SOTO, Pachuca de Soto, HIDALGO"},
        {"Nombre": "CERA", "Ubicacion": "TULANCINGO, Tulancingo de Bravo, HIDALGO"},
    ]

    def responder(request):
        return httpx.Response(200, json=hgo if "/13/" in request.url.path else [])

    respx.get(url__startswith=denue.BASE).mock(side_effect=responder)
    r = denue.fetch("velas aromáticas")
    assert r["byState"]["HGO"] == 3 and r["byState"]["QRO"] == 0
    assert {"state": "HGO", "locality": "PACHUCA DE SOTO", "count": 2} in r["byLocality"]


@respx.mock
def test_denue_todo_caido_devuelve_none(monkeypatch):
    monkeypatch.setenv("DENUE_TOKEN", "k")
    respx.get(url__startswith=denue.BASE).mock(side_effect=httpx.ConnectTimeout("t"))
    assert denue.fetch("velas") is None


# ---------------- YouTube ----------------


def test_youtube_sin_llave_devuelve_none(monkeypatch):
    monkeypatch.delenv("YOUTUBE_KEY", raising=False)
    assert youtube.fetch("velas") is None


@respx.mock
def test_youtube_suma_vistas(monkeypatch):
    monkeypatch.setenv("YOUTUBE_KEY", "y")
    respx.get(youtube.SEARCH).mock(
        return_value=httpx.Response(200, json={"pageInfo": {"totalResults": 1000000}, "items": [{"id": {"videoId": "a"}}, {"id": {"videoId": "b"}}]})
    )
    respx.get(youtube.VIDEOS).mock(
        return_value=httpx.Response(200, json={"items": [{"statistics": {"viewCount": "10"}}, {"statistics": {"viewCount": "32"}}]})
    )
    assert youtube.fetch("velas") == {"videos": 1000000, "views": 42}


# ---------------- Google Trends ----------------


class FakeTrendReq:
    def __init__(self, *a, **k):
        pass

    def build_payload(self, kw_list, geo, timeframe):
        self.kw = kw_list[0]

    def interest_over_time(self):
        idx = pd.date_range("2024-01-07", periods=104, freq="W")
        values = [10] * 52 + [20] * 52
        return pd.DataFrame({self.kw: values, "isPartial": False}, index=idx)

    def interest_by_region(self, resolution, inc_low_vol):
        return pd.DataFrame({self.kw: [100, 40, 0]}, index=["Querétaro", "Ciudad de México", "Atlantis"])


def test_trends_mensual_estados_y_anual(monkeypatch):
    monkeypatch.setattr(trends, "TrendReq", FakeTrendReq)
    monkeypatch.setattr(trends, "PAUSE_SECONDS", 0)
    r = trends.fetch("velas")
    assert len(r["monthly"]) >= 24 and set(r["monthly"][0]) == {"date", "value"}
    assert r["byState"] == {"QRO": 100, "CDMX": 40}
    assert r["yoy"] == pytest.approx(100.0, abs=10)


def test_trends_error_devuelve_none(monkeypatch):
    class Broken(FakeTrendReq):
        def interest_over_time(self):
            raise RuntimeError("429")

    monkeypatch.setattr(trends, "TrendReq", Broken)
    monkeypatch.setattr(trends, "PAUSE_SECONDS", 0)
    monkeypatch.setattr(trends, "RETRY_SECONDS", 0)
    assert trends.fetch("velas") is None


@respx.mock
def test_denue_codifica_la_diagonal(monkeypatch):
    monkeypatch.setenv("DENUE_TOKEN", "k")
    route = respx.get(url__startswith=denue.BASE).mock(return_value=httpx.Response(200, json=[]))
    denue.fetch("x/../otra")
    assert all("x%2F..%2Fotra" in str(c.request.url.raw_path) for c in route.calls)


def test_los_logs_no_muestran_urls_con_llaves():
    import logging
    from radar import build  # noqa: F401  configura los loggers al importar
    assert logging.getLogger("httpx").getEffectiveLevel() >= logging.WARNING
