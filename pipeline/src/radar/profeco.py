"""Precios de Profeco («Quién es Quién en los Precios», datos abiertos, mensual).

Uso: uv run python -m radar.profeco --out ../web/public/data
Escribe qqp/index.json (lista de productos) y qqp/<slug>.json (precios por presentación del último mes).
Solo descarga de nuevo cuando Profeco publica un archivo distinto (Last-Modified).
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import re
import shutil
import subprocess
import tempfile
from datetime import date
from pathlib import Path

import httpx
import pandas as pd

from radar.build import _write, slugify

URL = "https://datos.profeco.gob.mx/docs/qqp/{year}.rar"
COLS = ["producto", "presentacion", "marca", "categoria", "precio", "cadena_comercial", "giro"]
ABASTO = {"Central de Abasto", "Mercados"}  # precio cercano al mayoreo
MAX_ITEMS = 12
CHEAPEST = 3
# bsdtar lee RAR; en Windows es tar.exe y en Ubuntu viene en libarchive-tools.
BSDTAR = os.environ.get("RADAR_BSDTAR", "bsdtar")
log = logging.getLogger("radar.profeco")


def latest_month(names: list[str]) -> tuple[str, list[str]]:
    """De nombres como «2026/10-2026_Q1.csv», el último mes (AAAA-MM) y sus archivos."""
    months: dict[str, list[str]] = {}
    for n in names:
        m = re.search(r"(\d{2})-(\d{4})_Q\d\.csv$", n)
        if m:
            months.setdefault(f"{m[2]}-{m[1]}", []).append(n)
    last = max(months)
    return last, sorted(months[last])


def _money(v: float) -> float:
    return round(float(v), 2)


def _item(pres: str, marca: str, h: pd.DataFrame) -> dict:
    abasto = h[h["giro"].isin(ABASTO)]["precio"]
    shops = h[~h["giro"].isin(ABASTO)].groupby("cadena_comercial")["precio"].median().sort_values().head(CHEAPEST)
    return {
        "presentacion": pres, "marca": marca, "n": len(h),
        "min": _money(h["precio"].min()), "median": _money(h["precio"].median()), "max": _money(h["precio"].max()),
        "abasto": _money(abasto.median()) if len(abasto) else None,
        "cheapest": [{"chain": c, "median": _money(p)} for c, p in shops.items()],
    }


def summarize(df: pd.DataFrame, month: str) -> tuple[list[dict], dict[str, dict]]:
    """Índice de productos y, por producto, sus presentaciones más capturadas con rango y cadenas más baratas."""
    df = df[pd.to_numeric(df["precio"], errors="coerce") > 0].astype({"precio": float})
    index, files = [], {}
    for prod, g in df.groupby("producto", sort=True):
        slug = slugify(prod)
        cat = str(g["categoria"].mode().iat[0])
        items = [_item(p, m, h) for (p, m), h in g.groupby(["presentacion", "marca"], sort=True)]
        items.sort(key=lambda x: -x["n"])
        files[slug] = {"producto": prod, "categoria": cat, "month": month, "items": items[:MAX_ITEMS]}
        index.append({"p": prod, "s": slug, "c": cat})
    return index, files


def _download(client: httpx.Client, url: str, dest: Path) -> None:
    with client.stream("GET", url) as r:
        r.raise_for_status()
        with dest.open("wb") as f:
            for chunk in r.iter_bytes():
                f.write(chunk)


def _read_month(rar: Path, tmp: Path) -> tuple[str, pd.DataFrame]:
    names = subprocess.run([BSDTAR, "-tf", str(rar)], check=True, capture_output=True, text=True).stdout.split()
    month, files = latest_month(names)
    subprocess.run([BSDTAR, "-xf", str(rar), "-C", str(tmp), *files], check=True)
    frames = [pd.read_csv(tmp / f, encoding="utf-8-sig", usecols=COLS, encoding_errors="replace") for f in files]
    return month, pd.concat(frames, ignore_index=True)


def update(out: Path) -> bool:
    """Descarga y resume el archivo del año más reciente; False si no había nada nuevo."""
    folder = out / "qqp"
    current = json.loads((folder / "index.json").read_text(encoding="utf-8")) if (folder / "index.json").exists() else {}
    with httpx.Client(timeout=600, follow_redirects=True, headers={"User-Agent": "radar-emprende"}) as client:
        year = date.today().year
        head = client.head(URL.format(year=year))
        if head.status_code == 404:  # en enero aún no existe el archivo del año
            year -= 1
            head = client.head(URL.format(year=year))
        head.raise_for_status()
        stamp = head.headers.get("last-modified", "")
        if stamp and current.get("source") == stamp:
            log.info("Profeco: sin archivo nuevo")
            return False
        with tempfile.TemporaryDirectory() as t:
            tmp = Path(t)
            _download(client, URL.format(year=year), tmp / "qqp.rar")
            month, df = _read_month(tmp / "qqp.rar", tmp)
    index, files = summarize(df, month)
    if folder.exists():
        shutil.rmtree(folder)  # productos que Profeco dejó de medir no deben quedar con precios viejos
    for slug, data in files.items():
        _write(folder / f"{slug}.json", data)
    _write(folder / "index.json", {"month": month, "source": stamp, "products": index})
    log.info("Profeco: %s productos de %s", len(index), month)
    return True


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[3] / "web" / "public" / "data"))
    update(Path(ap.parse_args().out))
