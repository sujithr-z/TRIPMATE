"""Wikimedia / Wikipedia REST & Commons API integration for destination info and photos (P1)."""

from __future__ import annotations

import os
from typing import Any
from urllib.parse import quote

import httpx


class WikimediaClient:
    """Fetches destination summaries and photo metadata from Wikipedia / Wikimedia Commons."""

    def __init__(
        self,
        api_base_url: str | None = None,
        access_token: str | None = None,
        timeout: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        raw_base = api_base_url or os.getenv("WIKIMEDIA_API_BASE_URL", "https://en.wikipedia.org/api/rest_v1")
        self.api_base_url = raw_base.rstrip("/")
        self.summary_base_url = (
            "https://en.wikipedia.org/api/rest_v1"
            if "enterprise.wikimedia.com" in self.api_base_url
            else self.api_base_url
        )
        self.commons_url = "https://commons.wikimedia.org/w/api.php"
        self.access_token = access_token if access_token is not None else os.getenv("WIKIMEDIA_ACCESS_TOKEN", "")
        self.timeout = timeout
        self._client = client

    def _headers(self, include_auth: bool = False) -> dict[str, str]:
        headers = {"User-Agent": "TripMate/0.1 (AI Travel Planner)"}
        if include_auth and self.access_token:
            headers["Authorization"] = f"Bearer {self.access_token}"
        return headers

    def _get(
        self,
        url: str,
        params: dict[str, Any] | None = None,
        include_auth: bool = False,
    ) -> dict[str, Any]:
        headers = self._headers(include_auth=include_auth)
        if self._client is not None:
            resp = self._client.get(url, params=params, headers=headers, timeout=self.timeout)
            resp.raise_for_status()
            return resp.json()
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.get(url, params=params, headers=headers)
            resp.raise_for_status()
            return resp.json()

    def get_summary(self, title: str) -> dict[str, Any]:
        encoded = quote(title.strip().replace(" ", "_"), safe="")
        use_auth = "enterprise.wikimedia.com" in self.summary_base_url
        data = self._get(f"{self.summary_base_url}/page/summary/{encoded}", include_auth=use_auth)
        coords = data.get("coordinates") or {}
        thumb = data.get("thumbnail") or {}
        original = data.get("originalimage") or {}
        return {
            "title": data.get("title") or title,
            "extract": data.get("extract") or "",
            "description": data.get("description") or "",
            "thumbnail_url": thumb.get("source"),
            "image_url": original.get("source") or thumb.get("source"),
            "lat": coords.get("lat"),
            "lon": coords.get("lon"),
            "url": (data.get("content_urls") or {}).get("desktop", {}).get("page"),
            "source": "wikimedia",
        }

    def search_photos(self, query: str, limit: int = 5) -> list[dict[str, Any]]:
        data = self._get(
            self.commons_url,
            {
                "action": "query",
                "generator": "search",
                "gsrsearch": f"{query} filetype:bitmap",
                "gsrnamespace": 6,
                "gsrlimit": max(1, min(15, limit)),
                "prop": "imageinfo",
                "iiprop": "url|size|extmetadata",
                "iiurlwidth": 800,
                "format": "json",
            },
        )
        pages = (data.get("query") or {}).get("pages") or {}
        photos: list[dict[str, Any]] = []
        for page in pages.values():
            info_list = page.get("imageinfo") or []
            if not info_list:
                continue
            info = info_list[0]
            url = info.get("thumburl") or info.get("url")
            if not url:
                continue
            meta = info.get("extmetadata") or {}
            artist = (meta.get("Artist") or {}).get("value", "")
            license_name = (meta.get("LicenseShortName") or {}).get("value", "")
            photos.append(
                {
                    "title": (page.get("title") or "").removeprefix("File:"),
                    "url": url,
                    "width": info.get("thumbwidth") or info.get("width"),
                    "height": info.get("thumbheight") or info.get("height"),
                    "attribution": artist,
                    "license": license_name,
                    "source": "wikimedia-commons",
                }
            )
        return photos[:limit]
