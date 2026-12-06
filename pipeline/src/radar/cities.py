"""Localidades urbanas (Censo 2020) para ubicar en el mapa las ciudades de vendedores y negocios."""

from __future__ import annotations

from dataclasses import dataclass
from functools import cache

import pandas as pd

from radar.states import normalize
from radar.static_data import DATA_DIR


@dataclass(frozen=True)
class City:
    state: str
    municipality: str
    name: str
    lat: float
    lon: float
    population: int


@cache
def cities() -> tuple[City, ...]:
    df = pd.read_csv(DATA_DIR / "localidades_2020.csv", comment="#", dtype={"estado": str})
    return tuple(
        City(r.estado, r.municipio, r.nombre, float(r.lat), float(r.lon), int(r.poblacion))
        for r in df.itertuples()
    )


def _biggest(candidates: list[City]) -> City | None:
    return max(candidates, key=lambda c: c.population) if candidates else None


def find_city(name: str, state: str | None = None) -> City | None:
    """Localidad por nombre (o por municipio) dentro de un estado; la más poblada si hay varias."""
    key = normalize(name)
    pool = [c for c in cities() if state is None or c.state == state]
    for match in (
        lambda c: normalize(c.name) == key,
        lambda c: normalize(c.municipality) == key,
        lambda c: normalize(c.name).startswith(key + " "),
    ):
        found = _biggest([c for c in pool if match(c)])
        if found:
            return found
    return None
