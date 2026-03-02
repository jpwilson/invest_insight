"""OpenStreetMap Overpass API client.

Always free, no API key required. Queries real-time POI data from OSM.
"""

import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

OVERPASS_URL = "https://overpass-api.de/api/interpreter"


def _build_query(osm_tag: str, lat: float, lng: float, radius_m: int) -> str:
    """Build an Overpass QL query for a given tag around a point.

    osm_tag format: "amenity=cafe" or "shop=laundry"
    """
    key, value = osm_tag.split("=", 1)
    return f"""
[out:json][timeout:25];
(
  node["{key}"="{value}"](around:{radius_m},{lat},{lng});
  way["{key}"="{value}"](around:{radius_m},{lat},{lng});
);
out center;
"""


def _build_count_query(osm_tag: str, lat: float, lng: float, radius_m: int) -> str:
    """Build an Overpass QL query that returns only the count."""
    key, value = osm_tag.split("=", 1)
    return f"""
[out:json][timeout:25];
(
  node["{key}"="{value}"](around:{radius_m},{lat},{lng});
  way["{key}"="{value}"](around:{radius_m},{lat},{lng});
);
out count;
"""


async def count_businesses(
    osm_tag: str, lat: float, lng: float, radius_km: float
) -> Optional[int]:
    """Count businesses of a given type within a radius of a point."""
    radius_m = int(radius_km * 1000)
    query = _build_count_query(osm_tag, lat, lng, radius_m)

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(OVERPASS_URL, data={"data": query})

    if resp.status_code != 200:
        logger.error("Overpass API error %s: %s", resp.status_code, resp.text)
        return None

    data = resp.json()
    elements = data.get("elements", [])
    if elements and "tags" in elements[0]:
        total = int(elements[0]["tags"].get("total", 0))
        return total

    return 0


async def search_businesses(
    osm_tag: str, lat: float, lng: float, radius_km: float
) -> list[dict]:
    """Search for businesses of a given type and return details."""
    radius_m = int(radius_km * 1000)
    query = _build_query(osm_tag, lat, lng, radius_m)

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(OVERPASS_URL, data={"data": query})

    if resp.status_code != 200:
        logger.error("Overpass API error %s: %s", resp.status_code, resp.text)
        return []

    data = resp.json()
    results = []
    for el in data.get("elements", []):
        tags = el.get("tags", {})
        lat_val = el.get("lat") or (el.get("center") or {}).get("lat")
        lng_val = el.get("lon") or (el.get("center") or {}).get("lon")
        if lat_val is None or lng_val is None:
            continue
        results.append(
            {
                "name": tags.get("name", "Unknown"),
                "lat": lat_val,
                "lng": lng_val,
                "address": tags.get("addr:street", ""),
                "osm_id": el.get("id"),
            }
        )

    return results
