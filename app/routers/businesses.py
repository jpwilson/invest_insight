import json
import os

from fastapi import APIRouter, HTTPException, Query

from app.schemas import BusinessType, BusinessSearchResult
from app.services import overpass, census

router = APIRouter()

_TYPES_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "naics_codes.json")


def _load_types() -> dict:
    with open(_TYPES_PATH) as f:
        return json.load(f)


@router.get("/types", response_model=list[BusinessType])
async def list_business_types():
    """List all supported business types with their NAICS codes and OSM tags."""
    types = _load_types()
    return [
        BusinessType(
            key=k,
            description=v["description"],
            naics_code=v["naics"],
            osm_tag=v["osm_tag"],
        )
        for k, v in types.items()
    ]


@router.get("/search", response_model=BusinessSearchResult)
async def search_businesses(
    business_type: str = Query(..., description="Business type key (e.g. 'coffee_shop')"),
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    radius_km: float = Query(5.0, description="Search radius in km"),
    include_details: bool = Query(False, description="Include individual business details"),
):
    """Search for businesses of a given type near a location using OpenStreetMap."""
    types = _load_types()
    if business_type not in types:
        raise HTTPException(status_code=400, detail=f"Unknown business type: {business_type}")

    osm_tag = types[business_type]["osm_tag"]

    if include_details:
        businesses = await overpass.search_businesses(osm_tag, lat, lng, radius_km)
        count = len(businesses)
    else:
        count = await overpass.count_businesses(osm_tag, lat, lng, radius_km) or 0
        businesses = []

    return BusinessSearchResult(
        business_type=business_type,
        location=f"{lat},{lng}",
        radius_km=radius_km,
        count=count,
        source="openstreetmap",
        businesses=businesses,
    )


@router.get("/count/{zip_code}", response_model=dict)
async def count_businesses_in_zip(
    zip_code: str,
    business_type: str = Query(..., description="Business type key"),
):
    """Get Census Bureau business count for a type in a zip code (County Business Patterns)."""
    types = _load_types()
    if business_type not in types:
        raise HTTPException(status_code=400, detail=f"Unknown business type: {business_type}")

    naics = types[business_type]["naics"]
    count = await census.get_business_count(zip_code, naics)

    return {
        "zip_code": zip_code,
        "business_type": business_type,
        "naics_code": naics,
        "establishment_count": count,
        "source": "census_cbp",
    }
