"""Tests for external API integrations, tools, extraction, trips, bookings, and destination routes."""

from __future__ import annotations

import json
import httpx
import pytest
from fastapi.testclient import TestClient

from app.agents.orchestrator import TripMateOrchestrator, extract_trip_fields
from app.agents.tools import (
    calculate_route,
    get_3d_destination,
    get_weather,
    initiate_booking,
    search_destinations,
)
from app.database.repository import BookingRepository, TripRepository
from app.integrations.amadeus import AmadeusClient
from app.integrations.location import AmazonLocationClient
from app.integrations.open_meteo import OpenMeteoClient
from app.integrations.overpass import OverpassClient
from app.integrations.wikimedia import WikimediaClient
from app.main import app
from app.schemas import TripRequest


def _mock_client(handler):
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_open_meteo_geocode_and_forecast():
    def handler(request: httpx.Request) -> httpx.Response:
        if "geocoding-api.open-meteo.com" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "name": "Kochi",
                            "country": "India",
                            "admin1": "Kerala",
                            "latitude": 9.9312,
                            "longitude": 76.2673,
                            "timezone": "Asia/Kolkata",
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "timezone": "Asia/Kolkata",
                "current": {
                    "temperature_2m": 29.4,
                    "relative_humidity_2m": 74,
                    "weather_code": 2,
                    "wind_speed_10m": 12.0,
                },
                "daily": {
                    "time": ["2027-01-10", "2027-01-11"],
                    "weather_code": [0, 61],
                    "temperature_2m_max": [31.0, 29.0],
                    "temperature_2m_min": [23.0, 22.5],
                    "precipitation_probability_max": [10, 60],
                },
            },
        )

    om = OpenMeteoClient(client=_mock_client(handler))
    geo = om.geocode("Kochi")
    assert geo[0]["lat"] == 9.9312
    fc = om.get_forecast(9.9312, 76.2673, days=2)
    assert fc["current"]["condition"] == "Partly cloudy"
    assert len(fc["daily"]) == 2
    assert fc["daily"][1]["condition"] == "Light rain"


def test_amazon_location_places_and_route():
    def handler(request: httpx.Request) -> httpx.Response:
        assert "key=test-loc-key" in str(request.url)
        if "search-text" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "ResultItems": [
                        {
                            "PlaceId": "plc-1",
                            "Title": "Fort Kochi",
                            "Position": [76.2421, 9.9658],
                            "Address": {
                                "Label": "Fort Kochi, Kerala, India",
                                "Country": {"Name": "India"},
                                "Region": {"Name": "Kerala"},
                            },
                            "Categories": [{"Name": "Tourist Attraction"}],
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "Routes": [
                    {
                        "Summary": {"Distance": 14500, "Duration": 1800},
                        "Legs": [{"Type": "Vehicle"}],
                    }
                ]
            },
        )

    loc = AmazonLocationClient(api_key="test-loc-key", region="ap-south-2", client=_mock_client(handler))
    places = loc.search_places("Fort Kochi")
    assert places[0]["name"] == "Fort Kochi"
    assert places[0]["lat"] == 9.9658
    route = loc.calculate_route((9.9312, 76.2673), (9.9658, 76.2421))
    assert route["distance_km"] == 14.5
    assert route["duration_minutes"] == 30.0


def test_overpass_pois():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "elements": [
                    {
                        "id": 101,
                        "lat": 9.965,
                        "lon": 76.242,
                        "tags": {"name": "Chinese Fishing Nets", "tourism": "attraction"},
                    },
                    {"id": 102, "lat": 9.966, "lon": 76.243, "tags": {}},  # unnamed filtered out
                ]
            },
        )

    client = OverpassClient(client=_mock_client(handler))
    pois = client.search_pois(9.965, 76.242)
    assert len(pois) == 1
    assert pois[0]["name"] == "Chinese Fishing Nets"


