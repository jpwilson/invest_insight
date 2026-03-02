import { useEffect, useState } from "react";
import type { WatchlistResponse } from "../types";
import { listWatchlists, createWatchlist, deleteWatchlist, removeFromWatchlist } from "../api";
import ScoreBadge from "./ScoreBadge";

interface WatchlistDrawerProps {
  open: boolean;
  onClose: () => void;
  refreshKey: number;
}

export default function WatchlistDrawer({ open, onClose, refreshKey }: WatchlistDrawerProps) {
  const [watchlists, setWatchlists] = useState<WatchlistResponse[]>([]);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const load = () => {
    listWatchlists().then((r) => setWatchlists(r.watchlists));
  };

  useEffect(() => {
    if (open) load();
  }, [open, refreshKey]);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    await createWatchlist(newName.trim());
    setNewName("");
    setCreating(false);
    load();
  };

  const handleDeleteWatchlist = async (id: string) => {
    await deleteWatchlist(id);
    load();
  };

  const handleRemoveItem = async (watchlistId: string, itemId: string) => {
    await removeFromWatchlist(watchlistId, itemId);
    load();
  };

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      )}

      {/* Drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-96 glass z-50 shadow-2xl transform transition-transform duration-300 ease-out
          ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-5 border-b border-white/10 flex items-center justify-between">
            <h2 className="text-white font-bold text-lg">Watchlists</h2>
            <button onClick={onClose} className="text-gray-400 hover:text-white transition">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Create new */}
          <div className="p-4 border-b border-white/10">
            <div className="flex gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                placeholder="New watchlist name..."
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm
                  placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <button
                onClick={handleCreate}
                disabled={creating || !newName.trim()}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-500/20 text-emerald-400
                  border border-emerald-500/30 hover:bg-emerald-500/30 transition disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>

          {/* Watchlist items */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {watchlists.length === 0 && (
              <p className="text-gray-500 text-sm text-center mt-8">
                No watchlists yet. Create one above.
              </p>
            )}
            {watchlists.map((wl) => (
              <div key={wl.id} className="bg-white/5 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-white font-semibold text-sm">{wl.name}</h3>
                  <button
                    onClick={() => handleDeleteWatchlist(wl.id)}
                    className="text-gray-500 hover:text-red-400 transition text-xs"
                  >
                    Delete
                  </button>
                </div>
                {wl.description && (
                  <p className="text-gray-400 text-xs mb-2">{wl.description}</p>
                )}
                {wl.items.length === 0 ? (
                  <p className="text-gray-500 text-xs">No items saved yet.</p>
                ) : (
                  <div className="space-y-2">
                    {wl.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between bg-white/5 rounded-lg p-2"
                      >
                        <div className="flex items-center gap-2">
                          <ScoreBadge
                            score={item.analysis.saturation_score}
                            rating={null}
                            size="sm"
                          />
                          <div>
                            <p className="text-white text-xs font-medium">
                              {item.analysis.business_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                            </p>
                            <p className="text-gray-400 text-xs">
                              {item.analysis.location_name}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveItem(wl.id, item.id)}
                          className="text-gray-500 hover:text-red-400 transition"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
