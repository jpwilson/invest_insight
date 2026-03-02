from fastapi import APIRouter

from app.schemas import DemographicsResponse
from app.services import census

router = APIRouter()


@router.get("/{zip_code}", response_model=DemographicsResponse)
async def get_demographics(zip_code: str):
    """Get census demographics (population, income, age, housing) for a US zip code."""
    data = await census.get_demographics(zip_code)
    return DemographicsResponse(
        zip_code=zip_code,
        population=data.get("population"),
        median_income=data.get("median_income"),
        median_age=data.get("median_age"),
        total_housing_units=data.get("total_housing_units"),
    )