def test_wikimedia_summary_and_photos():
    def handler(request: httpx.Request) -> httpx.Response:
        if "summary" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "title": "Kerala",
                    "extract": "Kerala is a state in India.",
                    "thumbnail": {"source": "https://example.com/kerala-thumb.jpg"},
                    "coordinates": {"lat": 10.85, "lon": 76.27},
                },
            )
        return httpx.Response(
            200,
            json={
                "query": {
                    "pages": {
                        "1": {
                            "title": "File:Kerala_backwaters.jpg",
                            "imageinfo": [
                                {
                                    "thumburl": "https://example.com/bw.jpg",
                                    "thumbwidth": 800,
                                    "thumbheight": 533,
                                    "extmetadata": {
                                        "Artist": {"value": "Photographer"},
                                        "LicenseShortName": {"value": "CC BY-SA 4.0"},
                                    },
                                }
                            ],
                        }
                    }
                }
            },
        )

    wiki = WikimediaClient(client=_mock_client(handler))
    summary = wiki.get_summary("Kerala")
    assert summary["title"] == "Kerala"
    photos = wiki.search_photos("Kerala")
    assert len(photos) == 1
    assert photos[0]["license"] == "CC BY-SA 4.0"


def test_amadeus_unconfigured_and_mocked():
    unconfigured = AmadeusClient(client_id="", client_secret="")
    assert unconfigured.is_configured is False

    def handler(request: httpx.Request) -> httpx.Response:
        if "oauth2/token" in str(request.url):
            return httpx.Response(200, json={"access_token": "tok-123"})
        if "flight-offers" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "data": [
                        {
                            "id": "1",
                            "price": {"total": "5400.00", "currency": "INR"},
                            "itineraries": [{"duration": "PT3H10M", "segments": [{}]}],
                        }
                    ]
                },
            )
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "hotelId": "H1",
                        "name": "Malabar House",
                        "iataCode": "COK",
                        "geoCode": {"latitude": 9.96, "longitude": 76.24},
                    }
                ]
            },
        )

    amadeus = AmadeusClient(client_id="cid", client_secret="sec", client=_mock_client(handler))
    flights = amadeus.search_flights("DEL", "COK", "2027-01-10")
    assert flights[0]["price_total"] == "5400.00"
    hotels = amadeus.search_hotels("COK")
    assert hotels[0]["name"] == "Malabar House"


def test_extract_trip_fields_from_message():
    base = TripRequest()
    extracted = extract_trip_fields(
        "4 days in Kerala in January, budget 30000 rupees, with friends", base
    )
    assert extracted.destination == "Kerala"
    assert extracted.duration_days == 4
    assert extracted.budget == 30000.0
    assert extracted.travel_style == "friends"

    partial = extract_trip_fields("Plan a trip to Goa", base)
    assert partial.destination == "Goa"
    assert partial.duration_days is None
    assert partial.budget is None
    assert partial.travel_style is None


def test_extract_trip_fields_preserves_existing():
    existing = TripRequest(destination="Munnar", budget=15000)
    updated = extract_trip_fields("Plan a trip to Goa, budget 50k, couple", existing)
    assert updated.destination == "Munnar"
    assert updated.budget == 15000
    assert updated.travel_style == "couple"


def test_trips_and_bookings_api_guardrails():
    TripRepository._memory.clear()
    BookingRepository._memory.clear()
    client = TestClient(app)

    # Create trip
    trip_resp = client.post(
        "/api/trips",
        json={
            "title": "Kerala Getaway",
            "trip_request": {
                "destination": "Kerala",
                "duration_days": 4,
                "budget": 30000,
                "currency": "INR",
                "travel_style": "friends",
            },
        },
    )
    assert trip_resp.status_code == 201
    trip_id = trip_resp.json()["trip_id"]

    # Retrieve & list
    assert client.get(f"/api/trips/{trip_id}").status_code == 200
    assert len(client.get("/api/trips").json()["trips"]) == 1

    # Booking WITHOUT confirmation must be rejected with 403
    unconfirmed = client.post(
        "/api/bookings",
        json={
            "trip_id": trip_id,
            "provider": "amadeus",
            "item_type": "hotel",
            "item_name": "Fort Kochi Stay",
            "amount": 4500,
            "user_confirmed": False,
        },
    )
    assert unconfirmed.status_code == 403

    # Booking WITH explicit user confirmation succeeds
    confirmed = client.post(
        "/api/bookings",
        json={
            "trip_id": trip_id,
            "provider": "amadeus",
            "item_type": "hotel",
            "item_name": "Fort Kochi Stay",
            "amount": 4500,
            "user_confirmed": True,
        },
    )
    assert confirmed.status_code == 201
    booking_id = confirmed.json()["booking_id"]
    assert client.get(f"/api/bookings/{booking_id}").status_code == 200

    # Delete trip
    assert client.delete(f"/api/trips/{trip_id}").status_code == 200
    assert client.get(f"/api/trips/{trip_id}").status_code == 404


