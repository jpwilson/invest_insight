"""Free geocoding and population estimates via OpenStreetMap Nominatim + Zippopotam.

No API key required.
"""

import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
ZIPPOPOTAM_URL = "https://api.zippopotam.us/us"
USER_AGENT = "InvestInsight/0.1 (open-source market analyzer)"

# Rough population estimates for well-known US zip code prefixes (first 3 digits)
# When Census API is unavailable, we estimate based on area type from Nominatim
_AREA_POPULATION_ESTIMATES = {
    "city": 30000,
    "suburb": 20000,
    "town": 12000,
    "village": 5000,
    "hamlet": 2000,
}
_DEFAULT_ZIP_POPULATION = 15000  # US average zip code population


async def zip_to_coords(zip_code: str) -> Optional[dict]:
    """Convert a US zip code to lat/lng using Nominatim.

    Returns {"lat": float, "lng": float} or None on failure.
    """
    return await location_to_coords(f"{zip_code}, United States")


async def location_to_coords(query: str) -> Optional[dict]:
    """Convert any location string (city, zip, address) to lat/lng.

    Returns {"lat": float, "lng": float, "display_name": str} or None.
    """
    params = {
        "q": query if "united states" in query.lower() or query.strip().isdigit()
             else f"{query}, United States",
        "format": "json",
        "limit": 1,
        "countrycodes": "us",
    }
    headers = {"User-Agent": USER_AGENT}

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(NOMINATIM_URL, params=params, headers=headers)

        if resp.status_code != 200:
            logger.error("Nominatim error %s: %s", resp.status_code, resp.text)
            return None

        results = resp.json()
        if not results:
            logger.warning("No geocoding result for '%s'", query)
            return None

        return {
            "lat": float(results[0]["lat"]),
            "lng": float(results[0]["lon"]),
            "display_name": results[0].get("display_name", query),
        }
    except Exception as e:
        logger.error("Geocoding failed for '%s': %s", query, e)
        return None


async def estimate_population(zip_code: str) -> Optional[int]:
    """Estimate zip code population using free heuristics.

    Uses Nominatim's area type to guess population. This is a rough estimate
    for Tier 0 (no Census key). Once the Census key arrives, the real data
    will be used instead.
    """
    params = {
        "postalcode": zip_code,
        "country": "United States",
        "format": "json",
        "limit": 1,
        "addressdetails": 1,
        "countrycodes": "us",
    }
    headers = {"User-Agent": USER_AGENT}

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(NOMINATIM_URL, params=params, headers=headers)

        if resp.status_code != 200:
            return _DEFAULT_ZIP_POPULATION

        results = resp.json()
        if not results:
            return _DEFAULT_ZIP_POPULATION

        # Use the OSM category/type to estimate density
        osm_type = results[0].get("type", "")
        for area_type, pop in _AREA_POPULATION_ESTIMATES.items():
            if area_type in osm_type.lower():
                return pop

        return _DEFAULT_ZIP_POPULATION
    except Exception:
        return _DEFAULT_ZIP_POPULATION


async def reverse_zip(lat: float, lng: float) -> Optional[str]:
    """Reverse geocode coordinates to a US zip code using Nominatim."""
    params = {
        "lat": str(lat),
        "lon": str(lng),
        "format": "json",
        "zoom": 18,
        "addressdetails": 1,
    }
    headers = {"User-Agent": USER_AGENT}
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params=params,
                headers=headers,
            )
        if resp.status_code == 200:
            data = resp.json()
            postcode = data.get("address", {}).get("postcode", "")
            if postcode and len(postcode) == 5 and postcode.isdigit():
                return postcode
    except Exception as e:
        logger.error("Reverse geocoding failed: %s", e)
    return None


async def get_place_name(zip_code: str) -> Optional[str]:
    """Get a human-readable place name for a zip code."""
    try:
        async with httpx.AsyncClient(timeout=5) as client:
            resp = await client.get(f"{ZIPPOPOTAM_URL}/{zip_code}")
        if resp.status_code == 200:
            data = resp.json()
            places = data.get("places", [])
            if places:
                name = places[0].get("place name", "")
                state = places[0].get("state abbreviation", "")
                return f"{name}, {state}" if name else None
    except Exception:
        pass
    return None
