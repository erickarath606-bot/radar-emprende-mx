import pandas as pd

from radar import profeco


def _rows():
    base = {"producto": "Miel de Abeja", "categoria": "Azúcar y Miel", "marca": "Carlota", "presentacion": "Frasco 500 g"}
    rows = [
        {**base, "precio": 80, "cadena_comercial": "Walmart", "giro": "Supermercado / Tienda de Autoservicio"},
        {**base, "precio": 90, "cadena_comercial": "Walmart", "giro": "Supermercado / Tienda de Autoservicio"},
        {**base, "precio": 70, "cadena_comercial": "Soriana", "giro": "Supermercado / Tienda de Autoservicio"},
        {**base, "precio": 100, "cadena_comercial": "Chedraui", "giro": "Supermercado / Tienda de Autoservicio"},
        {**base, "precio": 60, "cadena_comercial": "Central de Abasto", "giro": "Central de Abasto"},
        {**base, "precio": 0, "cadena_comercial": "Soriana", "giro": "Supermercado / Tienda de Autoservicio"},
        {**base, "presentacion": "Frasco 1 kg", "precio": 150, "cadena_comercial": "Soriana", "giro": "Supermercado / Tienda de Autoservicio"},
        {"producto": "Jitomate", "categoria": "Hortalizas Frescas", "marca": "S/M", "presentacion": "1 Kg. Granel",
         "precio": 21, "cadena_comercial": "Central de Abasto", "giro": "Central de Abasto"},
    ]
    return pd.DataFrame(rows)


def test_resume_por_presentacion_con_rango_abasto_y_cadenas_baratas():
    index, files = profeco.summarize(_rows(), "2026-10")
    assert {"p": "Miel de Abeja", "s": "miel-de-abeja", "c": "Azúcar y Miel"} in index
    miel = files["miel-de-abeja"]
    assert miel["month"] == "2026-10"
    top = miel["items"][0]  # la presentación con más precios va primero
    assert top == {
        "presentacion": "Frasco 500 g", "marca": "Carlota", "n": 5,
        "min": 60.0, "median": 80.0, "max": 100.0, "abasto": 60.0,
        "cheapest": [{"chain": "Soriana", "median": 70.0}, {"chain": "Walmart", "median": 85.0}, {"chain": "Chedraui", "median": 100.0}],
    }
    # un precio en cero es un error de captura y no cuenta
    assert miel["items"][1]["n"] == 1 and miel["items"][1]["abasto"] is None


def test_toma_el_ultimo_mes_disponible():
    names = ["2026/09-2026_Q1.csv", "2026/10-2026_Q2.csv", "2026/10-2026_Q1.csv", "2026/02-2026_Q2.csv"]
    assert profeco.latest_month(names) == ("2026-10", ["2026/10-2026_Q1.csv", "2026/10-2026_Q2.csv"])


def test_limita_presentaciones_por_producto():
    rows = pd.DataFrame([
        {"producto": "Refresco", "categoria": "Refrescos", "marca": "X", "presentacion": f"Lata {i}", "precio": 10 + i,
         "cadena_comercial": "Oxxo", "giro": "Tienda de Conveniencia"}
        for i in range(profeco.MAX_ITEMS + 5)
    ])
    _, files = profeco.summarize(rows, "2026-10")
    assert len(files["refresco"]["items"]) == profeco.MAX_ITEMS
