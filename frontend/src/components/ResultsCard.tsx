import type { AnalysisResponse } from "../types";
import ScoreBadge from "./ScoreBadge";

interface ResultsCardProps {
  analysis: AnalysisResponse | null;
  onSaveToWatchlist: (analysis: AnalysisResponse) => void;
  onClose: () => void;
}

function fmt(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return n.toLocaleString();
}

function fmtMoney(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return "$" + n.toLocaleString();
}

function ScoreScale() {
  return (
    <div className="bg-white/5 rounded-xl p-3">
      <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">Saturation Scale</p>
      <div className="flex items-center gap-1.5">
        <div className="flex-1 h-2 rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500" />
      </div>
      <div className="flex justify-between text-xs mt-1">
        <span className="text-emerald-400">0 — Opportunity</span>
        <span className="text-amber-400">50</span>
        <span className="text-red-400">100 — Saturated</span>
      </div>
      <p className="text-gray-500 text-xs mt-1.5 leading-relaxed">
        Score compares business density (per 10K people) against national averages.
        Below 30 = underserved market. Above 65 = heavy competition.
      </p>
    </div>
  );
}

export default function ResultsCard({ analysis, onSaveToWatchlist, onClose }: ResultsCardProps) {
  if (!analysis) return null;

  return (
    <div className="glass rounded-2xl p-5 shadow-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h2 className="text-white font-bold text-lg">
            {analysis.business_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
          </h2>
          <p className="text-gray-400 text-sm">
            {analysis.location_name} {analysis.zip_code && `(${analysis.zip_code})`}
          </p>
          <p className="text-gray-500 text-xs">
            {analysis.radius_km} km radius
          </p>
        </div>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-white transition p-1"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Score */}
      <div className="flex justify-center mb-4">
        <ScoreBadge score={analysis.saturation_score} rating={analysis.opportunity_rating} />
      </div>

      {/* Score Scale Legend */}
      {analysis.saturation_score != null && (
        <div className="mb-4">
          <ScoreScale />
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-white/5 rounded-xl p-3">
          <p className="text-gray-400 text-xs uppercase tracking-wider">Population</p>
          <p className="text-white font-semibold text-lg">{fmt(analysis.population)}</p>
          {analysis.data_sources.includes("osm_estimate") && (
            <p className="text-amber-400/60 text-xs">estimated</p>
          )}
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <p className="text-gray-400 text-xs uppercase tracking-wider">Median Income</p>
          <p className="text-white font-semibold text-lg">{fmtMoney(analysis.median_income)}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <p className="text-gray-400 text-xs uppercase tracking-wider">Median Age</p>
          <p className="text-white font-semibold text-lg">
            {analysis.median_age != null ? analysis.median_age.toFixed(1) : "N/A"}
          </p>
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <p className="text-gray-400 text-xs uppercase tracking-wider">Businesses Found</p>
          <p className="text-white font-semibold text-lg">
            {fmt(analysis.osm_business_count)}
            {analysis.census_business_count != null && (
              <span className="text-gray-400 text-xs font-normal ml-1">
                +{fmt(analysis.census_business_count)} census
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Data sources */}
      <p className="text-gray-500 text-xs mb-3">
        Sources: {analysis.data_sources.replace(/,/g, ", ")}
      </p>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => onSaveToWatchlist(analysis)}
          className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all
            bg-white/5 border border-white/10 text-white hover:bg-white/10"
        >
          Save to Watchlist
        </button>
      </div>
    </div>
  );
}
