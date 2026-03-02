"""Integration tests for the API endpoints."""

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app.database import init_db


@pytest.fixture(autouse=True)
async def setup_db():
    await init_db()


@pytest.mark.anyio
async def test_health():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "tier" in data
    assert data["data_sources"]["openstreetmap"] is True


@pytest.mark.anyio
async def test_list_business_types():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/v1/businesses/types")
    assert resp.status_code == 200
    types = resp.json()
    assert len(types) >= 20
    keys = [t["key"] for t in types]
    assert "coffee_shop" in keys
    assert "laundromat" in keys


@pytest.mark.anyio
async def test_create_and_list_watchlist():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Create
        resp = await client.post(
            "/api/v1/watchlist",
            json={"name": "Test Watchlist", "description": "For testing"},
        )
        assert resp.status_code == 201
        wl = resp.json()
        assert wl["name"] == "Test Watchlist"
        wl_id = wl["id"]

        # List
        resp = await client.get("/api/v1/watchlist")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 1

        # Get
        resp = await client.get(f"/api/v1/watchlist/{wl_id}")
        assert resp.status_code == 200
        assert resp.json()["name"] == "Test Watchlist"

        # Update
        resp = await client.put(
            f"/api/v1/watchlist/{wl_id}", json={"name": "Updated"}
        )
        assert resp.status_code == 200
        assert resp.json()["name"] == "Updated"

        # Delete
        resp = await client.delete(f"/api/v1/watchlist/{wl_id}")
        assert resp.status_code == 204


@pytest.mark.anyio
async def test_analysis_invalid_type():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/v1/analysis",
            json={
                "business_type": "nonexistent_type",
                "latitude": 40.7,
                "longitude": -74.0,
            },
        )
    assert resp.status_code == 400
