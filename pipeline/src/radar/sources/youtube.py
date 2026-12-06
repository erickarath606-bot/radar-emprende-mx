"""YouTube Data API: cuántos videos hay del término en México y vistas de los 25 primeros."""

from __future__ import annotations

import os

import httpx

from radar.sources import log

SEARCH = "https://www.googleapis.com/youtube/v3/search"
VIDEOS = "https://www.googleapis.com/youtube/v3/videos"


def fetch(term: str) -> dict | None:
    key = os.environ.get("YOUTUBE_KEY")
    if not key:
        log.info("YouTube: sin llave")
        return None
    try:
        with httpx.Client(timeout=20) as client:
            r = client.get(SEARCH, params={"part": "id", "q": term, "type": "video", "regionCode": "MX", "relevanceLanguage": "es", "maxResults": 25, "key": key})
            r.raise_for_status()
            body = r.json()
            ids = [i["id"]["videoId"] for i in body.get("items", []) if i.get("id", {}).get("videoId")]
            views = 0
            if ids:
                v = client.get(VIDEOS, params={"part": "statistics", "id": ",".join(ids), "key": key})
                v.raise_for_status()
                views = sum(int(i.get("statistics", {}).get("viewCount", 0)) for i in v.json().get("items", []))
    except (httpx.HTTPError, KeyError, ValueError) as exc:
        log.warning("YouTube falló para %r: %s", term, type(exc).__name__)
        return None
    return {"videos": int(body.get("pageInfo", {}).get("totalResults", 0)), "views": views}