def test_destinations_3d_endpoint_preset():
    manifest = get_3d_destination.get_3d_destination(
        "kerala",
        overpass_client=OverpassClient(
            client=_mock_client(lambda req: httpx.Response(200, json={"elements": []}))
        ),
        wikimedia_client=WikimediaClient(
            client=_mock_client(
                lambda req: httpx.Response(
                    200,
                    json={
                        "title": "Kerala",
                        "extract": "Backwaters and hills",
                        "thumbnail": {"source": "https://example.com/k.jpg"},
                    },
                )
            )
        ),
    )
    assert manifest["stage"] == "geospatial_mvp"
    assert manifest["verified"] is True
    assert len(manifest["viewpoints"]) >= 3
    assert manifest["preview_url"] == "https://example.com/k.jpg"


def test_flights_and_hotels_return_unconfigured_without_keys(monkeypatch):
    monkeypatch.delenv("AMADEUS_CLIENT_ID", raising=False)
    monkeypatch.delenv("AMADEUS_CLIENT_SECRET", raising=False)
    client = TestClient(app)
    r_flights = client.get(
        "/api/flights/search?origin=DEL&destination=COK&departure_date=2027-01-10"
    )
    assert r_flights.status_code == 200
    assert r_flights.json()["configured"] is False

    r_hotels = client.get("/api/hotels/search?city_code=COK")
    assert r_hotels.status_code == 200
    assert r_hotels.json()["configured"] is False


def test_open_meteo_url_normalization_no_double_path():
    seen_urls: list[str] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen_urls.append(str(req.url))
        return httpx.Response(
            200,
            json={
                "timezone": "Asia/Kolkata",
                "current": {"temperature_2m": 30, "weather_code": 0},
                "daily": {"time": ["2026-12-20"], "weather_code": [0], "temperature_2m_max": [31], "temperature_2m_min": [24], "precipitation_probability_max": [5]},
            },
        )

    client = OpenMeteoClient(
        base_url="https://api.open-meteo.com/v1/forecast",
        client=_mock_client(handler),
    )
    client.get_forecast(9.93, 76.26, days=1)
    assert seen_urls[0].startswith("https://api.open-meteo.com/v1/forecast?")
    assert "/v1/forecast/v1/forecast" not in seen_urls[0]


def test_wikimedia_enterprise_base_falls_back_to_rest_v1_without_auth():
    seen: list[tuple[str, str | None]] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append((str(req.url), req.headers.get("authorization")))
        return httpx.Response(200, json={"title": "Kerala", "extract": "Coastal state in India."})

    wiki = WikimediaClient(
        api_base_url="https://api.enterprise.wikimedia.com/v2/projects/enwiki",
        access_token="secret-enterprise-token",
        client=_mock_client(handler),
    )
    summary = wiki.get_summary("Kerala")
    assert summary["title"] == "Kerala"
    assert seen[0][0] == "https://en.wikipedia.org/api/rest_v1/page/summary/Kerala"
    assert seen[0][1] is None


def test_overpass_appends_interpreter_and_filters_named_nodes():
    seen: list[tuple[str, str | None, str]] = []

    def handler(req: httpx.Request) -> httpx.Response:
        seen.append((str(req.url), req.headers.get("authorization"), req.content.decode()))
        return httpx.Response(200, json={"elements": [{"id": 1, "lat": 9.96, "lon": 76.24, "tags": {"name": "Fort Kochi", "tourism": "attraction"}}]})

    ov = OverpassClient(
        base_url="https://api.overpass.ch/v1/testkey123/",
        api_key="testkey123",
        client=_mock_client(handler),
    )
    pois = ov.search_pois(9.96, 76.24, limit=5)
    assert len(pois) == 1
    assert seen[0][0] == "https://api.overpass.ch/v1/testkey123/interpreter"
    assert seen[0][1] is None  # key is already in URL path
    assert '%5B%22name%22%5D' in seen[0][2] or '["name"]' in seen[0][2]


def test_extract_trip_fields_strips_prepositions():
    base = TripRequest()
    assert extract_trip_fields("Trip to Goa with 20000 budget", base).destination == "Goa"
    assert extract_trip_fields("Holiday in Jaipur from May 10 to May 14", base).destination == "Jaipur"
    assert extract_trip_fields("Visit Kochi on a tight budget", base).destination == "Kochi"
