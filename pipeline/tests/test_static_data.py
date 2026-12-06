import pytest

from radar.states import STATES
from radar.static_data import RUBROS, household_spend, internet_share, population

CODES = {s.code for s in STATES}


def test_poblacion_total_mexico():
    assert sum(population().values()) == 126_014_024  # Censo 2020


def test_cada_tabla_cubre_32_estados():
    assert set(population()) == CODES
    assert set(internet_share()) == CODES
    for rubro in RUBROS:
        assert set(household_spend(rubro)) == CODES


def test_internet_es_proporcion():
    assert all(0 < v < 1 for v in internet_share().values())


def test_gasto_cdmx_mayor_que_chiapas():
    gasto = household_spend("gasto_total")
    assert gasto["CDMX"] > gasto["CHIS"] > 0


def test_rubro_desconocido_falla():
    with pytest.raises(KeyError):
        household_spend("juguetes")
