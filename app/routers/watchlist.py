from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import Watchlist, WatchlistItem, Analysis
from app.schemas import (
    WatchlistCreate,
    WatchlistUpdate,
    WatchlistItemAdd,
    WatchlistResponse,
    WatchlistListResponse,
)

router = APIRouter()


@router.post("", response_model=WatchlistResponse, status_code=201)
async def create_watchlist(req: WatchlistCreate, db: AsyncSession = Depends(get_db)):
    """Create a new watchlist to track market opportunities."""
    wl = Watchlist(name=req.name, description=req.description)
    db.add(wl)
    await db.commit()
    await db.refresh(wl)
    return WatchlistResponse(
        id=wl.id,
        name=wl.name,
        description=wl.description,
        items=[],
        created_at=wl.created_at,
        updated_at=wl.updated_at,
    )


@router.get("", response_model=WatchlistListResponse)
async def list_watchlists(db: AsyncSession = Depends(get_db)):
    """List all watchlists."""
    stmt = (
        select(Watchlist)
        .options(selectinload(Watchlist.items).selectinload(WatchlistItem.analysis))
        .order_by(Watchlist.created_at.desc())
    )
    result = await db.execute(stmt)
    watchlists = result.scalars().all()
    return WatchlistListResponse(watchlists=watchlists, total=len(watchlists))


@router.get("/{watchlist_id}", response_model=WatchlistResponse)
async def get_watchlist(watchlist_id: str, db: AsyncSession = Depends(get_db)):
    """Get a watchlist with all its items."""
    stmt = (
        select(Watchlist)
        .where(Watchlist.id == watchlist_id)
        .options(selectinload(Watchlist.items).selectinload(WatchlistItem.analysis))
    )
    result = await db.execute(stmt)
    wl = result.scalar_one_or_none()
    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist not found")
    return wl


@router.put("/{watchlist_id}", response_model=WatchlistResponse)
async def update_watchlist(
    watchlist_id: str, req: WatchlistUpdate, db: AsyncSession = Depends(get_db)
):
    """Update a watchlist name or description."""
    stmt = (
        select(Watchlist)
        .where(Watchlist.id == watchlist_id)
        .options(selectinload(Watchlist.items).selectinload(WatchlistItem.analysis))
    )
    result = await db.execute(stmt)
    wl = result.scalar_one_or_none()
    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist not found")

    if req.name is not None:
        wl.name = req.name
    if req.description is not None:
        wl.description = req.description

    await db.commit()
    await db.refresh(wl)
    return wl


@router.delete("/{watchlist_id}", status_code=204)
async def delete_watchlist(watchlist_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a watchlist and all its items."""
    result = await db.execute(select(Watchlist).where(Watchlist.id == watchlist_id))
    wl = result.scalar_one_or_none()
    if not wl:
        raise HTTPException(status_code=404, detail="Watchlist not found")
    await db.delete(wl)
    await db.commit()


@router.post("/{watchlist_id}/items", response_model=dict, status_code=201)
async def add_item(
    watchlist_id: str, req: WatchlistItemAdd, db: AsyncSession = Depends(get_db)
):
    """Add an analysis to a watchlist."""
    # Verify watchlist exists
    wl_result = await db.execute(select(Watchlist).where(Watchlist.id == watchlist_id))
    if not wl_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Watchlist not found")

    # Verify analysis exists
    a_result = await db.execute(select(Analysis).where(Analysis.id == req.analysis_id))
    if not a_result.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Analysis not found")

    item = WatchlistItem(watchlist_id=watchlist_id, analysis_id=req.analysis_id)
    db.add(item)
    await db.commit()
    await db.refresh(item)

    return {"id": item.id, "watchlist_id": watchlist_id, "analysis_id": req.analysis_id}


@router.delete("/{watchlist_id}/items/{item_id}", status_code=204)
async def remove_item(
    watchlist_id: str, item_id: str, db: AsyncSession = Depends(get_db)
):
    """Remove an item from a watchlist."""
    result = await db.execute(
        select(WatchlistItem).where(
            WatchlistItem.id == item_id, WatchlistItem.watchlist_id == watchlist_id
        )
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    await db.delete(item)
    await db.commit()
