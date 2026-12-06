"""Datos estáticos de INEGI ya resumidos por estado (ver scripts/etl_*.py)."""

from __future__ import annotations

from functools import cache
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "estatico"

RUBROS: tuple[str, ...] = (
    "gasto_total",
    "alimentos",
    "vestido_calzado",
    "vivienda",
    "limpieza_cuidado_casa",
    "salud",
    "transporte",
    "educacion_esparcimiento",
    "cuidado_personal",
)


@cache
def _read(name: str) -> pd.DataFrame:
    return pd.read_csv(DATA_DIR / name, comment="#", dtype={"estado": str})


def population() -> dict[str, int]:
    df = _read("poblacion_2020.csv")
    return {r.estado: int(r.valor) for r in df.itertuples()}


def internet_share() -> dict[str, float]:
    df = _read("internet_2024.csv")
    return {r.estado: float(r.valor) for r in df.itertuples()}


def household_spend(rubro: str) -> dict[str, float]:
    """Gasto monetario trimestral promedio por hogar en pesos (ENIGH 2024)."""
    if rubro not in RUBROS:
        raise KeyError(f"Rubro ENIGH desconocido: {rubro!r}")
    df = _read("gasto_hogar_2024.csv")
    sel = df[df["rubro"] == rubro]
    return {r.estado: float(r.valor) for r in sel.itertuples()}
