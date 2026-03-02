export interface DemographicsResponse {
  zip_code: string;
  population: number | null;
  median_income: number | null;
  median_age: number | null;
  total_housing_units: number | null;
  source: string;
}

export interface BusinessType {
  key: string;
  description: string;
  naics_code: string;
  osm_tag: string;
}

export interface BusinessSearchResult {
  business_type: string;
  location: string;
  radius_km: number;
  count: number;
  source: string;
  businesses: Array<{
    name?: string;
    lat: number;
    lng: number;
    tags?: Record<string, string>;
  }>;
}

export interface AnalysisRequest {
  business_type: string;
  zip_code?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  radius_km: number;
  selected_zip_codes?: string[];
  notes?: string;
}

export interface AnalysisResponse {
  id: string;
  business_type: string;
  location_name: string;
  zip_code: string | null;
  zip_codes: string | null;
  zip_count: number | null;
  latitude: number;
  longitude: number;
  radius_km: number;
  population: number | null;
  median_income: number | null;
  median_age: number | null;
  total_housing_units: number | null;
  census_business_count: number | null;
  osm_business_count: number | null;
  google_business_count: number | null;
  saturation_score: number | null;
  opportunity_rating: string | null;
  data_sources: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AnalysisListResponse {
  analyses: AnalysisResponse[];
  total: number;
}

export interface ZipInfo {
  zip: string;
  lat: number;
  lng: number;
  distance_km: number;
  population: number | null;
  median_income: number | null;
  median_age: number | null;
}

export interface ZipsInRadiusResponse {
  center: { lat: number; lng: number };
  radius_km: number;
  zip_codes: ZipInfo[];
  aggregated: {
    total_population: number;
    weighted_median_income: number | null;
    weighted_median_age: number | null;
    zip_count: number;
  };
}

export interface WatchlistResponse {
  id: string;
  name: string;
  description: string;
  items: WatchlistItemResponse[];
  created_at: string;
  updated_at: string;
}

export interface WatchlistItemResponse {
  id: string;
  analysis_id: string;
  analysis: AnalysisResponse;
}

export interface WatchlistListResponse {
  watchlists: WatchlistResponse[];
  total: number;
}

export interface HealthResponse {
  status: string;
  tier: number;
  data_sources: Record<string, boolean>;
}
