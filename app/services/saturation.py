"""Market saturation scoring engine.

Computes a saturation score (0-100) based on business count, population, and income.
Lower score = more opportunity (undersaturated).
"""

import logging
import json
import os
from typing import Optional

logger = logging.getLogger(__name__)

# National average benchmarks (per 10,000 people)
# These are rough benchmarks derived from census data
_BENCHMARKS_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "benchmarks.json")

DEFAULT_BENCHMARKS = {
    "coffee_shop": 3.5,
    "restaurant": 15.0,
    "fast_food": 8.0,
    "hotel": 1.5,
    "laundromat": 1.2,
    "gym": 2.0,
    "gas_station": 3.0,
    "grocery": 2.5,
    "pharmacy": 2.0,
    "bar": 4.0,
    "bank": 3.0,
    "auto_repair": 3.5,
    "hair_salon": 5.0,
    "dentist": 3.0,
    "daycare": 2.0,
    "pet_store": 0.8,
    "convenience_store": 4.0,
    "bookstore": 0.5,
    "florist": 0.6,
    "bakery": 1.5,
}


def _load_benchmarks() -> dict[str, float]:
    if os.path.exists(_BENCHMARKS_PATH):
        with open(_BENCHMARKS_PATH) as f:
            return json.load(f)
    return DEFAULT_BENCHMARKS


def compute_saturation(
    business_type: str,
    business_count: int,
    population: Optional[int],
    median_income: Optional[float],
) -> dict:
    """Compute saturation score and opportunity rating.

    Returns:
        {
            "saturation_score": float (0-100),
            "opportunity_rating": str ("High Opportunity" | "Moderate" | "Saturated" | "Oversaturated"),
            "details": str
        }
    """
    if population is None or population == 0:
        return {
            "saturation_score": None,
            "opportunity_rating": "Insufficient Data",
            "details": "Population data unavailable — cannot compute saturation.",
        }

    benchmarks = _load_benchmarks()
    benchmark = benchmarks.get(business_type, 2.0)

    # Businesses per 10,000 people
    density = (business_count / population) * 10_000

    # Income adjustment: higher income areas can support more businesses
    income_factor = 1.0
    if median_income is not None and median_income > 0:
        national_median = 75_000  # approximate US median household income
        income_factor = median_income / national_median

    # Adjusted benchmark: higher income = higher expected business count
    adjusted_benchmark = benchmark * income_factor

    # Saturation score: 0 = no businesses, 50 = at benchmark, 100 = 2x benchmark
    if adjusted_benchmark > 0:
        raw_score = (density / adjusted_benchmark) * 50
    else:
        raw_score = 50

    score = min(100, max(0, raw_score))

    # Rating
    if score < 25:
        rating = "High Opportunity"
    elif score < 45:
        rating = "Moderate Opportunity"
    elif score < 65:
        rating = "Balanced"
    elif score < 80:
        rating = "Saturated"
    else:
        rating = "Oversaturated"

    return {
        "saturation_score": round(score, 1),
        "opportunity_rating": rating,
        "details": (
            f"{business_count} {business_type} businesses for population {population:,} "
            f"({density:.1f} per 10K people). "
            f"Benchmark: {adjusted_benchmark:.1f} per 10K "
            f"(income-adjusted from {benchmark:.1f})."
        ),
    }
