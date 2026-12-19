"""Open-Meteo weather forecast and geocoding integration (P1)."""

from __future__ import annotations

import os
from typing import Any

import httpx

WMO_WEATHER_LABELS: dict[int, tuple[str, str]] = {
    0: ("Clear sky", "☀️"),
    1: ("Mainly clear", "🌤️"),
    2: ("Partly cloudy", "⛅"),
    3: ("Overcast", "☁️"),
    45: ("Foggy", "🌫️"),
    48: ("Rime fog", "🌫️"),
    51: ("Light drizzle", "🌦️"),
    53: ("Drizzle", "🌦️"),
    55: ("Heavy drizzle", "🌧️"),
    61: ("Light rain", "🌦️"),
    63: ("Rain", "🌧️"),
    65: ("Heavy rain", "🌧️"),
    71: ("Light snow", "🌨️"),
    73: ("Snow", "❄️"),
    75: ("Heavy snow", "❄️"),
    80: ("Rain showers", "🌦️"),
    81: ("Moderate showers", "🌧️"),
    82: ("Heavy showers", "⛈️"),
    95: ("Thunderstorm", "⛈️"),
}


class OpenMeteoClient:
    """HTTP client for Open-Meteo geocoding and weather forecasts."""

    def __init__(
        self,
        base_url: str | None = None,
        geocoding_url: str = "https://geocoding-api.open-meteo.com",
        timeout: float = 10.0,
        client: httpx.Client | None = None,
    ) -> None:
        raw_base = base_url or os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com")
        self.base_url = raw_base.rstrip("/")
        if self.base_url.endswith("/v1/forecast"):
            self.forecast_url = self.base_url
        elif self.base_url.endswith("/v1"):
            self.forecast_url = f"{self.base_url}/forecast"
        else:
            self.forecast_url = f"{self.base_url}/v1/forecast"
        self.geocoding_url = geocoding_url.rstrip("/")
        self.timeout = timeout
        self._client = client

    def _get(self, url: str, params: dict[str, Any]) -> dict[str, Any]:
        if self._client is not None:
            resp = self._client.get(url, params=params, timeout=self.timeout)
            resp.raise_for_status()
            return resp.json()
        with httpx.Client(timeout=self.timeout) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            return resp.json()

    def geocode(self, name: str, count: int = 3) -> list[dict[str, Any]]:
        data = self._get(
            f"{self.geocoding_url}/v1/search",
            {"name": name, "count": count, "language": "en", "format": "json"},
        )
        results = data.get("results") or []
        return [
            {
                "name": r.get("name"),
                "country": r.get("country"),
                "admin1": r.get("admin1"),
                "lat": r.get("latitude"),
                "lon": r.get("longitude"),
                "timezone": r.get("timezone"),
            }
            for r in results
        ]

    def get_forecast(
        self,
        lat: float,
        lon: float,
        days: int = 5,
    ) -> dict[str, Any]:
        forecast_days = max(1, min(14, days))
        data = self._get(
            self.forecast_url,
            {
                "latitude": lat,
                "longitude": lon,
                "current": "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
                "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
                "forecast_days": forecast_days,
                "timezone": "auto",
            },
        )
        current_raw = data.get("current") or {}
        cur_code = int(current_raw.get("weather_code", 0) or 0)
        cur_label, cur_emoji = WMO_WEATHER_LABELS.get(cur_code, ("Variable", "🌤️"))

        daily_raw = data.get("daily") or {}
        times = daily_raw.get("time") or []
        codes = daily_raw.get("weather_code") or []
        max_temps = daily_raw.get("temperature_2m_max") or []
        min_temps = daily_raw.get("temperature_2m_min") or []
        precip = daily_raw.get("precipitation_probability_max") or []

        daily_items: list[dict[str, Any]] = []
        for idx, day_str in enumerate(times):
            code = int(codes[idx]) if idx < len(codes) and codes[idx] is not None else 0
            label, emoji = WMO_WEATHER_LABELS.get(code, ("Variable", "🌤️"))
            daily_items.append(
                {
                    "date": day_str,
                    "weather_code": code,
                    "condition": label,
                    "emoji": emoji,
                    "temp_max_c": max_temps[idx] if idx < len(max_temps) else None,
                    "temp_min_c": min_temps[idx] if idx < len(min_temps) else None,
                    "precipitation_probability": precip[idx] if idx < len(precip) else None,
                }
            )

        return {
            "lat": lat,
            "lon": lon,
            "timezone": data.get("timezone", "UTC"),
            "current": {
                "temperature_c": current_raw.get("temperature_2m"),
                "humidity": current_raw.get("relative_humidity_2m"),
                "wind_speed_kmh": current_raw.get("wind_speed_10m"),
                "weather_code": cur_code,
                "condition": cur_label,
                "emoji": cur_emoji,
            },
            "daily": daily_items,
            "source": "open-meteo",
        }
