import uuid
from datetime import datetime, timezone
from sqlalchemy import String, Float, Integer, Text, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow():
    return datetime.now(timezone.utc)


def new_id():
    return str(uuid.uuid4())


class Analysis(Base):
    __tablename__ = "analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    business_type: Mapped[str] = mapped_column(String(64))
    location_name: Mapped[str] = mapped_column(String(256), default="")
    zip_code: Mapped[str] = mapped_column(String(10), nullable=True)
    zip_codes: Mapped[str] = mapped_column(Text, nullable=True)
    zip_count: Mapped[int] = mapped_column(Integer, nullable=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    radius_km: Mapped[float] = mapped_column(Float, default=5.0)

    # Demographics
    population: Mapped[int] = mapped_column(Integer, nullable=True)
    median_income: Mapped[float] = mapped_column(Float, nullable=True)
    median_age: Mapped[float] = mapped_column(Float, nullable=True)
    total_housing_units: Mapped[int] = mapped_column(Integer, nullable=True)

    # Business counts
    census_business_count: Mapped[int] = mapped_column(Integer, nullable=True)
    osm_business_count: Mapped[int] = mapped_column(Integer, nullable=True)
    google_business_count: Mapped[int] = mapped_column(Integer, nullable=True)

    # Scoring
    saturation_score: Mapped[float] = mapped_column(Float, nullable=True)
    opportunity_rating: Mapped[str] = mapped_column(String(32), nullable=True)

    # Metadata
    data_sources: Mapped[str] = mapped_column(Text, default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )


class Watchlist(Base):
    __tablename__ = "watchlists"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(256))
    description: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow
    )

    items: Mapped[list["WatchlistItem"]] = relationship(
        back_populates="watchlist", cascade="all, delete-orphan"
    )


class WatchlistItem(Base):
    __tablename__ = "watchlist_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    watchlist_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("watchlists.id", ondelete="CASCADE")
    )
    analysis_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("analyses.id", ondelete="CASCADE")
    )

    watchlist: Mapped["Watchlist"] = relationship(back_populates="items")
    analysis: Mapped["Analysis"] = relationship()
