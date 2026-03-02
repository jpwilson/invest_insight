import { useState, useRef, useEffect, useCallback } from "react";

interface Suggestion {
  display_name: string;
  lat: string;
  lon: string;
}

interface LocationInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  onCoordsResolved?: (lat: number, lng: number) => void;
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";

export default function LocationInput({ value, onChange, onSubmit, onCoordsResolved }: LocationInputProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const fetchSuggestions = useCallback(async (q: string) => {
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    try {
      const params = new URLSearchParams({
        q: q,
        format: "json",
        limit: "5",
        countrycodes: "us",
      });
      const resp = await fetch(`${NOMINATIM_URL}?${params}`, {
        headers: { "User-Agent": "InvestInsight/0.1" },
      });
      if (resp.ok) {
        const data: Suggestion[] = await resp.json();
        setSuggestions(data);
        setOpen(data.length > 0);
      }
    } catch {
      // Silently fail — autocomplete is a nice-to-have
    }
  }, []);

  const handleChange = (text: string) => {
    onChange(text);
    setFocusIndex(-1);
    // Debounce API calls (Nominatim usage policy)
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(text), 400);
  };

  const shortenName = (name: string): string => {
    // "Austin, Travis County, Texas, United States" → "Austin, Texas"
    const parts = name.split(", ");
    if (parts.length <= 2) return name;
    // Keep first part + state (usually second-to-last before "United States")
    const city = parts[0];
    const state = parts.length >= 3 ? parts[parts.length - 2] : parts[1];
    if (state === "United States" || state === "USA") {
      return parts.length >= 4 ? `${city}, ${parts[parts.length - 3]}` : city;
    }
    return `${city}, ${state}`;
  };

  const selectSuggestion = (s: Suggestion) => {
    onChange(shortenName(s.display_name));
    setOpen(false);
    setSuggestions([]);
    // Expose resolved coordinates for zip preview
    const lat = parseFloat(s.lat);
    const lng = parseFloat(s.lon);
    if (!isNaN(lat) && !isNaN(lng)) {
      onCoordsResolved?.(lat, lng);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      if (focusIndex >= 0 && suggestions[focusIndex]) {
        e.preventDefault();
        selectSuggestion(suggestions[focusIndex]);
      } else {
        setOpen(false);
        onSubmit?.();
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
        placeholder="e.g. Austin TX, 90210, Brooklyn"
        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm
          placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition"
      />

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto rounded-lg bg-gray-900 border border-white/10 shadow-xl">
          {suggestions.map((s, i) => (
            <li
              key={`${s.lat}-${s.lon}`}
              onClick={() => selectSuggestion(s)}
              className={`px-3 py-2 text-sm cursor-pointer transition
                ${i === focusIndex ? "bg-emerald-500/20 text-emerald-300" : "text-gray-300 hover:bg-white/5"}`}
            >
              {shortenName(s.display_name)}
              <span className="text-gray-500 text-xs ml-2">
                {s.display_name.split(", ").slice(-2, -1)[0]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
