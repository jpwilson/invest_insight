import json
import os

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Analysis
from app.schemas import AnalysisRequest, AnalysisResponse, AnalysisListResponse
from app.services import census, geocode, overpass, saturation

router = APIRouter()

_TYPES_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "naics_codes.json")

# Approximate zip code centroids — in production you'd use a geocoding service
# For MVP, the user provides lat/lng or we use Census geocoder


def _load_types() -> dict:
    with open(_TYPES_PATH) as f:
        return json.load(f)


@router.post("", response_model=AnalysisResponse, status_code=201)
async def create_analysis(req: AnalysisRequest, db: AsyncSession = Depends(get_db)):
    """Run a market saturation analysis for a business type in a location.

    Provide location (free text like 'Austin TX'), zip_code, or lat/lng.
    """
    types = _load_types()
    if req.business_type not in types:
        raise HTTPException(status_code=400, detail=f"Unknown business type: {req.business_type}")

    type_info = types[req.business_type]
    data_sources = []

    # --- Resolve coordinates ---
    lat = req.latitude
    lng = req.longitude
    resolved_name = None

    # Free-text location geocoding (city, town, zip, address)
    if (lat is None or lng is None) and req.location:
        coords = await geocode.location_to_coords(req.location)
        if coords:
            lat = coords["lat"]
            lng = coords["lng"]
            resolved_name = coords.get("display_name")
        else:
            raise HTTPException(status_code=400, detail=f"Could not find location: {req.location}")

    # Zip code fallback
    if (lat is None or lng is None) and req.zip_code:
        coords = await geocode.zip_to_coords(req.zip_code)
        if coords:
            lat = coords["lat"]
            lng = coords["lng"]

    if lat is None or lng is None:
        raise HTTPException(status_code=400, detail="Could not determine location. Provide a city, zip code, or coordinates.")

    # --- Gather demographics ---
    # If user typed a city name, try to find the zip code via reverse geocoding
    zip_code = req.zip_code
    if not zip_code and lat is not None and lng is not None:
        zip_code = await geocode.reverse_zip(lat, lng)

    demographics = {}
    if zip_code:
        demographics = await census.get_demographics(zip_code)
        if demographics:
            data_sources.append("us_census_acs5")

    # --- Gather business counts ---
    census_count = None
    if zip_code:
        census_count = await census.get_business_count(zip_code, type_info["naics"])
        if census_count is not None:
            data_sources.append("census_cbp")

    osm_count = None
    osm_count = await overpass.count_businesses(
        type_info["osm_tag"], lat, lng, req.radius_km
    )
    if osm_count is not None:
        data_sources.append("openstreetmap")

    # --- Compute saturation ---
    best_count = osm_count or census_count or 0
    population = demographics.get("population")
    median_income = demographics.get("median_income")

    # Free population estimate fallback when local cache has no data
    if population is None:
        population = await geocode.estimate_population(zip_code or req.location or "")
        if population:
            data_sources.append("osm_estimate")

    sat = saturation.compute_saturation(
        req.business_type, best_count, population, median_income
    )

    # Resolve nice location name
    location_name = demographics.get("name")
    if not location_name and zip_code:
        location_name = await geocode.get_place_name(zip_code)
    if not location_name and req.location:
        # Use the user's original input — it's usually cleaner than Nominatim's verbose name
        location_name = req.location
    if not location_name:
        location_name = zip_code or f"{lat},{lng}"

    # --- Persist ---
    analysis = Analysis(
        business_type=req.business_type,
        location_name=location_name,
        zip_code=zip_code,
        latitude=lat or 0.0,
        longitude=lng or 0.0,
        radius_km=req.radius_km,
        population=population,
        median_income=median_income,
        median_age=demographics.get("median_age"),
        total_housing_units=demographics.get("total_housing_units"),
        census_business_count=census_count,
        osm_business_count=osm_count,
        saturation_score=sat["saturation_score"],
        opportunity_rating=sat["opportunity_rating"],
        data_sources=",".join(data_sources),
        notes=req.notes,
    )
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)

    return analysis


@router.get("", response_model=AnalysisListResponse)
async def list_analyses(
    business_type: str = Query(None),
    limit: int = Query(50, le=200),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List saved analyses, optionally filtered by business type."""
    stmt = select(Analysis).order_by(Analysis.created_at.desc())
    if business_type:
        stmt = stmt.where(Analysis.business_type == business_type)
    stmt = stmt.offset(offset).limit(limit)

    result = await db.execute(stmt)
    analyses = result.scalars().all()

    count_stmt = select(Analysis)
    if business_type:
        count_stmt = count_stmt.where(Analysis.business_type == business_type)
    count_result = await db.execute(count_stmt)
    total = len(count_result.scalars().all())

    return AnalysisListResponse(analyses=analyses, total=total)


@router.get("/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis(analysis_id: str, db: AsyncSession = Depends(get_db)):
    """Get a specific saved analysis by ID."""
    result = await db.execute(select(Analysis).where(Analysis.id == analysis_id))
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return analysis


@router.delete("/{analysis_id}", status_code=204)
async def delete_analysis(analysis_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a saved analysis."""
    result = await db.execute(select(Analysis).where(Analysis.id == analysis_id))
    analysis = result.scalar_one_or_none()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    await db.delete(analysis)
    await db.commit()
