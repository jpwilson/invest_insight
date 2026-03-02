# Invest Insight

**Find the perfect location for your next business.**

Invest Insight is a free, open-source market saturation analyzer that combines US Census demographics with real-time business data to answer the question every aspiring business owner asks: *"Is there room for one more?"*

## The Problem

Opening a small business is one of the biggest financial decisions most people will ever make. A coffee shop costs $80K-$300K to launch. A gym, $50K-$500K. A laundromat, $200K-$500K.

Yet most people choose their location based on gut feeling, driving around neighborhoods, or asking friends. The real data — population density, household income, competitor counts, market saturation — is locked behind enterprise tools that charge thousands per month (Placer.ai, SiteZeus, Esri).

**Your hard-earned money deserves real data, not guesswork.**

## What Invest Insight Does

Type a city name or zip code, pick a business type, and get an instant market analysis backed by real data:

- **33,000+ zip codes** with US Census demographics (population, median income, age)
- **Real-time competitor counts** from OpenStreetMap's global database
- **Multi-zip aggregation** — analyzes ALL zip codes within your chosen radius, not just one
- **Saturation scoring** (0-100) that adjusts for local income levels
- **Interactive map** with zip code boundaries colored by opportunity level
- **Business density heatmap** showing exactly where competitors cluster
- **Zip code selector** — toggle individual zip codes on/off to fine-tune your analysis
- **Watchlists** to save and compare opportunities over time

### How the Score Works

The saturation score compares local business density against national benchmarks, adjusted for the area's income level:

| Score | Rating | What It Means |
|-------|--------|---------------|
| 0-24 | High Opportunity | Well below benchmark — the market can support more |
| 25-44 | Moderate Opportunity | Room for growth, especially with differentiation |
| 45-64 | Balanced | Near equilibrium — do your homework |
| 65-79 | Saturated | Above benchmark — tough competition |
| 80-100 | Oversaturated | Significantly above benchmark — consider other areas |

The score accounts for income: a wealthy suburb can sustain more coffee shops per capita than a lower-income area, because higher-income residents spend more on discretionary services.

## Key Features

**Multi-zip aggregation** — When you search "Austin" with a 3-mile radius, Invest Insight finds all 7+ zip codes in that area and aggregates their demographics. You see the real population (150K+), not just one downtown zip code (11K). This is the difference between a meaningless score and actionable intelligence.

**Interactive zip code boundaries** — Zip code polygons are drawn on the map and shaded based on selection. Toggle individual zip codes on and off from the sidebar to see exactly how demographics shift. A mostly-saturated area might have green spots worth investigating.

**Business density heatmap** — Individual competitor locations appear as dots on the map, with a hex-based heatmap underneath showing density clusters. Green = sparse (opportunity). Red = dense (saturated). See exactly where the competition is — and where it isn't.

**Live radius preview** — As you drag the radius slider, zip code boundaries update in real-time. No need to click Analyze just to see which zip codes fall in range.

**20 business types** — Coffee shops, restaurants, gyms, laundromats, gas stations, pharmacies, bakeries, pet stores, and more. Each with its own national benchmark.

**Completely free** — All data sources (US Census, OpenStreetMap, Census Gazetteer) are free and require no API keys for core functionality. No credit card. No trial period. No catch.

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+ (for frontend development only — pre-built assets are included)

### 1. Clone and set up

```bash
git clone https://github.com/jpwilson/invest-insight.git
cd invest-insight

python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure (optional)

```bash
cp .env.example .env
```

The app works out of the box with local Census data (33K+ zip codes cached). Optionally add a free Census API key for live data:

```
CENSUS_API_KEY=your_key_here   # Free: https://api.census.gov/data/key_signup.html
```

### 3. Run

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8007
```

Open **http://localhost:8007** in your browser.

### 4. Try it

1. Type **"Austin TX"** in the location field and select a suggestion
2. Choose **Gym** as the business type
3. Adjust the radius slider — watch zip code boundaries appear on the map
4. Click **Analyze** — see population, income, business count, and saturation score
5. Toggle individual zip codes on/off to explore sub-areas

### Frontend Development

The pre-built frontend is served from `app/static/`. To modify the frontend:

