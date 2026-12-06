from radar.cities import cities, find_city


def test_localidades_urbanas_con_coordenadas_en_mexico():
    todas = cities()
    assert len(todas) > 4000
    assert all(14.0 < c.lat < 33.0 and -118.5 < c.lon < -86.0 for c in todas)
    assert all(c.population >= 2500 for c in todas)


def test_acentos_correctos():
    assert find_city("Juarez", "CHH").name == "Juárez"


def test_busca_por_nombre_y_estado():
    pachuca = find_city("Pachuca de Soto", "HGO")
    assert pachuca is not None and pachuca.state == "HGO"
    assert abs(pachuca.lat - 20.12) < 0.1 and abs(pachuca.lon + 98.73) < 0.1


def test_sin_estado_elige_la_mas_poblada():
    assert find_city("guadalajara").state == "JAL"


def test_nombre_inexistente():
    assert find_city("Gotham", None) is None
