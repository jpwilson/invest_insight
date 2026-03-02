from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# --- Demographics ---

class DemographicsResponse(BaseModel):
    zip_code: str
    population: Optional[int] = None
    median_income: Optional[float] = None
    median_age: Optional[float] = None
    total_housing_units: Optional[int] = None
    source: str = "us_census_acs5"


# --- Businesses ---

class BusinessType(BaseModel):
    key: str
    description: str
    naics_code: str
    osm_tag: str


class BusinessSearchResult(BaseModel):
    business_type: str
    location: str
    radius_km: float
    count: int
    source: str
    businesses: list[dict] = []


# --- Analysis ---

class AnalysisRequest(BaseModel):
    business_type: str = Field(..., description="Business type key (e.g. 'coffee_shop', 'laundromat')")
    zip_code: Optional[str] = Field(None, description="US zip code to analyze")
    location: Optional[str] = Field(None, description="Free-text location (city, town, zip, address)")
    latitude: Optional[float] = Field(None, description="Latitude for center of search")
    longitude: Optional[float] = Field(None, description="Longitude for center of search")
    radius_km: float = Field(5.0, description="Search radius in kilometers")
    selected_zip_codes: Optional[list[str]] = Field(None, description="Specific zip codes to include in analysis")
    notes: str = ""


class AnalysisResponse(BaseModel):
    id: str
    business_type: str
    location_name: str
    zip_code: Optional[str]
    zip_codes: Optional[str]
    zip_count: Optional[int]
    latitude: float
    longitude: float
    radius_km: float
    population: Optional[int]
    median_income: Optional[float]
    median_age: Optional[float]
    total_housing_units: Optional[int]
    census_business_count: Optional[int]
    osm_business_count: Optional[int]
    google_business_count: Optional[int]
    saturation_score: Optional[float]
    opportunity_rating: Optional[str]
    data_sources: str
    notes: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AnalysisListResponse(BaseModel):
    analyses: list[AnalysisResponse]
    total: int


# --- Watchlist ---

class WatchlistCreate(BaseModel):
    name: str
    description: str = ""


class WatchlistUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


class WatchlistItemAdd(BaseModel):
    analysis_id: str


class WatchlistItemResponse(BaseModel):
    id: str
    analysis_id: str
    analysis: AnalysisResponse

    model_config = {"from_attributes": True}


class WatchlistResponse(BaseModel):
    id: str
    name: str
    description: str
    items: list[WatchlistItemResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class WatchlistListResponse(BaseModel):
    watchlists: list[WatchlistResponse]
    total: int


# --- Health ---

class HealthResponse(BaseModel):
    status: str
    tier: int
    data_sources: dict[str, bool]
