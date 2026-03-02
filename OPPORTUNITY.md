# AgentForge $500 Bounty — Invest Insight

## The Customer

**Aspiring small business owners and real estate investors** who need data-driven location intelligence but can't afford enterprise tools like Placer.ai ($1K+/month) or SiteZeus. These are people Googling "is there too many coffee shops in my area" and getting nothing actionable. They need a simple answer: is this market undersaturated or oversaturated for the business I want to open?

## The Feature

**Market Saturation Analysis** — a new data source and API layer that combines:

1. **US Census demographics** (population, median income, age, housing) at the zip code level
2. **Census Bureau County Business Patterns** (establishment counts by industry/NAICS code per zip)
3. **OpenStreetMap real-time POI data** (live business locations via Overpass API)

These data sources feed a **saturation scoring engine** that tells the user whether a given business type in a given location represents an opportunity (undersaturated) or a crowded market (oversaturated).

The feature includes full **CRUD operations**:
- **Create**: Run saturation analyses that persist to a database
- **Read**: Retrieve demographics, business counts, saved analyses, and watchlists
- **Update**: Modify watchlist names/descriptions
- **Delete**: Remove analyses and watchlist items

## The Data Sources

| Source | Type | Cost | What It Provides |
|--------|------|------|-----------------|
| US Census ACS 5-Year | External API | Free | Population, median income, median age, housing units per zip code |
| Census County Business Patterns | External API | Free | Business establishment counts by NAICS industry code per zip |
| OpenStreetMap Overpass API | External API | Free | Real-time POI/business locations and counts by type within a radius |
| SQLite (local) | Database | Free | Persistent storage for analyses and watchlists |

All Tier 1 data sources are **completely free** — no credit card required. Optional Tier 2 keys (Google Places, HERE) enhance the data but are not required.

## The Impact

1. **Democratizes location intelligence**: Enterprise-grade market analysis (Placer.ai charges thousands/month) is now available for free via an open-source tool.

2. **Extends the investment domain**: Ghostfolio helps users manage their stock portfolio. Invest Insight extends the financial decision-making domain to **physical business investments** — the natural next step for wealth builders who want to diversify beyond stocks into owning businesses or commercial real estate.

3. **Agent-accessible**: The structured REST API with typed schemas is designed for AI agent consumption. Agent-folio can use it as additional tools to answer questions like "Where should I open a laundromat in Brooklyn?" or "Compare coffee shop opportunities across 5 zip codes."

4. **BYOK model**: Users bring their own API keys, eliminating hosting costs and data privacy concerns. The tiered approach means it works at $0 and scales with the user's needs.
