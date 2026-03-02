import { useState, useCallback, useRef } from "react";
import MapView from "./components/MapView";
import Sidebar from "./components/Sidebar";
import ResultsPanel from "./components/ResultsPanel";
import WatchlistDrawer from "./components/WatchlistDrawer";
import type { AnalysisResponse, BusinessSearchResult, ZipInfo } from "./types";
import {
  runAnalysis,
  searchBusinesses,
  getZipsInRadius,
  getZipBoundaries,
  listWatchlists,
  createWatchlist,
  addToWatchlist,
} from "./api";

export default function App() {
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [watchlistRefresh, setWatchlistRefresh] = useState(0);
  const [resolvedLocation, setResolvedLocation] = useState("");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  // Live radius for circle preview
  const [liveRadius, setLiveRadius] = useState(5);
  // Center point from location selection
  const [center, setCenter] = useState<{ lat: number; lng: number } | null>(null);

  // Multi-zip state
  const [nearbyZips, setNearbyZips] = useState<ZipInfo[]>([]);
  const [selectedZips, setSelectedZips] = useState<Set<string>>(new Set());
  const [zipBoundaries, setZipBoundaries] = useState<GeoJSON.FeatureCollection | null>(null);

  // Track current preview center for radius changes
  const previewCenterRef = useRef<{ lat: number; lng: number } | null>(null);

  // Fetch zip codes and boundaries for preview
  const updateZipPreview = useCallback(async (lat: number, lng: number, radiusKm: number) => {
    try {
      const result = await getZipsInRadius(lat, lng, radiusKm);
      setNearbyZips(result.zip_codes);
      const allZips = new Set(result.zip_codes.map((z) => z.zip));
      setSelectedZips(allZips);

      // Fetch boundaries
      if (result.zip_codes.length > 0) {
        try {
          const boundaries = await getZipBoundaries(result.zip_codes.map((z) => z.zip));
          setZipBoundaries(boundaries);
        } catch {
          // Boundaries are nice-to-have — don't block
        }
      }
    } catch {
      // Zip preview is non-critical
    }
  }, []);

  // Called when LocationInput resolves coordinates from autocomplete
  const handleCoordsResolved = useCallback(
    (lat: number, lng: number) => {
      setCenter({ lat, lng });
      previewCenterRef.current = { lat, lng };
      updateZipPreview(lat, lng, liveRadius);
    },
    [liveRadius, updateZipPreview]
  );

  // Called when radius slider changes
  const handleRadiusChange = useCallback(
    (radiusKm: number) => {
      setLiveRadius(radiusKm);
      if (previewCenterRef.current) {
        updateZipPreview(previewCenterRef.current.lat, previewCenterRef.current.lng, radiusKm);
      }
    },
    [updateZipPreview]
  );

  // Zip code toggle handlers
  const handleToggleZip = useCallback((zip: string) => {
    setSelectedZips((prev) => {
      const next = new Set(prev);
      if (next.has(zip)) next.delete(zip);
      else next.add(zip);
      return next;
    });
  }, []);

  const handleSelectAllZips = useCallback(() => {
    setSelectedZips(new Set(nearbyZips.map((z) => z.zip)));
  }, [nearbyZips]);

  const handleDeselectAllZips = useCallback(() => {
    setSelectedZips(new Set());
  }, []);

  const handleAnalyze = useCallback(
    async (businessType: string, location: string, radiusKm: number, selectedZipCodes: string[]) => {
      setLoading(true);
      setError(null);
      try {
        const isZip = /^\d{5}$/.test(location);
        const analysisResult = await runAnalysis({
          business_type: businessType,
          ...(isZip ? { zip_code: location } : { location }),
          radius_km: radiusKm,
          selected_zip_codes: selectedZipCodes.length > 0 ? selectedZipCodes : undefined,
        });
        setAnalysis(analysisResult);
        setCenter({ lat: analysisResult.latitude, lng: analysisResult.longitude });
        previewCenterRef.current = { lat: analysisResult.latitude, lng: analysisResult.longitude };
        setLiveRadius(radiusKm);
        setRightCollapsed(false);

        // Update resolved location
        setResolvedLocation(analysisResult.location_name);

        // Update zip preview if we don't have one yet
        if (nearbyZips.length === 0) {
          updateZipPreview(analysisResult.latitude, analysisResult.longitude, radiusKm);
        }

        // Fetch individual businesses for map markers
        try {
          const biz = await searchBusinesses(
            businessType,
            analysisResult.latitude,
            analysisResult.longitude,
            radiusKm,
            true
          );
          setBusinesses(biz);
        } catch {
          setBusinesses(null);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Analysis failed");
        setAnalysis(null);
        setBusinesses(null);
      } finally {
        setLoading(false);
      }
    },
    [nearbyZips.length, updateZipPreview]
  );

  const handleSaveToWatchlist = useCallback(
    async (a: AnalysisResponse) => {
      try {
        const wlRes = await listWatchlists();
        let wl = wlRes.watchlists[0];
        if (!wl) {
          wl = await createWatchlist("My Watchlist", "Default watchlist");
        }
        await addToWatchlist(wl.id, a.id);
        setWatchlistRefresh((n) => n + 1);
        setDrawerOpen(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save");
      }
    },
    []
  );

  return (
    <div className="h-screen w-screen relative overflow-hidden">
      {/* Full-screen map */}
      <MapView
        analysis={analysis}
        businesses={businesses}
        liveRadius={liveRadius}
        center={center}
        zipBoundaries={zipBoundaries}
        selectedZips={selectedZips}
      />

      {/* Left panel — search controls */}
      <div className="absolute top-4 left-4 z-10">
        {leftCollapsed ? (
          <button
            onClick={() => setLeftCollapsed(false)}
            className="glass rounded-xl px-3 py-2.5 text-white text-sm font-medium hover:bg-white/10 transition flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" />
            </svg>
            Search
          </button>
        ) : (
          <div className="relative">
            <button
              onClick={() => setLeftCollapsed(true)}
              className="absolute -top-1 -right-1 z-20 w-6 h-6 rounded-full bg-gray-800 border border-white/10
                text-gray-400 hover:text-white flex items-center justify-center transition text-xs"
              title="Collapse"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <Sidebar
              onAnalyze={handleAnalyze}
              loading={loading}
              resolvedLocation={resolvedLocation}
              onRadiusChange={handleRadiusChange}
              onCoordsResolved={handleCoordsResolved}
              nearbyZips={nearbyZips}
              selectedZips={selectedZips}
              onToggleZip={handleToggleZip}
              onSelectAllZips={handleSelectAllZips}
              onDeselectAllZips={handleDeselectAllZips}
            />
          </div>
        )}
      </div>

      {/* Right panel — results */}
      <div className="absolute top-4 right-4 z-10 flex flex-col items-end gap-2 max-h-[calc(100vh-2rem)]">
        {/* Watchlist button */}
        <button
          onClick={() => setDrawerOpen(true)}
          className="glass rounded-xl px-4 py-2.5 text-white text-sm font-medium
            hover:bg-white/10 transition flex items-center gap-2 shrink-0"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
          </svg>
          Watchlists
        </button>

        {/* Results panel */}
        {analysis && (
          rightCollapsed ? (
            <button
              onClick={() => setRightCollapsed(false)}
              className="glass rounded-xl px-3 py-2.5 text-white text-sm font-medium hover:bg-white/10 transition flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Results
            </button>
          ) : (
            <ResultsPanel
              analysis={analysis}
              onSaveToWatchlist={handleSaveToWatchlist}
              onClose={() => setRightCollapsed(true)}
            />
          )
        )}
      </div>

      {/* Error toast */}
      {error && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
          <div className="glass rounded-xl px-4 py-3 flex items-center gap-3 border border-red-500/30">
            <span className="text-red-400 text-sm">{error}</span>
            <button onClick={() => setError(null)} className="text-gray-400 hover:text-white transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Watchlist drawer */}
      <WatchlistDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        refreshKey={watchlistRefresh}
      />
    </div>
  );
}
