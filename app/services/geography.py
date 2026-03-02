"""Geography service: find zip codes in radius, aggregate demographics, fetch boundaries.

All data sources are free — Census Gazetteer centroids (local) + TIGERweb boundaries (API).
"""

import logging
import math
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

TIGERWEB_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/"
    "TIGERweb/tigerWMS_Current/MapServer/2/query"
)

# In-memory boundary cache (keyed by comma-separated zip codes)
_boundary_cache: dict[str, dict] = {}


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Haversine distance in kilometers between two points."""
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlon / 2) ** 2
    )
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def find_zips_in_radius(
    center_lat: float,
    center_lng: float,
    radius_km: float,
    demographics: dict,
) -> list[dict]:
    """Find all zip codes whose centroids fall within radius_km of the center point.

    Uses a bounding-box pre-filter then Haversine for accuracy.
    Returns list of dicts sorted by distance.
    """
    # Bounding box pre-filter (rough)
    lat_delta = radius_km / 111.32
    lng_delta = radius_km / (111.32 * math.cos(math.radians(center_lat)))

    results = []
    for zip_code, data in demographics.items():
        lat = data.get("lat")
        lng = data.get("lng")
        if lat is None or lng is None:
            continue

        # Quick bounding box check
        if abs(lat - center_lat) > lat_delta or abs(lng - center_lng) > lng_delta:
            continue

        dist = _haversine_km(center_lat, center_lng, lat, lng)
        if dist <= radius_km:
            results.append({
                "zip": zip_code,
                "lat": lat,
                "lng": lng,
                "distance_km": round(dist, 2),
                "population": data.get("population"),
                "median_income": data.get("median_income"),
                "median_age": data.get("median_age"),
            })

    results.sort(key=lambda x: x["distance_km"])
    return results


def aggregate_demographics(zip_entries: list[dict]) -> dict:
    """Aggregate demographics across multiple zip codes.

    Population is summed. Income and age are population-weighted averages.
    """
    total_pop = 0
    weighted_income = 0.0
    weighted_age = 0.0
    pop_with_income = 0
    pop_with_age = 0

    for z in zip_entries:
        pop = z.get("population") or 0
        total_pop += pop

        income = z.get("median_income")
        if income and pop > 0:
            weighted_income += income * pop
            pop_with_income += pop

        age = z.get("median_age")
        if age and pop > 0:
            weighted_age += age * pop
            pop_with_age += pop

    return {
        "total_population": total_pop,
        "weighted_median_income": round(weighted_income / pop_with_income, 0) if pop_with_income > 0 else None,
        "weighted_median_age": round(weighted_age / pop_with_age, 1) if pop_with_age > 0 else None,
        "zip_count": len(zip_entries),
    }


async def fetch_zcta_boundaries(zip_codes: list[str]) -> Optional[dict]:
    """Fetch ZCTA boundary polygons from Census TIGERweb ArcGIS REST API.

    Returns a GeoJSON FeatureCollection with boundary polygons for each zip code.
    Results are cached in memory.
    """
    if not zip_codes:
        return {"type": "FeatureCollection", "features": []}

    cache_key = ",".join(sorted(zip_codes))
    if cache_key in _boundary_cache:
        return _boundary_cache[cache_key]

    # Build WHERE clause: GEOID IN ('78701','78702',...)
    in_list = ",".join(f"'{z}'" for z in zip_codes)
    params = {
        "where": f"GEOID IN ({in_list})",
        "outFields": "GEOID",
        "returnGeometry": "true",
        "f": "geojson",
        "outSR": "4326",
        "maxAllowableOffset": "0.0005",  # Simplify geometry for smaller response
    }

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(TIGERWEB_URL, params=params)

        if resp.status_code != 200:
            logger.error("TIGERweb API error %s: %s", resp.status_code, resp.text[:200])
            return None

        geojson = resp.json()

        # Rename GEOID to zip in properties for frontend convenience
        for feature in geojson.get("features", []):
            props = feature.get("properties", {})
            props["zip"] = props.pop("GEOID", "")

        _boundary_cache[cache_key] = geojson
        return geojson

    except Exception as e:
        logger.error("Failed to fetch ZCTA boundaries: %s", e)
        return None
