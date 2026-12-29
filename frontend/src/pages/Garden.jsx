import { useState, useEffect, useCallback } from "react";
import { Award, ZoomIn, ZoomOut, Trash2, Sparkles, Lock, Plus } from "lucide-react";
import AppShell from "../components/AppShell";
import BotanicalGardenSVG from "../components/BotanicalGardenSVG";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

export default function Garden() {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [selectedItem, setSelectedItem] = useState(null);
  const [placingSpecies, setPlacingSpecies] = useState(null);

  const loadGarden = useCallback(async () => {
    try {
      const res = await api.get("/garden");
      setPayload(res.data?.data);
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadGarden(); }, [loadGarden]);

  const handleSettings = async (patch) => {
    try {
      await api.put("/garden/settings", patch);
      loadGarden();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCanvasClick = async ({ x, y }) => {
    if (!placingSpecies) { setSelectedItem(null); return; }
    try {
      await api.post("/garden/items", { species: placingSpecies.id, label: placingSpecies.name, x, y });
      toast.success(`Planted ${placingSpecies.name}!`);
      setPlacingSpecies(null);
      loadGarden();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleRemoveItem = async (id) => {
    try {
      await api.delete(`/garden/items/${id}`);
      setSelectedItem(null);
      toast.success("Item removed.");
      loadGarden();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading) return <AppShell title="My Garden"><div className="bp-card h-96 animate-pulse bg-surface-alt" /></AppShell>;

  const garden = payload?.garden;
  const levelInfo = payload?.levelInfo || { level: 1, progressPercent: 0, currentLevelXP: 0, nextLevelXP: 120 };

  return (
    <AppShell
      title={garden?.name || "My Garden"}
      subtitle={`Growth Level ${levelInfo.level} · ${payload?.xpTotal || 0} Total XP · Plants never permanently die`}
    >
      <div className="space-y-6">
        {/* Level Progress Strip */}
        <div className="bp-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-ink flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-growth" /> Level {levelInfo.level}</span>
              <span className="text-ink-muted">{levelInfo.currentLevelXP} / {levelInfo.nextLevelXP} XP to next level</span>
            </div>
            <div className="h-2.5 rounded-full bg-surface-alt overflow-hidden">
              <div className="h-full bg-growth rounded-full transition-all" style={{ width: `${levelInfo.progressPercent}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select value={garden?.theme || "spring"} onChange={(e) => handleSettings({ theme: e.target.value })} className="bp-input py-1.5 px-2.5 text-xs w-auto">
              <option value="spring">Spring</option>
              <option value="summer">Summer</option>
              <option value="autumn">Autumn</option>
              <option value="winter">Winter</option>
            </select>
            <select value={garden?.timeOfDay || "auto"} onChange={(e) => handleSettings({ timeOfDay: e.target.value })} className="bp-input py-1.5 px-2.5 text-xs w-auto">
              <option value="auto">Auto Sky</option>
              <option value="day">Day</option>
              <option value="night">Night</option>
            </select>
            <button onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))} className="bp-btn-secondary p-2" aria-label="Zoom out"><ZoomOut className="w-3.5 h-3.5" /></button>
            <button onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))} className="bp-btn-secondary p-2" aria-label="Zoom in"><ZoomIn className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Canvas */}
          <div className="lg:col-span-2 bp-card p-4 space-y-3">
            {placingSpecies && (
              <div className="p-2.5 rounded-xl bg-growth/15 border border-growth/40 text-xs text-ink flex items-center justify-between">
                <span>Click anywhere inside the garden to place <strong>{placingSpecies.name}</strong>.</span>
                <button onClick={() => setPlacingSpecies(null)} className="underline">Cancel</button>
              </div>
            )}
            <BotanicalGardenSVG
              items={garden?.items || []}
              theme={garden?.theme || "spring"}
              timeOfDay={garden?.timeOfDay || "auto"}
              unlockedAreas={garden?.unlockedAreas || 1}
              zoom={zoom}
              selectedId={selectedItem?._id}
              onSelectItem={(item) => setSelectedItem(item)}
              onCanvasClick={handleCanvasClick}
            />

            {selectedItem && (
              <div className="p-4 rounded-xl bg-surface-alt border border-border flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-ink">{selectedItem.label || selectedItem.species}</h3>
                  <p className="text-xs text-ink-muted capitalize">
                    {selectedItem.species} · Stage {selectedItem.growthStage}/5
                    {selectedItem.skill ? ` · Linked Skill: ${selectedItem.skill.title} (${selectedItem.skill.masteryEstimate}% est.)` : ""}
                  </p>
                </div>
                <button onClick={() => handleRemoveItem(selectedItem._id)} className="bp-btn-secondary py-1.5 px-3 text-xs text-red-500">
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            )}
          </div>

          {/* Species Palette + Achievements + XP Ledger */}
          <div className="space-y-5">
            <div className="bp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-1.5"><Plus className="w-4 h-4 text-growth" /> Botanical Catalog</h2>
              <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {(payload?.speciesCatalog || []).map((sp) => (
                  <button
                    key={sp.id}
                    disabled={!sp.unlocked}
                    onClick={() => setPlacingSpecies(sp)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition ${
                      placingSpecies?.id === sp.id
                        ? "border-growth bg-growth/15"
                        : sp.unlocked
                          ? "border-border bg-surface-alt/50 hover:border-growth/50"
                          : "border-border/50 bg-surface-alt/20 opacity-55 cursor-not-allowed"
                    }`}
                  >
                    <div className="font-semibold text-ink truncate">{sp.name}</div>
                    <div className="text-[10px] text-ink-muted flex items-center gap-1 mt-0.5 capitalize">
                      {!sp.unlocked ? <><Lock className="w-2.5 h-2.5" /> Lvl {sp.unlockLevel}</> : sp.category}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bp-card p-5 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-1.5">
                <Award className="w-4 h-4 text-gold" /> Achievements ({payload?.unlockedCount || 0}/{payload?.totalAchievements || 0})
              </h2>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(payload?.achievements || []).map((a) => (
                  <div key={a.code} className={`p-2.5 rounded-xl border text-xs ${a.unlocked ? "border-growth/40 bg-growth/10" : "border-border bg-surface-alt/40 opacity-65"}`}>
                    <div className="flex justify-between font-semibold text-ink">
                      <span>{a.title}</span>
                      <span className="text-growth">+{a.xpReward} XP</span>
                    </div>
                    <p className="text-[11px] text-ink-muted mt-0.5">{a.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bp-card p-5 space-y-2">
              <h2 className="font-display text-base font-bold">Recent XP Ledger</h2>
              {(payload?.xpHistory || []).length === 0 ? (
                <p className="text-xs text-ink-muted">Complete tasks, focus blocks, revisions, or quizzes to earn server-verified XP.</p>
              ) : payload.xpHistory.slice(0, 6).map((x) => (
                <div key={x._id} className="flex justify-between text-xs py-1.5 border-b border-border/50 last:border-0">
                  <span className="text-ink truncate pr-2">{x.reason}</span>
                  <span className="text-growth font-semibold shrink-0">+{x.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
