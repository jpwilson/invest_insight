# Invest Insight — Project Context for Claude

## What This Project Is
Open-source business opportunity & market saturation analyzer. Users pick a business type (coffee shop, laundromat, gym, etc.) and a location, and the tool tells them if that market is undersaturated (opportunity) or oversaturated. Think "Placer.ai for small business owners" — but free and open source.

## Why It Exists
- Part of Gauntlet Week 2 "AgentForge" bounty ($500)
- The bounty requires: a new data source integrated into an app, with CRUD operations, accessible by an AI agent (agent-folio)
- Also intended as a real standalone open-source product / micro-SaaS
- The bounty doc is NOT called BOUNTY.md — it's called `OPPORTUNITY.md` (user's preference)

## Current State (as of March 1, 2026)
### Backend: DONE and working
- FastAPI app on **port 8007** (not 8001 — many other apps running)
- SQLite database for persistent storage
- 11/11 tests passing
- All API endpoints working:
  - `GET /api/v1/health` — health check + tier info
  - `GET /api/v1/demographics/{zip}` — Census demographics
  - `GET /api/v1/businesses/types` — 20 business types
  - `GET /api/v1/businesses/search` — OSM business search
  - `GET /api/v1/businesses/count/{zip}` — Census business count
  - `POST /api/v1/analysis` — Run saturation analysis (persisted)
  - `GET/DELETE /api/v1/analysis` — List/delete analyses
  - Full CRUD on `/api/v1/watchlist` with items

### Frontend: NOT YET BUILT — THIS IS THE NEXT TASK
The user wants a **visually stunning** React frontend with:
- **React 18 + TypeScript + Vite** (fast build, modern DX)
- **MapLibre GL JS** — free WebGL vector maps (dark theme, 3D buildings)
- **deck.gl** — Uber's WebGL data viz framework (3D hexagonal heat maps)
- **Tailwind CSS** — utility-first styling
- **Glassmorphism UI panels** floating over the full-screen map
- Build output goes to `app/static/` and FastAPI serves it (batteries included)

#### Frontend Plan — What to Build
```
frontend/
├── package.json
├── vite.config.ts           # proxy /api to localhost:8007
├── tailwind.config.js
├── postcss.config.js
├── tsconfig.json
├── index.html
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── api.ts               # typed fetch wrapper for our backend
    ├── types.ts              # TypeScript types matching backend schemas
    └── components/
        ├── MapView.tsx       # MapLibre GL + deck.gl HexagonLayer
        ├── Sidebar.tsx       # Business type dropdown, zip input, radius slider, Analyze button
        ├── ResultsCard.tsx   # Saturation score, demographics, opportunity rating
        ├── WatchlistDrawer.tsx # Slide-out panel with saved analyses
        └── ScoreBadge.tsx    # Color-coded saturation score (green→yellow→red)
```

#### UI Design Details
- **Full-screen dark map** (MapLibre dark vector tiles from e.g. Carto dark-matter or MapTiler)
- **Floating sidebar** (left side, glassmorphism: backdrop-blur, semi-transparent bg):
  - Business type dropdown with all 20 types from `/api/v1/businesses/types`
  - Zip code text input OR click-on-map mode
  - Radius slider (1-20 km)
  - "Analyze" button with loading spinner
- **deck.gl HexagonLayer** for 3D hex heat map showing business density around the search area
- **Results card** (bottom overlay) showing:
  - Big saturation score number, color-coded (green <30, yellow 30-65, red >65)
  - Opportunity rating badge
  - Demographics: population, median income, median age
  - Business count (OSM + Census)
  - "Save to Watchlist" button
- **Saved analyses drawer** — slide-out from right with past analyses
- **Color gradient**: Green (#10B981) → Yellow (#F59E0B) → Red (#EF4444)

#### Build & Run
```bash
# Dev mode (hot reload):
cd frontend && npm install && npm run dev   # Vite on :5173, proxies API to :8007

# Production (batteries included):
cd frontend && npm run build                # Output to ../app/static/
cd .. && uvicorn app.main:app --port 8007   # Serves API + UI at localhost:8007
```

#### main.py changes needed
Add to `app/main.py`:
- `from fastapi.staticfiles import StaticFiles`
- `from fastapi.responses import FileResponse`
- Mount static files: `app.mount("/static", StaticFiles(directory="app/static"), name="static")`
- Root redirect: `@app.get("/") → FileResponse("app/static/index.html")`

## Architecture Overview
```
┌─────────────────────────────────────────┐
│           Browser (localhost:8007)        │
│  React + MapLibre GL + deck.gl + Tailwind│
└─────────────┬───────────────────────────┘
              │ fetch /api/v1/*
┌─────────────▼───────────────────────────┐
│        FastAPI (port 8007)               │
│  Serves static files + REST API          │
│  SQLite DB for analyses & watchlists     │
└──────┬──────────┬───────────────────────┘
       │          │
  Census API    Overpass API
  (free)        (free, no key)
```

## BYOK Tier System
- **Tier 0**: No keys → only OpenStreetMap works
- **Tier 1**: Census API key (free from census.gov) → demographics + business counts
- **Tier 2**: + Google Places / HERE / Mapbox keys (free tiers) → richer data
- **Tier 3**: Paid keys at scale

## Ecosystem
- **Ghostfolio** (port 3333): Portfolio management app (NestJS + Angular + Postgres + Redis)
- **Agent-Folio** (port 8000): AI agent that talks to Ghostfolio and will talk to Invest Insight
- **Invest Insight** (port 8007): This project — business opportunity analyzer
- All part of Gauntlet Week 2 AgentForge project

## Agent-Folio Integration (future step)
After the UI is built, agent-folio needs new tools:
- `market_opportunity` → calls POST /api/v1/analysis
- `demographic_lookup` → calls GET /api/v1/demographics/{zip}
- `business_search` → calls GET /api/v1/businesses/search
- `opportunity_watchlist` → calls CRUD on /api/v1/watchlist

## Key Files
- `app/main.py` — FastAPI entry point
- `app/config.py` — BYOK settings + tier detection
- `app/models.py` — SQLAlchemy models (Analysis, Watchlist, WatchlistItem)
- `app/schemas.py` — Pydantic schemas (all request/response types)
- `app/services/census.py` — US Census API client
- `app/services/overpass.py` — OpenStreetMap Overpass client
- `app/services/saturation.py` — Scoring engine (0-100 scale)
- `app/routers/` — All REST endpoints
- `app/data/naics_codes.json` — 20 business types with NAICS + OSM mappings
- `OPPORTUNITY.md` — Bounty submission document
- `tests/` — 11 tests (7 saturation + 4 API)

## Things to Remember
- Port: **8007** (not 8001!)
- The bounty doc is `OPPORTUNITY.md` (not BOUNTY.md)
- All tests should keep passing after any changes
- The `.env.example` has all the BYOK keys documented
- Census API key is free from https://api.census.gov/data/key_signup.html
- Python venv is at `.venv/` in the project root
