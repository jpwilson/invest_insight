import { useState } from "react";
import type { ZipInfo } from "../types";

interface ZipCodeSelectorProps {
  zips: ZipInfo[];
  selectedZips: Set<string>;
  onToggle: (zip: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
}

function fmtPop(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
  return String(n);
}

export default function ZipCodeSelector({
  zips,
  selectedZips,
  onToggle,
  onSelectAll,
  onDeselectAll,
}: ZipCodeSelectorProps) {
  const [expanded, setExpanded] = useState(false);

  if (zips.length === 0) return null;

  const totalPop = zips
    .filter((z) => selectedZips.has(z.zip))
    .reduce((sum, z) => sum + (z.population || 0), 0);

  return (
    <div>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between text-left py-2 px-3 rounded-lg
          bg-white/5 hover:bg-white/10 transition"
      >
        <div className="flex items-center gap-2">
          <svg
            className={`w-3 h-3 text-gray-400 transition-transform ${expanded ? "rotate-90" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
          <span className="text-gray-300 text-xs font-medium">
            {selectedZips.size} zip code{selectedZips.size !== 1 ? "s" : ""} selected
          </span>
        </div>
        <span className="text-emerald-400 text-xs font-semibold">
          {totalPop >= 1000 ? `${(totalPop / 1000).toFixed(0)}K` : totalPop} people
        </span>
      </button>

      {expanded && (
        <div className="mt-2 bg-white/5 rounded-lg overflow-hidden">
          {/* Select all / deselect all */}
          <div className="flex justify-between px-3 py-1.5 border-b border-white/5">
            <button
              onClick={onSelectAll}
              className="text-emerald-400 text-xs hover:text-emerald-300 transition"
            >
              Select all
            </button>
            <button
              onClick={onDeselectAll}
              className="text-gray-500 text-xs hover:text-gray-400 transition"
            >
              Deselect all
            </button>
          </div>

          {/* Zip code list */}
          <div className="max-h-48 overflow-y-auto">
            {zips.map((z) => (
              <label
                key={z.zip}
                className="flex items-center gap-2 px-3 py-1.5 hover:bg-white/5 cursor-pointer transition"
              >
                <input
                  type="checkbox"
                  checked={selectedZips.has(z.zip)}
                  onChange={() => onToggle(z.zip)}
                  className="rounded border-gray-600 bg-gray-800 text-emerald-500
                    focus:ring-emerald-500 focus:ring-offset-0 w-3.5 h-3.5"
                />
                <span className="text-white text-xs font-mono flex-1">{z.zip}</span>
                <span className="text-gray-500 text-xs">{fmtPop(z.population)}</span>
                <span className="text-gray-600 text-xs w-12 text-right">
                  {(z.distance_km * 0.621371).toFixed(1)} mi
                </span>
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
