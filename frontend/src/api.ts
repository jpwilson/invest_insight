import type {
  AnalysisRequest,
  AnalysisResponse,
  AnalysisListResponse,
  BusinessType,
  BusinessSearchResult,
  DemographicsResponse,
  HealthResponse,
  WatchlistListResponse,
  WatchlistResponse,
  ZipsInRadiusResponse,
} from "./types";

const BASE = "/api/v1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// Health
export const getHealth = () => request<HealthResponse>("/health");

// Demographics
export const getDemographics = (zip: string) =>
  request<DemographicsResponse>(`/demographics/${zip}`);

// Businesses
export const getBusinessTypes = () =>
  request<BusinessType[]>("/businesses/types");

export const searchBusinesses = (
  businessType: string,
  lat: number,
  lng: number,
  radiusKm = 5,
  includeDetails = true
) =>
  request<BusinessSearchResult>(
    `/businesses/search?business_type=${businessType}&lat=${lat}&lng=${lng}&radius_km=${radiusKm}&include_details=${includeDetails}`
  );

// Geography
export const getZipsInRadius = (lat: number, lng: number, radiusKm: number) =>
  request<ZipsInRadiusResponse>(
    `/geography/zips-in-radius?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`
  );

export const getZipBoundaries = (zips: string[]) =>
  request<GeoJSON.FeatureCollection>(
    `/geography/boundaries?zips=${zips.join(",")}`
  );

// Analysis
export const runAnalysis = (data: AnalysisRequest) =>
  request<AnalysisResponse>("/analysis", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const listAnalyses = (businessType?: string, limit = 50, offset = 0) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (businessType) params.set("business_type", businessType);
  return request<AnalysisListResponse>(`/analysis?${params}`);
};

export const getAnalysis = (id: string) =>
  request<AnalysisResponse>(`/analysis/${id}`);

export const deleteAnalysis = (id: string) =>
  request<void>(`/analysis/${id}`, { method: "DELETE" });

// Watchlist
export const listWatchlists = () =>
  request<WatchlistListResponse>("/watchlist");

export const createWatchlist = (name: string, description = "") =>
  request<WatchlistResponse>("/watchlist", {
    method: "POST",
    body: JSON.stringify({ name, description }),
  });

export const deleteWatchlist = (id: string) =>
  request<void>(`/watchlist/${id}`, { method: "DELETE" });

export const addToWatchlist = (watchlistId: string, analysisId: string) =>
  request<{ id: string }>(`/watchlist/${watchlistId}/items`, {
    method: "POST",
    body: JSON.stringify({ analysis_id: analysisId }),
  });

export const removeFromWatchlist = (watchlistId: string, itemId: string) =>
  request<void>(`/watchlist/${watchlistId}/items/${itemId}`, {
    method: "DELETE",
  });
