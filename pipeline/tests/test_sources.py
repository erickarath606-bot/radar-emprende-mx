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
        # INEGI contesta con texto cuando un estado no tiene negocios.
        return httpx.Response(200, json=hgo) if "/13/" in request.url.path else httpx.Response(200, text="No hay resultados. ")

    respx.get(url__startswith=denue.BASE).mock(side_effect=responder)
    r = denue.fetch("velas aromáticas")
    assert r["byState"]["HGO"] == 3 and r["byState"]["QRO"] == 0
    assert {"state": "HGO", "locality": "PACHUCA DE SOTO", "count": 2} in r["byLocality"]


def _fila(nombre, estrato, actividad, lat="20.1", lon="-98.7", web=""):
    return {
        "Nombre": nombre, "Clase_actividad": actividad, "Estrato": estrato,
        "Tipo_vialidad": "CALLE", "Calle": "HIDALGO", "Num_Exterior": "12", "Colonia": "CENTRO", "CP": "42000",
        "Ubicacion": "PACHUCA DE SOTO, Pachuca de Soto, HIDALGO", "Sitio_internet": web,
        "Latitud": lat, "Longitud": lon,
    }


@respx.mock
def test_denue_guarda_lista_de_negocios_y_desglose(monkeypatch):
    monkeypatch.setenv("DENUE_TOKEN", "k")
    venta = "Comercio al por menor de artículos de regalo"
    hgo = [
        _fila("VELAS LUZ", "0 a 5 personas", venta, web="www.velasluz.mx"),
        _fila("AROMAS", "0 a 5 personas", venta),
        _fila("CERERA DEL VALLE", "11 a 30 personas", "Fabricación de velas", lat="", lon=""),
    ]

    def responder(request):
        return httpx.Response(200, json=hgo if "/13/" in request.url.path else [])

    respx.get(url__startswith=denue.BASE).mock(side_effect=responder)
    b = denue.fetch("velas")["businesses"]
    assert b["total"] == 3
    assert b["bySize"] == {"0 a 5 personas": 2, "11 a 30 personas": 1}
    assert b["byActivity"][0] == {"name": venta, "count": 2}
    luz = b["list"][0]
    assert luz == {
        "name": "VELAS LUZ", "activity": venta, "size": "0 a 5 personas",
        "address": "CALLE HIDALGO 12, CENTRO, CP 42000", "city": "Pachuca de Soto", "state": "HGO",
        "lat": 20.1, "lon": -98.7, "web": "www.velasluz.mx", "phone": "", "email": "",
    }
    # sin coordenadas válidas no entra a la lista, pero sí cuenta en el total y el desglose
    assert [x["name"] for x in b["list"]] == ["VELAS LUZ", "AROMAS"]


def test_denue_muestra_reparte_entre_estados():
    filas = {"HGO": [{"name": f"h{i}"} for i in range(5)], "QRO": [{"name": "q0"}], "JAL": []}
    assert [x["name"] for x in denue.sample(filas, 4)] == ["h0", "q0", "h1", "h2"]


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


def test_denue_descarta_coordenadas_no_finitas_y_recorta_la_calle():
    from radar.sources import denue
    assert denue.business({"Latitud": "nan", "Longitud": "-98.7"}, "HGO") is None
    b = denue.business({"Latitud": "20.1", "Longitud": "-98.7", "Tipo_vialidad": " CALLE ", "Calle": "HIDALGO ", "Num_Exterior": "12"}, "HGO")
    assert b["address"] == "CALLE HIDALGO 12"


@respx.mock
def test_denue_separa_proveedores_con_su_contacto(monkeypatch):
    monkeypatch.setenv("DENUE_TOKEN", "k")
    mayorista = {**_fila("CERAS DEL CENTRO", "6 a 10 personas", "Comercio al por mayor de otras materias primas"),
                 "Telefono": " 7711234567 ", "Correo_e": "VENTAS@CERAS.MX "}
    fabrica = _fila("VELAS HIDALGO", "11 a 30 personas", "Fabricación de velas", lat="", lon="")
    tienda = _fila("AROMAS", "0 a 5 personas", "Comercio al por menor de artículos de regalo")

    def responder(request):
        rows = [mayorista, fabrica, tienda] if "/13/" in request.url.path else []
        return httpx.Response(200, json=rows)

    respx.get(url__startswith=denue.BASE).mock(side_effect=responder)
    s = denue.fetch("velas")["businesses"]["suppliers"]
    # el fabricante sin coordenadas cuenta en el total aunque no entre a la lista
    assert s["total"] == 2
    assert [x["name"] for x in s["list"]] == ["CERAS DEL CENTRO"]
    assert s["list"][0]["phone"] == "7711234567" and s["list"][0]["email"] == "ventas@ceras.mx"