```bash
cd frontend
npm install
npm run dev     # Dev server with hot reload on port 5173
npm run build   # Build to app/static/
```

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Backend | FastAPI (Python) |
| Database | SQLite |
| Frontend | React 18, TypeScript, Vite |
| Map | MapLibre GL JS |
| Visualizations | deck.gl (HexagonLayer, ScatterplotLayer) |
| Styling | Tailwind CSS |
| Demographics | US Census ACS 5-Year (33K+ zip codes cached locally) |
| Business data | OpenStreetMap Overpass API (real-time) |
| Geocoding | Nominatim (free, no key) |
| Zip boundaries | Census TIGERweb ArcGIS REST API (free, no key) |
| Zip centroids | Census Gazetteer 2020 (bundled) |

## Data Sources

All core data sources are free and require no API keys:

| Source | What It Provides | Cost |
|--------|-----------------|------|
| **US Census ACS 5-Year** | Population, median income, median age, housing units for 33K+ zip codes | Free (cached locally) |
| **OpenStreetMap Overpass** | Real-time business locations and counts by type within a radius | Free |
| **Census Gazetteer 2020** | Lat/lng centroids for all 33K+ ZCTAs (for radius queries) | Free (bundled) |
| **Census TIGERweb** | Zip code boundary polygons (GeoJSON) for map visualization | Free |
| **Nominatim** | Geocoding — convert city names/addresses to coordinates | Free |

Optional enhanced sources (Tier 2+):

| Source | What It Adds | Cost |
|--------|-------------|------|
| Google Places | Richer business data, ratings, hours | Free tier (10K/month) |
| HERE Places | Alternative business data source | Free tier (250K/month) |

## API Reference

Visit **http://localhost:8007/docs** for the full interactive Swagger documentation.

### Core Endpoints

```bash
# Run a saturation analysis
curl -X POST http://localhost:8007/api/v1/analysis \
  -H "Content-Type: application/json" \
  -d '{"business_type": "coffee_shop", "location": "Austin TX", "radius_km": 5}'

# Get demographics for a zip code
curl http://localhost:8007/api/v1/demographics/78701

# List supported business types
curl http://localhost:8007/api/v1/businesses/types

# Search for businesses near a location
curl "http://localhost:8007/api/v1/businesses/search?business_type=gym&lat=30.27&lng=-97.74&radius_km=5"

# Find zip codes in a radius
curl "http://localhost:8007/api/v1/geography/zips-in-radius?lat=30.27&lng=-97.74&radius_km=5"

# Get zip code boundary polygons
curl "http://localhost:8007/api/v1/geography/boundaries?zips=78701,78702,78703"
```

### All Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/health` | Health check and data source status |
| GET | `/api/v1/demographics/{zip_code}` | Census demographics for a zip |
| GET | `/api/v1/businesses/types` | List 20 supported business types |
| GET | `/api/v1/businesses/search` | Search businesses near a location |
| GET | `/api/v1/businesses/count/{zip_code}` | Census business count for a zip |
| POST | `/api/v1/analysis` | Run saturation analysis |
| GET | `/api/v1/analysis` | List saved analyses |
| GET | `/api/v1/analysis/{id}` | Get a specific analysis |
| DELETE | `/api/v1/analysis/{id}` | Delete an analysis |
| GET | `/api/v1/geography/zips-in-radius` | Find zip codes within a radius |
| GET | `/api/v1/geography/boundaries` | Get zip code boundary polygons |
| POST | `/api/v1/watchlist` | Create a watchlist |
| GET | `/api/v1/watchlist` | List watchlists |
| GET | `/api/v1/watchlist/{id}` | Get watchlist with items |
| PUT | `/api/v1/watchlist/{id}` | Update watchlist |
| DELETE | `/api/v1/watchlist/{id}` | Delete watchlist |
| POST | `/api/v1/watchlist/{id}/items` | Add analysis to watchlist |
| DELETE | `/api/v1/watchlist/{id}/items/{item_id}` | Remove from watchlist |

## Agent Integration

Invest Insight's structured JSON API is designed for AI agent consumption. Agents can answer questions like:

- *"Is there an opportunity for a coffee shop near downtown Austin?"*
- *"What's the market saturation for laundromats in Brooklyn?"*
- *"Compare gym opportunities across these 5 zip codes"*
- *"Find me underserved markets for bakeries within 10 miles of my location"*

## Contributing

Contributions are welcome. Some ideas:

- Add more business types and benchmarks
- Improve the saturation scoring algorithm
- Add time-series analysis (track saturation over time)
- Support international markets (currently US-only)
- Add demographic trend analysis (population growth/decline)
- Mobile-responsive UI improvements

## License

MIT
