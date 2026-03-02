import type { AnalysisResponse } from "../types";
import ScoreBadge from "./ScoreBadge";

interface ResultsPanelProps {
  analysis: AnalysisResponse;
  onSaveToWatchlist: (analysis: AnalysisResponse) => void;
  onClose: () => void;
}

// National benchmarks per 10K people (mirrors backend saturation.py)
const BENCHMARKS: Record<string, number> = {
  coffee_shop: 3.5, restaurant: 15.0, fast_food: 8.0, hotel: 1.5,
  laundromat: 1.2, gym: 2.0, gas_station: 3.0, grocery: 2.5,
  pharmacy: 2.0, bar: 4.0, bank: 3.0, auto_repair: 3.5,
  hair_salon: 5.0, dentist: 3.0, daycare: 2.0, pet_store: 0.8,
  convenience_store: 4.0, bookstore: 0.5, florist: 0.6, bakery: 1.5,
};

function fmt(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return n.toLocaleString();
}

function fmtMoney(n: number | null | undefined): string {
  if (n == null) return "N/A";
  return "$" + n.toLocaleString();
}

function getInsight(a: AnalysisResponse): { text: string; color: string } | null {
  const count = a.osm_business_count ?? a.census_business_count;
  if (count == null || a.population == null || a.population === 0) return null;

  const density = (count / a.population) * 10_000;
  const benchmark = BENCHMARKS[a.business_type] ?? 2.0;
  const typeName = a.business_type.replace(/_/g, " ");

  const nationalMedian = 75_000;
  const incomeFactor = a.median_income ? a.median_income / nationalMedian : 1.0;
  const adjBenchmark = benchmark * incomeFactor;

  if (density < adjBenchmark * 0.5) {
    const gap = Math.round(adjBenchmark * (a.population / 10_000) - count);
    return {
      text: `This area could support ~${gap > 0 ? gap : 1} more ${typeName} businesses. Current density (${density.toFixed(1)}/10K) is well below the adjusted benchmark (${adjBenchmark.toFixed(1)}/10K).`,
      color: "text-emerald-400",
    };
  } else if (density < adjBenchmark * 0.9) {
    return {
      text: `There's moderate room for new ${typeName} businesses. Density is ${density.toFixed(1)}/10K vs benchmark ${adjBenchmark.toFixed(1)}/10K.`,
      color: "text-emerald-300",
    };
  } else if (density < adjBenchmark * 1.3) {
    return {
      text: `This market is near equilibrium for ${typeName} businesses (${density.toFixed(1)}/10K vs ${adjBenchmark.toFixed(1)}/10K benchmark). Differentiation would be key.`,
      color: "text-amber-400",
    };
  } else {
    return {
      text: `This area is competitive for ${typeName} businesses (${density.toFixed(1)}/10K, ${((density / adjBenchmark) * 100 - 100).toFixed(0)}% above benchmark). Consider nearby areas with less competition.`,
      color: "text-red-400",
    };
  }
}

export default function ResultsPanel({ analysis, onSaveToWatchlist, onClose }: ResultsPanelProps) {
  const insight = getInsight(analysis);
  const zipCount = analysis.zip_count;

  return (
    <div className="glass rounded-2xl shadow-2xl w-80 overflow-y-auto max-h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-start justify-between sticky top-0 glass rounded-t-2xl z-10">
        <div>
          <h2 className="text-white font-bold text-base">
            {analysis.business_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
          </h2>
          <p className="text-gray-400 text-xs">
            {analysis.location_name}
          </p>
          <p className="text-gray-500 text-xs">
            {Math.round(analysis.radius_km * 0.621371)} mi radius
            {zipCount && zipCount > 1 ? ` \u00b7 ${zipCount} zip codes` : ""}
          </p>
        </div>
        <button
          onClick={onClose}
          className="text-gray-500 hover:text-white transition p-0.5"
          title="Collapse results"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Score */}
        <div className="flex justify-center">
          <ScoreBadge score={analysis.saturation_score} rating={analysis.opportunity_rating} />
        </div>

        {/* Score Scale */}
        {analysis.saturation_score != null && (
          <div className="bg-white/5 rounded-xl p-3">
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-red-500 relative">
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-gray-900 shadow"
                  style={{ left: `${Math.min(100, Math.max(0, analysis.saturation_score))}%`, transform: "translate(-50%, -50%)" }}
                />
              </div>
            </div>
            <div className="flex justify-between text-xs mt-1">
              <span className="text-emerald-400">0 Opportunity</span>
              <span className="text-gray-500">50</span>
              <span className="text-red-400">100 Saturated</span>
            </div>
          </div>
        )}

        {/* Insight */}
        {insight && (
          <div className="bg-white/5 rounded-xl p-3 border-l-2 border-current">
            <p className={`text-xs leading-relaxed ${insight.color}`}>
              {insight.text}
            </p>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-white/5 rounded-lg p-2.5">
            <p className="text-gray-400 text-xs uppercase tracking-wider">Population</p>
            <p className="text-white font-semibold">{fmt(analysis.population)}</p>
            {zipCount && zipCount > 1 && (
              <p className="text-gray-500 text-xs">across {zipCount} zips</p>
            )}
            {analysis.data_sources.includes("osm_estimate") && (
              <p className="text-amber-400/60 text-xs">estimated</p>
            )}
          </div>
          <div className="bg-white/5 rounded-lg p-2.5">
            <p className="text-gray-400 text-xs uppercase tracking-wider">Income</p>
            <p className="text-white font-semibold">{fmtMoney(analysis.median_income)}</p>
            {zipCount && zipCount > 1 && (
              <p className="text-gray-500 text-xs">weighted avg</p>
            )}
          </div>
          <div className="bg-white/5 rounded-lg p-2.5">
            <p className="text-gray-400 text-xs uppercase tracking-wider">Median Age</p>
            <p className="text-white font-semibold">
              {analysis.median_age != null ? analysis.median_age.toFixed(1) : "N/A"}
            </p>
          </div>
          <div className="bg-white/5 rounded-lg p-2.5">
            <p className="text-gray-400 text-xs uppercase tracking-wider">Businesses</p>
            <p className="text-white font-semibold">{fmt(analysis.osm_business_count)}</p>
            <p className="text-gray-500 text-xs">in radius</p>
          </div>
        </div>

        {/* Data sources */}
        <p className="text-gray-500 text-xs">
          Sources: {analysis.data_sources.replace(/,/g, ", ")}
        </p>

        {/* Save */}
        <button
          onClick={() => onSaveToWatchlist(analysis)}
          className="w-full py-2.5 rounded-xl text-sm font-medium transition-all
            bg-white/5 border border-white/10 text-white hover:bg-white/10"
        >
          Save to Watchlist
        </button>
      </div>
    </div>
  );
}
