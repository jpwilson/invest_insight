from fastapi import APIRouter, Query

from app.services import geography
from app.services.census import load_local_demographics

router = APIRouter()


@router.get("/zips-in-radius")
async def get_zips_in_radius(
    lat: float = Query(..., description="Center latitude"),
    lng: float = Query(..., description="Center longitude"),
    radius_km: float = Query(5.0, description="Search radius in km"),
):
    """Find all zip codes within a radius and return aggregated demographics.

    Uses local Census data — no external API calls, instant response.
    """
    demographics = load_local_demographics()
    zips = geography.find_zips_in_radius(lat, lng, radius_km, demographics)
    aggregated = geography.aggregate_demographics(zips)

    return {
        "center": {"lat": lat, "lng": lng},
        "radius_km": radius_km,
        "zip_codes": zips,
        "aggregated": aggregated,
    }


@router.get("/boundaries")
async def get_boundaries(
    zips: str = Query(..., description="Comma-separated zip codes"),
):
    """Fetch ZCTA boundary polygons from Census TIGERweb.

    Returns GeoJSON FeatureCollection. Results are cached server-side.
    """
    zip_list = [z.strip() for z in zips.split(",") if z.strip()]
    if len(zip_list) > 100:
        zip_list = zip_list[:100]

    geojson = await geography.fetch_zcta_boundaries(zip_list)
    if geojson is None:
        return {"type": "FeatureCollection", "features": []}
    return geojson
