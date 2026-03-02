import { useState, useRef, useEffect } from "react";

interface ComboBoxOption {
  value: string;
  label: string;
}

interface ComboBoxProps {
  options: ComboBoxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function ComboBox({ options, value, onChange, placeholder }: ComboBoxProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedLabel = options.find((o) => o.value === value)?.label || "";

  const filtered = query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Scroll focused item into view
  useEffect(() => {
    if (focusIndex >= 0 && listRef.current) {
      const items = listRef.current.children;
      if (items[focusIndex]) {
        (items[focusIndex] as HTMLElement).scrollIntoView({ block: "nearest" });
      }
    }
  }, [focusIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setFocusIndex((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && focusIndex >= 0 && filtered[focusIndex]) {
      e.preventDefault();
      onChange(filtered[focusIndex].value);
      setQuery("");
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  };

  const select = (val: string) => {
    onChange(val);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        value={open ? query : selectedLabel}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setFocusIndex(-1);
        }}
        onFocus={() => {
          setOpen(true);
          setQuery("");
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-white text-sm
          focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition"
      />
      {/* Dropdown arrow */}
      <svg
        className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"
        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
      </svg>

      {open && filtered.length > 0 && (
        <ul
          ref={listRef}
          className="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-lg bg-gray-900 border border-white/10 shadow-xl"
        >
          {filtered.map((opt, i) => (
            <li
              key={opt.value}
              onClick={() => select(opt.value)}
              className={`px-3 py-2 text-sm cursor-pointer transition
                ${i === focusIndex ? "bg-emerald-500/20 text-emerald-300" : "text-gray-300 hover:bg-white/5"}
                ${opt.value === value ? "text-emerald-400 font-medium" : ""}`}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
      {open && filtered.length === 0 && query && (
        <div className="absolute z-50 mt-1 w-full rounded-lg bg-gray-900 border border-white/10 shadow-xl px-3 py-2 text-gray-500 text-sm">
          No matching business types
        </div>
      )}
    </div>
  );
}
