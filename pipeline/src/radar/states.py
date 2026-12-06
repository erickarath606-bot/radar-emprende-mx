"""Los 32 estados de México: clave INEGI, abreviatura, nombre y celda del mapa de cuadros."""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass


@dataclass(frozen=True)
class State:
    code: str
    inegi: str
    name: str
    col: int
    row: int


# (abreviatura, clave INEGI, nombre, columna, fila). Celdas iguales a diseno/mockup.html.
_RAW: tuple[tuple[str, str, str, int, int], ...] = (
    ("AGS", "01", "Aguascalientes", 2, 2),
    ("BC", "02", "Baja California", 0, 0),
    ("BCS", "03", "Baja California Sur", 0, 1),
    ("CAM", "04", "Campeche", 8, 3),
    ("COA", "05", "Coahuila", 3, 0),
    ("COL", "06", "Colima", 1, 4),
    ("CHIS", "07", "Chiapas", 7, 4),
    ("CHH", "08", "Chihuahua", 2, 0),
    ("CDMX", "09", "Ciudad de México", 4, 3),
    ("DUR", "10", "Durango", 2, 1),
    ("GTO", "11", "Guanajuato", 3, 2),
    ("GRO", "12", "Guerrero", 3, 4),
    ("HGO", "13", "Hidalgo", 5, 2),
    ("JAL", "14", "Jalisco", 1, 3),
    ("MEX", "15", "Estado de México", 3, 3),
    ("MICH", "16", "Michoacán", 2, 3),
    ("MOR", "17", "Morelos", 4, 4),
    ("NAY", "18", "Nayarit", 1, 2),
    ("NL", "19", "Nuevo León", 4, 0),
    ("OAX", "20", "Oaxaca", 5, 4),
    ("PUE", "21", "Puebla", 6, 3),
    ("QRO", "22", "Querétaro", 4, 2),
    ("QROO", "23", "Quintana Roo", 9, 3),
    ("SLP", "24", "San Luis Potosí", 4, 1),
    ("SIN", "25", "Sinaloa", 1, 1),
    ("SON", "26", "Sonora", 1, 0),
    ("TAB", "27", "Tabasco", 7, 3),
    ("TAM", "28", "Tamaulipas", 5, 1),
    ("TLAX", "29", "Tlaxcala", 5, 3),
    ("VER", "30", "Veracruz", 6, 2),
    ("YUC", "31", "Yucatán", 9, 2),
    ("ZAC", "32", "Zacatecas", 3, 1),
)

STATES: tuple[State, ...] = tuple(State(*row) for row in _RAW)

_ALIASES: dict[str, str] = {
    "mexico": "MEX",
    "edo. de mexico": "MEX",
    "edomex": "MEX",
    "distrito federal": "CDMX",
    "cdmx": "CDMX",
    "df": "CDMX",
}


def normalize(text: str) -> str:
    """Minúsculas, sin acentos y con espacios simples."""
    decomposed = unicodedata.normalize("NFKD", text)
    plain = "".join(c for c in decomposed if not unicodedata.combining(c))
    return " ".join(plain.lower().split())


_BY_CODE = {s.code: s for s in STATES}
_BY_NAME = {normalize(s.name): s for s in STATES}


def by_code(code: str) -> State:
    return _BY_CODE[code.upper()]


def by_name(name: str) -> State:
    """Busca un estado por nombre oficial, corto o alias. Lanza KeyError si no existe."""
    key = normalize(name)
    if key in _BY_NAME:
        return _BY_NAME[key]
    if key in _ALIASES:
        return _BY_CODE[_ALIASES[key]]
    # Nombres oficiales largos: "Querétaro de Arteaga", "Coahuila de Zaragoza".
    prefixed = [s for n, s in _BY_NAME.items() if key.startswith(n + " ")]
    if prefixed:
        return max(prefixed, key=lambda s: len(normalize(s.name)))
    raise KeyError(f"Estado desconocido: {name!r}")
