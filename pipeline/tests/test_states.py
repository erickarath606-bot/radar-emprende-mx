from radar.states import STATES, by_code, by_name


def test_hay_32_estados_unicos():
    assert len(STATES) == 32
    assert len({s.code for s in STATES}) == 32
    assert len({s.inegi for s in STATES}) == 32
    assert len({(s.col, s.row) for s in STATES}) == 32


def test_claves_inegi_oficiales():
    assert by_code("AGS").inegi == "01"
    assert by_code("CDMX").inegi == "09"
    assert by_code("MEX").inegi == "15"
    assert by_code("ZAC").inegi == "32"


def test_by_name_ignora_acentos():
    assert by_name("queretaro").code == "QRO"
    assert by_name("Querétaro de Arteaga").code == "QRO"
    assert by_name("Estado de México").code == "MEX"
    assert by_name("México").code == "MEX"
    assert by_name("Ciudad de México").code == "CDMX"
    assert by_name("Distrito Federal").code == "CDMX"
    assert by_name("Coahuila de Zaragoza").code == "COA"
    assert by_name("Michoacán de Ocampo").code == "MICH"
    assert by_name("Veracruz de Ignacio de la Llave").code == "VER"


def test_by_name_desconocido_falla():
    import pytest

    with pytest.raises(KeyError):
        by_name("Atlantis")
