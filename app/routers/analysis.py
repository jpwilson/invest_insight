import json
import os

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Analysis
from app.schemas import AnalysisRequest, AnalysisResponse, AnalysisListResponse
from app.services import census, geocode, overpass, saturation
from app.services.geography import find_zips_in_radius, aggregate_demographics

router = APIRouter()

_TYPES_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "naics_codes.json")


def _load_types() -> dict:
    with open(_TYPES_PATH) as f:
        return json.load(f)


@router.post("", response_model=AnalysisResponse, status_code=201)
async def create_analysis(req: AnalysisRequest, db: AsyncSession = Depends(get_db)):
    """Run a market saturation analysis for a business type in a location.

    Aggregates demographics across all zip codes in the search radius
    for accurate population-based saturation scoring.
    """
    types = _load_types()
    if req.business_type not in types:
        raise HTTPException(status_code=400, detail=f"Unknown business type: {req.business_type}")

    type_info = types[req.business_type]
    data_sources = []

    # --- Resolve coordinates ---
    lat = req.latitude
    lng = req.longitude

    # Free-text location geocoding (city, town, zip, address)
    if (lat is None or lng is None) and req.location:
        coords = await geocode.location_to_coords(req.location)
        if coords:
            lat = coords["lat"]
            lng = coords["lng"]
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

    # --- Multi-zip demographic aggregation ---
    local_demographics = census.load_local_demographics()

    is_single_zip = bool(req.zip_code and not req.location)

    if req.selected_zip_codes:
        # User explicitly selected which zip codes to include
        zip_entries = []
        for zc in req.selected_zip_codes:
            if zc in local_demographics:
                d = local_demographics[zc]
                zip_entries.append({
                    "zip": zc,
                    "population": d.get("population"),
                    "median_income": d.get("median_income"),
                    "median_age": d.get("median_age"),
                })
        selected_zips = req.selected_zip_codes
    elif is_single_zip:
        # Single zip code mode — use just that zip
        d = local_demographics.get(req.zip_code, {})
        zip_entries = [{
            "zip": req.zip_code,
            "population": d.get("population"),
            "median_income": d.get("median_income"),
            "median_age": d.get("median_age"),
        }]
        selected_zips = [req.zip_code]
    else:
        # City/location search — find all zips in radius
        zip_entries = find_zips_in_radius(lat, lng, req.radius_km, local_demographics)
        selected_zips = [z["zip"] for z in zip_entries]

    aggregated = aggregate_demographics(zip_entries)
    if aggregated["total_population"] > 0:
        data_sources.append("us_census_acs5")

    population = aggregated["total_population"] or None
    median_income = aggregated["weighted_median_income"]
    median_age = aggregated["weighted_median_age"]
    zip_count = aggregated["zip_count"]
    zip_codes_str = ",".join(selected_zips)

    # Primary zip code (for backward compat / display)
    primary_zip = req.zip_code
    if not primary_zip and selected_zips:
        primary_zip = selected_zips[0]

    # --- Gather business counts ---
    census_count = None
    if primary_zip:
        census_count = await census.get_business_count(primary_zip, type_info["naics"])
        if census_count is not None:
            data_sources.append("census_cbp")

    osm_count = await overpass.count_businesses(
        type_info["osm_tag"], lat, lng, req.radius_km
    )
    if osm_count is not None:
        data_sources.append("openstreetmap")

    # --- Compute saturation ---
    best_count = osm_count or census_count or 0

    # Free population estimate fallback
    if population is None or population == 0:
        population = await geocode.estimate_population(primary_zip or req.location or "")
        if population:
            data_sources.append("osm_estimate")

    sat = saturation.compute_saturation(
        req.business_type, best_count, population, median_income
    )

    # Resolve nice location name
    location_name = None
    if req.location:
        location_name = req.location
    if not location_name and primary_zip:
        location_name = await geocode.get_place_name(primary_zip)
    if not location_name:
        location_name = primary_zip or f"{lat},{lng}"

    # --- Persist ---
    analysis = Analysis(
        business_type=req.business_type,
        location_name=location_name,
        zip_code=primary_zip,
        zip_codes=zip_codes_str,
        zip_count=zip_count,
        latitude=lat or 0.0,
        longitude=lng or 0.0,
        radius_km=req.radius_km,
        population=population,
        median_income=median_income,
        median_age=median_age,
        total_housing_units=None,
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
