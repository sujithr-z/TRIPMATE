"""Amadeus Self-Service API integration for flight and hotel search (P1)."""

from __future__ import annotations

import os
from typing import Any

import httpx


class AmadeusClient:
    """Client for Amadeus Self-Service APIs (OAuth2 client credentials)."""

    def __init__(
        self,
        client_id: str | None = None,
        client_secret: str | None = None,
        base_url: str | None = None,
        timeout: float = 12.0,
        client: httpx.Client | None = None,
    ) -> None:
        self.client_id = client_id if client_id is not None else os.getenv("AMADEUS_CLIENT_ID", "")
        self.client_secret = client_secret if client_secret is not None else os.getenv("AMADEUS_CLIENT_SECRET", "")
        raw_base = base_url or os.getenv("AMADEUS_BASE_URL", "https://test.api.amadeus.com")
        self.base_url = raw_base.rstrip("/")
        self.timeout = timeout
        self._client = client
        self._access_token: str | None = None

    @property
    def is_configured(self) -> bool:
        return bool(self.client_id and self.client_secret)

    def _authenticate(self) -> str:
        if self._access_token:
            return self._access_token
        if not self.is_configured:
            raise RuntimeError("AMADEUS_CLIENT_ID / AMADEUS_CLIENT_SECRET are not configured")

        payload = {
            "grant_type": "client_credentials",
            "client_id": self.client_id,
            "client_secret": self.client_secret,
        }
        url = f"{self.base_url}/v1/security/oauth2/token"
        if self._client is not None:
            resp = self._client.post(url, data=payload, timeout=self.timeout)
            resp.raise_for_status()
            token = resp.json()["access_token"]
        else:
            with httpx.Client(timeout=self.timeout) as client:
                resp = client.post(url, data=payload)
                resp.raise_for_status()
                token = resp.json()["access_token"]
        self._access_token = token
        return token

    def _get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        token = self._authenticate()
        headers = {"Authorization": f"Bearer {token}"}
        url = f"{self.base_url}{path}"
        if self._client is not None:
            resp = self._client.get(url, params=params, headers=headers, timeout=self.timeout)
            resp.raise_for_status()
            return resp.json()
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.get(url, params=params, headers=headers)
            resp.raise_for_status()
            return resp.json()

    def search_flights(
        self,
        origin: str,
        destination: str,
        departure_date: str,
        adults: int = 1,
        max_results: int = 5,
    ) -> list[dict[str, Any]]:
        data = self._get(
            "/v2/shopping/flight-offers",
            {
                "originLocationCode": origin.upper(),
                "destinationLocationCode": destination.upper(),
                "departureDate": departure_date,
                "adults": max(1, adults),
                "max": max(1, min(20, max_results)),
            },
        )
        offers: list[dict[str, Any]] = []
        for item in data.get("data") or []:
            price = item.get("price") or {}
            itineraries = item.get("itineraries") or []
            duration = itineraries[0].get("duration") if itineraries else None
            segments = itineraries[0].get("segments") if itineraries else []
            offers.append(
                {
                    "id": item.get("id"),
                    "origin": origin.upper(),
                    "destination": destination.upper(),
                    "departure_date": departure_date,
                    "duration": duration,
                    "stops": max(0, len(segments) - 1),
                    "price_total": price.get("total"),
                    "currency": price.get("currency"),
                    "source": "amadeus",
                }
            )
        return offers

    def search_hotels(
        self,
        city_code: str,
        max_results: int = 5,
    ) -> list[dict[str, Any]]:
        data = self._get(
            "/v1/reference-data/locations/hotels/by-city",
            {"cityCode": city_code.upper()},
        )
        hotels: list[dict[str, Any]] = []
        for item in (data.get("data") or [])[:max_results]:
            geo = item.get("geoCode") or {}
            hotels.append(
                {
                    "id": item.get("hotelId"),
                    "name": item.get("name"),
                    "city_code": item.get("iataCode") or city_code.upper(),
                    "lat": geo.get("latitude"),
                    "lon": geo.get("longitude"),
                    "source": "amadeus",
                }
            )
        return hotels
