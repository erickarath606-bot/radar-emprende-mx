from radar.scoring import density, opportunity
from radar.states import STATES

CODES = [s.code for s in STATES]


def flat(value: float) -> dict[str, float]:
    return {c: value for c in CODES}


def ramp() -> dict[str, float]:
    return {c: float(i) for i, c in enumerate(CODES)}


def test_density_sin_poblacion():
    d = density({"QRO": 5, "COL": 3}, {"QRO": 0, "COL": 731_391})
    assert d["QRO"] is None
    assert round(d["COL"], 3) == round(3 / 731_391 * 100_000, 3)


def test_density_estado_sin_negocios_es_cero():
    d = density({"COL": 0}, {"COL": 731_391})
    assert d["COL"] == 0.0


def _base() -> dict:
    return dict(interest=ramp(), pop=ramp(), spend=ramp(), internet=ramp(), competition=flat(0.0))


def test_devuelve_32_ordenados():
    r = opportunity(**_base())
    assert len(r) == 32
    scores = [x["score"] for x in r]
    assert scores == sorted(scores, reverse=True)
    assert all(0 <= s <= 100 for s in scores)


def test_hueco_real_gana():
    r = opportunity(**_base())
    assert r[0]["state"] == CODES[-1]
    assert r[0]["reason"] == "hueco_real"


def test_sin_demanda_tiene_prioridad():
    r = {x["state"]: x for x in opportunity(**_base())}
    assert r[CODES[0]]["reason"] == "sin_demanda"


def test_mucha_competencia():
    args = _base()
    args["interest"] = flat(1.0)
    args["spend"] = flat(1.0)
    args["pop"] = flat(1.0)
    args["internet"] = flat(1.0)
    comp = flat(0.0)
    comp["QRO"] = 50.0
    args["competition"] = comp
    r = {x["state"]: x for x in opportunity(**args)}
    assert r["QRO"]["reason"] == "mucha_competencia"


def test_fuente_caida_redistribuye_peso():
    args = _base()
    args["interest"] = None
    args["competition"] = {c: float(31 - i) for i, c in enumerate(CODES)}
    r = opportunity(**args)
    assert len(r) == 32 and all(0 <= x["score"] <= 100 for x in r)
    assert r[0]["score"] == 100.0  # el mejor en todo lo demás llega al tope


def test_competencia_none_por_estado_cuenta_como_media():
    args = _base()
    comp = flat(0.0)
    comp["QRO"] = None
    comp["AGS"] = 10.0
    args["competition"] = comp
    r = opportunity(**args)
    assert len(r) == 32


def test_sin_datos_de_competencia_no_hay_hueco_real():
    args = _base()
    args["competition"] = None
    r = opportunity(**args)
    assert all(x["reason"] != "hueco_real" for x in r)
    assert r[0]["reason"] == "sin_datos_competencia"


def test_sin_interes_ni_competencia_no_hay_indice():
    from radar.scoring import opportunity
    pop = {s.code: 1_000_000 for s in __import__("radar.states", fromlist=["STATES"]).STATES}
    assert opportunity(None, pop, pop, pop, None) == []


def test_estado_que_no_respondio_no_cuenta_como_cero_negocios():
    from radar.scoring import density
    d = density({"HGO": 10}, {"HGO": 100_000, "QRO": 100_000})
    assert d == {"HGO": 10.0, "QRO": None}


def test_redondeo_igual_que_el_worker():
    from radar import scoring
    # Math.round de JavaScript sube los medios; round() de Python no siempre.
    assert scoring.round1(12.25) == 12.3 and scoring.round1(64.95) == 65.0 and scoring.round1(0.04) == 0.0
