"""Tests for the saturation scoring engine."""

from app.services.saturation import compute_saturation


def test_high_opportunity():
    """Few businesses + large population = high opportunity."""
    result = compute_saturation("coffee_shop", business_count=2, population=50_000, median_income=60_000)
    assert result["saturation_score"] is not None
    assert result["saturation_score"] < 25
    assert result["opportunity_rating"] == "High Opportunity"


def test_oversaturated():
    """Many businesses + small population = oversaturated."""
    result = compute_saturation("coffee_shop", business_count=50, population=5_000, median_income=75_000)
    assert result["saturation_score"] is not None
    assert result["saturation_score"] > 65
    assert "Saturated" in result["opportunity_rating"] or "Oversaturated" in result["opportunity_rating"]


def test_balanced():
    """Businesses roughly at benchmark."""
    # benchmark for coffee_shop = 3.5 per 10K
    # 35 per 100K = 3.5 per 10K => score ~50
    result = compute_saturation("coffee_shop", business_count=35, population=100_000, median_income=75_000)
    assert result["saturation_score"] is not None
    assert 40 <= result["saturation_score"] <= 60


def test_income_adjustment():
    """Higher income area adjusts the benchmark upward."""
    # Same business count and population, but double the income
    low_income = compute_saturation("restaurant", business_count=30, population=20_000, median_income=40_000)
    high_income = compute_saturation("restaurant", business_count=30, population=20_000, median_income=120_000)
    # Higher income = higher benchmark = lower saturation score
    assert high_income["saturation_score"] < low_income["saturation_score"]


def test_no_population():
    """Missing population data returns insufficient data."""
    result = compute_saturation("gym", business_count=5, population=None, median_income=None)
    assert result["opportunity_rating"] == "Insufficient Data"
    assert result["saturation_score"] is None


def test_zero_businesses():
    """Zero businesses = maximum opportunity."""
    result = compute_saturation("bakery", business_count=0, population=30_000, median_income=70_000)
    assert result["saturation_score"] == 0
    assert result["opportunity_rating"] == "High Opportunity"


def test_unknown_business_type_uses_default_benchmark():
    """Unknown types fall back to the default benchmark of 2.0."""
    result = compute_saturation("mystery_business", business_count=10, population=50_000, median_income=75_000)
    assert result["saturation_score"] is not None
