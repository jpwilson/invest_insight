# Invest Insight

Open-source business opportunity & market saturation analyzer. Find underserved markets by combining US Census demographics, business counts, and real-time OpenStreetMap data.

**BYOK (Bring Your Own Keys)** — works with free data sources out of the box. Add optional API keys to unlock enhanced data.

## How It Works

1. Pick a **business type** (coffee shop, laundromat, gym, etc.)
2. Pick a **location** (US zip code or lat/lng coordinates)
3. Invest Insight fetches **demographics** (population, income) from the US Census and **business counts** from Census Bureau + OpenStreetMap
4. A **saturation score** (0-100) tells you if the market is undersaturated (opportunity) or oversaturated
5. Save analyses to **watchlists** to track opportunities over time

## API Tiers

| Tier | Data Sources | Cost | Key Required? |
|------|-------------|------|---------------|
| **Tier 1** | US Census (demographics + business counts), OpenStreetMap (real-time POI) | Free | Census key (free) |
| **Tier 2** | + Google Places, HERE Places, Mapbox | Free tier | Optional |
| **Tier 3** | Tier 2 at scale | Pay-as-you-go | Optional |

## Quick Start

### 1. Get a free Census API key

Sign up at https://api.census.gov/data/key_signup.html (instant, free).

### 2. Configure

```bash
cp .env.example .env
# Edit .env and add your CENSUS_API_KEY
```

### 3. Run with Docker

```bash
docker compose up -d
```

### 4. Or run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8007
```

### 5. Try it

```bash
# Health check — see active tier and data sources
curl http://localhost:8007/api/v1/health

# Get demographics for a zip code
curl http://localhost:8007/api/v1/demographics/10001

# List supported business types
curl http://localhost:8007/api/v1/businesses/types

# Search for coffee shops near Manhattan
curl "http://localhost:8007/api/v1/businesses/search?business_type=coffee_shop&lat=40.7128&lng=-74.0060&radius_km=3"

# Run a saturation analysis
curl -X POST http://localhost:8007/api/v1/analysis \
  -H "Content-Type: application/json" \
  -d '{"business_type": "coffee_shop", "zip_code": "10001", "latitude": 40.7128, "longitude": -74.0060, "radius_km": 3}'

# Create a watchlist
curl -X POST http://localhost:8007/api/v1/watchlist \
  -H "Content-Type: application/json" \
  -d '{"name": "NYC Coffee Opportunities"}'
```

## API Reference

Once running, visit **http://localhost:8007/docs** for the full interactive Swagger UI.

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/health` | Health check, active tier, data sources |
| GET | `/api/v1/demographics/{zip_code}` | Census demographics for a zip |
| GET | `/api/v1/businesses/types` | List supported business types |
| GET | `/api/v1/businesses/search` | Search businesses near a location (OSM) |
| GET | `/api/v1/businesses/count/{zip_code}` | Census business count for a zip |
| POST | `/api/v1/analysis` | Run saturation analysis |
| GET | `/api/v1/analysis` | List saved analyses |
| GET | `/api/v1/analysis/{id}` | Get a specific analysis |
| DELETE | `/api/v1/analysis/{id}` | Delete an analysis |
| POST | `/api/v1/watchlist` | Create a watchlist |
| GET | `/api/v1/watchlist` | List watchlists |
| GET | `/api/v1/watchlist/{id}` | Get watchlist with items |
| PUT | `/api/v1/watchlist/{id}` | Update watchlist |
| DELETE | `/api/v1/watchlist/{id}` | Delete watchlist |
| POST | `/api/v1/watchlist/{id}/items` | Add analysis to watchlist |
| DELETE | `/api/v1/watchlist/{id}/items/{item_id}` | Remove item from watchlist |

## Agent Integration

Invest Insight is designed to be called by AI agents. The API returns structured JSON that agents can use to answer questions like:

- "Is there an opportunity for a coffee shop in zip code 10001?"
- "What's the market saturation for laundromats in Brooklyn?"
- "Compare gym opportunities across these 5 zip codes"
- "Add the best opportunities to my watchlist"

### Agent-Folio Integration

When running alongside [agent-folio](https://github.com/jpwilson/agent-folio), configure the agent to call Invest Insight's API as additional tools:

- `market_opportunity` — Run saturation analysis for a business type + location
- `demographic_lookup` — Get census demographics for a zip code
- `business_search` — Find businesses of a type near a location
- `opportunity_watchlist` — CRUD operations on saved opportunities

## Data Sources

### US Census Bureau (Free)
- **American Community Survey (ACS) 5-Year**: Population, median household income, median age, housing units — by zip code
- **County Business Patterns (CBP)**: Establishment counts by NAICS industry code — by zip code

### OpenStreetMap (Free, no key)
- Real-time POI data via Overpass API
- 20 business types mapped to OSM tags
- No rate limit (be respectful)

### Google Places (Optional, Tier 2+)
- Richer business data, ratings, hours
- 10K free requests/month on Essentials tier

### HERE Places (Optional, Tier 2+)
- 250K free requests/month
- Alternative to Google Places

## Saturation Score

The saturation score (0-100) is computed as:

```
density = business_count / population * 10,000
income_factor = local_median_income / national_median_income
adjusted_benchmark = national_avg_per_10k * income_factor
score = (density / adjusted_benchmark) * 50
```

| Score | Rating |
|-------|--------|
| 0-24 | High Opportunity |
| 25-44 | Moderate Opportunity |
| 45-64 | Balanced |
| 65-79 | Saturated |
| 80-100 | Oversaturated |

## License

MIT
