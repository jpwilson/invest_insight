import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.config import settings
from app.database import init_db
from app.routers import demographics, businesses, analysis, watchlist, geography

STATIC_DIR = Path(__file__).parent / "static"


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(
    title="Invest Insight",
    description=(
        "Open-source business opportunity & market saturation analyzer. "
        "BYOK (Bring Your Own Keys) — works with free data sources out of the box."
    ),
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(demographics.router, prefix="/api/v1/demographics", tags=["Demographics"])
app.include_router(businesses.router, prefix="/api/v1/businesses", tags=["Businesses"])
app.include_router(analysis.router, prefix="/api/v1/analysis", tags=["Analysis"])
app.include_router(watchlist.router, prefix="/api/v1/watchlist", tags=["Watchlist"])
app.include_router(geography.router, prefix="/api/v1/geography", tags=["Geography"])


@app.get("/api/v1/health")
async def health():
    return {
        "status": "ok",
        "tier": settings.tier,
        "data_sources": {
            "us_census": settings.has_census,
            "openstreetmap": True,  # always available, no key needed
            "google_places": settings.has_google_places,
            "here_places": settings.has_here,
        },
    }


# --- Static file serving (production) ---
if STATIC_DIR.is_dir():
    # Serve built assets (JS, CSS, images)
    app.mount("/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        """Serve the SPA index.html for all non-API routes."""
        file_path = STATIC_DIR / full_path
        if file_path.is_file():
            return FileResponse(str(file_path))
        return FileResponse(str(STATIC_DIR / "index.html"))
