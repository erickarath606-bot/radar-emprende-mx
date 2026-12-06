"""Índice de Oportunidad por estado y la razón que lo explica (reglas publicadas en Método)."""

from __future__ import annotations

import math

from radar.states import STATES

WEIGHTS: dict[str, float] = {
    "interest": 0.20,
    "pop": 0.15,
    "spend": 0.15,
    "internet": 0.15,
    "competition": 0.35,
}
NEUTRAL = 0.5  # valor normalizado cuando no hay dato o todos los estados son iguales
HUECO_REAL_MIN = 65.0

Series = dict[str, float | None] | None


def round1(x: float) -> float:
    """Un decimal, medios hacia arriba, igual que Math.round(10 * x) / 10 en el Worker."""
    return math.floor(10 * x + 0.5) / 10


def density(counts: dict[str, int], pop: dict[str, int]) -> dict[str, float | None]:
    """Negocios por cada 100 mil habitantes; None si no hay población o el estado no respondió."""
    return {
        state: (counts[state] / people * 100_000 if people and state in counts else None)
        for state, people in pop.items()
    }


def _normalize(values: Series, log: bool = False) -> dict[str, float] | None:
    if values is None:
        return None
    present = {
        k: (math.log10(1 + v) if log else v) for k, v in values.items() if v is not None
    }
    if not present:
        return None
    lo, hi = min(present.values()), max(present.values())
    out: dict[str, float] = {}
    for s in STATES:
        v = present.get(s.code)
        out[s.code] = NEUTRAL if v is None or hi == lo else (v - lo) / (hi - lo)
    return out


def _reason(f: dict[str, float], score: float) -> str:
    if f.get("interest", NEUTRAL) < 0.25:
        return "sin_demanda"
    if f.get("spend", NEUTRAL) < 0.30:
        return "bajo_poder_compra"
    if f.get("pop", NEUTRAL) < 0.15:
        return "poblacion_chica"
    if f.get("internet", NEUTRAL) < 0.35:
        return "brecha_digital"
    if f.get("competition", NEUTRAL) > 0.70:
        return "mucha_competencia"
    if "competition" not in f:
        return "sin_datos_competencia"
    if score >= HUECO_REAL_MIN:
        return "hueco_real"
    return "mercado_normal"


def opportunity(
    interest: Series, pop: Series, spend: Series, internet: Series, competition: Series
) -> list[dict]:
    """Índice 0–100 por estado. Una fuente en None reparte su peso entre las demás.

    Sin interés ni competencia el índice solo mediría población y gasto, igual para
    cualquier producto: en ese caso no hay índice.
    """
    if interest is None and competition is None:
        return []
    norm = {
        "interest": _normalize(interest),
        "pop": _normalize(pop, log=True),
        "spend": _normalize(spend),
        "internet": _normalize(internet),
        "competition": _normalize(competition),
    }
    active = {k: w for k, w in WEIGHTS.items() if norm[k] is not None}
    total = sum(active.values())
    result = []
    for s in STATES:
        f = {k: norm[k][s.code] for k in active}
        raw = sum(
            w * ((1 - f[k]) if k == "competition" else f[k]) for k, w in active.items()
        )
        score = round1(100 * raw / total) if total else 0.0
        result.append({"state": s.code, "score": score, "reason": _reason(f, score)})
    return sorted(result, key=lambda x: x["score"], reverse=True)
