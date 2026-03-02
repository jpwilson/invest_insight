import { useEffect, useState } from "react";
import type { BusinessType, ZipInfo } from "../types";
import { getBusinessTypes } from "../api";
import ComboBox from "./ComboBox";
import LocationInput from "./LocationInput";
import ZipCodeSelector from "./ZipCodeSelector";

interface SidebarProps {
  onAnalyze: (businessType: string, location: string, radiusKm: number, selectedZips: string[]) => void;
  loading: boolean;
  resolvedLocation?: string;
  onRadiusChange?: (radiusKm: number) => void;
  onCoordsResolved?: (lat: number, lng: number) => void;
  nearbyZips: ZipInfo[];
  selectedZips: Set<string>;
  onToggleZip: (zip: string) => void;
  onSelectAllZips: () => void;
  onDeselectAllZips: () => void;
}

export default function Sidebar({
  onAnalyze,
  loading,
  resolvedLocation,
  onRadiusChange,
  onCoordsResolved,
  nearbyZips,
  selectedZips,
  onToggleZip,
  onSelectAllZips,
  onDeselectAllZips,
}: SidebarProps) {
  const [types, setTypes] = useState<BusinessType[]>([]);
  const [selectedType, setSelectedType] = useState("");
  const [location, setLocation] = useState("");
  const [radius, setRadius] = useState(5);

  useEffect(() => {
    getBusinessTypes().then((t) => {
      setTypes(t);
      if (t.length > 0) setSelectedType(t[0].key);
    });
  }, []);

  // Update location input when we get a resolved name back from analysis
  useEffect(() => {
    if (resolvedLocation) {
      setLocation(resolvedLocation);
    }
  }, [resolvedLocation]);

  const canAnalyze = selectedType && location.trim().length >= 2 && !loading;

  const handleSubmit = () => {
    if (canAnalyze) {
      onAnalyze(selectedType, location.trim(), radius, Array.from(selectedZips));
    }
  };

  return (
    <div className="glass rounded-2xl p-5 w-80 flex flex-col gap-4 shadow-2xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center">
          <svg className="w-5 h-5 text-gray-900" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25v1.5M12 9v3.75m3-6v6" />
          </svg>
        </div>
        <div>
          <h1 className="text-white font-bold text-lg leading-tight">Invest Insight</h1>
          <p className="text-gray-400 text-xs">Market Saturation Analyzer</p>
        </div>
      </div>

      <div className="h-px bg-white/10" />

      {/* Business Type — searchable combobox */}
      <div>
        <label className="text-gray-300 text-xs font-medium uppercase tracking-wider mb-1.5 block">
          Business Type
        </label>
        <ComboBox
          options={types.map((t) => ({ value: t.key, label: t.description }))}
          value={selectedType}
          onChange={setSelectedType}
          placeholder="Search business types..."
        />
      </div>

      {/* Location — autocomplete */}
      <div>
        <label className="text-gray-300 text-xs font-medium uppercase tracking-wider mb-1.5 block">
          Location
        </label>
        <LocationInput
          value={location}
          onChange={setLocation}
          onSubmit={handleSubmit}
          onCoordsResolved={onCoordsResolved}
        />
        <p className="text-gray-500 text-xs mt-1">City, town, zip code, or address</p>
      </div>

      {/* Radius — displayed in miles, stored/sent as km */}
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <label className="text-gray-300 text-xs font-medium uppercase tracking-wider">
            Radius
          </label>
          <span className="text-emerald-400 text-xs font-semibold">{Math.round(radius * 0.621371)} mi</span>
        </div>
        <input
          type="range"
          min={1}
          max={30}
          step={1}
          value={radius}
          onChange={(e) => {
            const r = Number(e.target.value);
            setRadius(r);
            onRadiusChange?.(r);
          }}
          className="w-full accent-emerald-500 h-1.5"
        />
        <div className="flex justify-between text-gray-500 text-xs mt-0.5">
          <span>1 mi</span>
          <span>19 mi</span>
        </div>
      </div>

      {/* Zip Code Selector */}
      <ZipCodeSelector
        zips={nearbyZips}
        selectedZips={selectedZips}
        onToggle={onToggleZip}
        onSelectAll={onSelectAllZips}
        onDeselectAll={onDeselectAllZips}
      />

      {/* Analyze Button */}
      <button
        onClick={handleSubmit}
        disabled={!canAnalyze}
        className="w-full py-3 rounded-xl font-semibold text-sm transition-all duration-200
          bg-gradient-to-r from-emerald-500 to-cyan-500 text-white shadow-lg shadow-emerald-500/25
          hover:shadow-emerald-500/40 hover:scale-[1.02] active:scale-[0.98]
          disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-emerald-500/25"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analyzing...
          </span>
        ) : selectedZips.size > 1 ? (
          `Analyze ${selectedZips.size} Zip Codes`
        ) : (
          "Analyze Market"
        )}
      </button>
    </div>
  );
}
