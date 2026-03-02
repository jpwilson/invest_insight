"""US Census Bureau API client.

Tier 1 (free): demographics from ACS 5-Year + business counts from County Business Patterns.
Uses local cached data (33K+ zip codes from ACS 2023) as primary source.
Falls back to live API if a key is configured.
"""

import json
import logging
import os
from typing import Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

ACS_BASE = "https://api.census.gov/data/2022/acs/acs5"
CBP_BASE = "https://api.census.gov/data/2021/cbp"

# Local demographics cache — 33K+ zip codes from ACS 2023 5-year
_LOCAL_DEMOGRAPHICS: dict = {}
_LOCAL_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "zip_demographics.json")

def _load_local_demographics() -> dict:
    global _LOCAL_DEMOGRAPHICS
    if not _LOCAL_DEMOGRAPHICS and os.path.exists(_LOCAL_PATH):
        with open(_LOCAL_PATH) as f:
            _LOCAL_DEMOGRAPHICS = json.load(f)
        logger.info("Loaded local demographics for %d zip codes", len(_LOCAL_DEMOGRAPHICS))
    return _LOCAL_DEMOGRAPHICS

# ACS variable codes
ACS_VARS = {
    "population": "B01003_001E",
    "median_income": "B19013_001E",
    "median_age": "B01002_001E",
    "total_housing_units": "B25001_001E",
}


async def get_demographics(zip_code: str) -> dict:
    """Fetch demographic data for a zip code.

    Checks local ACS 2023 cache first (33K+ zips), then falls back to live API.
    """
    # Check local cache first — works without any API key
    local = _load_local_demographics()
    if zip_code in local:
        d = local[zip_code]
        logger.info("Local demographics hit for zip %s: pop=%s", zip_code, d.get("population"))
        return {
            "zip_code": zip_code,
            "name": "",  # local cache doesn't have names
            "population": d.get("population"),
            "median_income": d.get("median_income"),
            "median_age": d.get("median_age"),
            "total_housing_units": None,
        }

    if not settings.has_census:
        logger.warning("Census API key not configured and zip %s not in local cache", zip_code)
        return {}

    var_list = ",".join(ACS_VARS.values()) + ",NAME"
    params = {
        "get": var_list,
        "for": f"zip code tabulation area:{zip_code}",
        "key": settings.census_api_key,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(ACS_BASE, params=params)

    if resp.status_code != 200:
        logger.error("Census ACS API error %s: %s", resp.status_code, resp.text)
        return {}

    data = resp.json()
    if len(data) < 2:
        logger.warning("No ACS data found for zip %s", zip_code)
        return {}

    headers = data[0]
    values = data[1]
    row = dict(zip(headers, values))

    def safe_int(key: str) -> Optional[int]:
        v = row.get(ACS_VARS.get(key, ""))
        if v is None or v == "" or v == "-":
            return None
        try:
            return int(float(v))
        except (ValueError, TypeError):
            return None

    def safe_float(key: str) -> Optional[float]:
        v = row.get(ACS_VARS.get(key, ""))
        if v is None or v == "" or v == "-":
            return None
        try:
            return float(v)
        except (ValueError, TypeError):
            return None

    return {
        "zip_code": zip_code,
        "name": row.get("NAME", ""),
        "population": safe_int("population"),
        "median_income": safe_float("median_income"),
        "median_age": safe_float("median_age"),
        "total_housing_units": safe_int("total_housing_units"),
    }


async def get_business_count(zip_code: str, naics_code: str) -> Optional[int]:
    """Fetch establishment count for a NAICS code in a zip from County Business Patterns."""
    if not settings.has_census:
        logger.warning("Census API key not configured — skipping CBP lookup")
        return None

    # CBP uses 2-6 digit NAICS codes; try exact first, then fall back to broader codes
    for code_len in [len(naics_code), 4, 3, 2]:
        code = naics_code[:code_len]
        params = {
            "get": "ESTAB,EMP",
            "for": f"zip code:{zip_code}",
            "NAICS2017": code,
            "key": settings.census_api_key,
        }

        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.get(CBP_BASE, params=params)

        if resp.status_code == 200:
            data = resp.json()
            if len(data) >= 2:
                headers = data[0]
                values = data[1]
                row = dict(zip(headers, values))
                try:
                    return int(row.get("ESTAB", 0))
                except (ValueError, TypeError):
                    continue

    logger.info("No CBP data for NAICS %s in zip %s", naics_code, zip_code)
    return None
