import { memo, useEffect, useRef, useState } from "react";
import { Check, Loader2, Plus, Swords } from "lucide-react";
import type { FormCategory, PokemonSummary } from "../lib/pokeapi";

const ROW_HEIGHT = 216;
const GAP = 12;
const OVERSCAN_ROWS = 2;

const FORM_BADGE_LABELS: Record<FormCategory, { label: string; style: string }> = {
  hisui: { label: "HISUI", style: "bg-amber-100 text-amber-900 border-amber-300" },
  mega: { label: "MEGA", style: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300" },
  gmax: { label: "G-MAX", style: "bg-rose-100 text-rose-900 border-rose-300" },
  regional: { label: "REGIONAL", style: "bg-teal-100 text-teal-900 border-teal-300" },
};

function formatDexNo(id: number): string {
  return id > 10000 ? "FORM" : `#${String(id).padStart(4, "0")}`;
}

function capitalize(str: string): string {
  return str
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

interface PokemonCardProps {
  poke: PokemonSummary;
  useHdArt: boolean;
  inParty: boolean;
  inCompare: boolean;
  isSelected: boolean;
  isBusy: boolean;
  onSelect: (id: number) => void;
  onToggleParty: (id: number) => void;
  onCompare: (id: number) => void;
}

const PokemonCard = memo(function PokemonCard({
  poke,
  useHdArt,
  inParty,
  inCompare,
  isSelected,
  isBusy,
  onSelect,
  onToggleParty,
  onCompare,
}: PokemonCardProps) {
  const imgSrc = useHdArt ? poke.artwork : (poke.thumb ?? poke.artwork);
  return (
    <article
      className={`group flex h-[204px] flex-col justify-between rounded-2xl border bg-[#FDFCFA] p-3 ${
        isSelected
          ? "border-[#D92B2B] ring-1 ring-[#D92B2B]"
          : "border-[#141416]/12 hover:border-[#141416]/35"
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(poke.id)}
        className="text-left focus:outline-none"
      >
        <div className="flex items-center justify-between text-[11px]">
          {poke.formCategory && poke.id > 10000 ? (
            <span
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${FORM_BADGE_LABELS[poke.formCategory].style}`}
            >
              {FORM_BADGE_LABELS[poke.formCategory].label}
            </span>
          ) : (
            <span className="font-mono-tech font-bold text-[#141416]/45">
              {formatDexNo(poke.id)}
            </span>
          )}
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D92B2B]" />
          ) : isSelected ? (
            <span className="h-2 w-2 rounded-full bg-[#D92B2B]" />
          ) : null}
        </div>

        <div className="my-2 flex h-22 items-center justify-center overflow-hidden rounded-xl bg-[#F5F3EE] p-1.5">
          <img
            src={imgSrc}
            alt={poke.name}
            width={80}
            height={80}
            loading="lazy"
            decoding="async"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.src !== poke.artwork) {
                img.src = poke.artwork;
              }
            }}
            className={`h-20 w-20 object-contain ${useHdArt ? "" : "scale-115"}`}
          />
        </div>

        <h2 className="font-display truncate text-sm font-bold text-[#141416]">
          {capitalize(poke.name)}
        </h2>
      </button>

      <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-[#141416]/8 pt-2">
        <button
          type="button"
          onClick={() => onToggleParty(poke.id)}
          className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold active:scale-95 ${
            inParty
              ? "bg-emerald-600 text-white"
              : "bg-[#EFECE6] text-[#141416] hover:bg-[#E4E0D8]"
          }`}
        >
          {inParty ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {inParty ? "Di Party" : "Party"}
        </button>
        <button
          type="button"
          onClick={() => onCompare(poke.id)}
          className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-xl px-2 text-xs font-bold active:scale-95 ${
            inCompare
              ? "bg-[#D92B2B] text-white"
              : "border border-[#141416]/12 bg-white text-[#141416]/80 hover:bg-[#F5F3EE]"
          }`}
          title="Bandingkan statistik"
          aria-label={`Bandingkan ${poke.name}`}
        >
          <Swords className="h-3.5 w-3.5" />
          {inCompare ? "Dipilih" : "Adu"}
        </button>
      </div>
    </article>
  );
});

interface VirtualizedPokemonGridProps {
  items: PokemonSummary[];
  useHdArt: boolean;
  partyIds: Set<number>;
  compareIds: Set<number>;
  selectedId: number | null;
  loadingDetailId: number | null;
  onSelect: (id: number) => void;
  onToggleParty: (id: number) => void;
  onCompare: (id: number) => void;
}

function getColumnCount(width: number): number {
  if (width >= 780) return 4;
  if (width >= 520) return 3;
  return 2;
}

export function VirtualizedPokemonGrid({
  items,
  useHdArt,
  partyIds,
  compareIds,
  selectedId,
  loadingDetailId,
  onSelect,
  onToggleParty,
  onCompare,
}: VirtualizedPokemonGridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cols, setCols] = useState(3);
  const [range, setRange] = useState({ startRow: 0, endRow: 8 });

  // Track responsive column count without re-rendering on scroll
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateCols = () => setCols(getColumnCount(el.clientWidth));
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute visible row window on scroll using rAF throttling
  useEffect(() => {
    let rafId = 0;

    const computeRange = () => {
      rafId = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalRows = Math.ceil(items.length / cols);
      const offsetTop = Math.max(0, -rect.top);
      const viewportH = window.innerHeight || 800;

      const startRow = Math.max(0, Math.floor(offsetTop / ROW_HEIGHT) - OVERSCAN_ROWS);
      const endRow = Math.min(
        totalRows,
        Math.ceil((offsetTop + viewportH) / ROW_HEIGHT) + OVERSCAN_ROWS
      );

      setRange((prev) =>
        prev.startRow === startRow && prev.endRow === endRow
          ? prev
          : { startRow, endRow }
      );
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(computeRange);
      }
    };

    computeRange();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items.length, cols]);

  const totalRows = Math.ceil(items.length / cols);
  const totalHeight = Math.max(0, totalRows * ROW_HEIGHT - GAP);
  const startIndex = range.startRow * cols;
  const endIndex = Math.min(items.length, range.endRow * cols);
  const visibleSlice = items.slice(startIndex, endIndex);
  const translateY = range.startRow * ROW_HEIGHT;

  return (
    <div ref={containerRef} style={{ height: `${totalHeight}px`, position: "relative" }}>
      <div
        style={{
          transform: `translate3d(0, ${translateY}px, 0)`,
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${GAP}px`,
          willChange: "transform",
        }}
      >
        {visibleSlice.map((poke) => (
          <PokemonCard
            key={poke.id}
            poke={poke}
            useHdArt={useHdArt}
            inParty={partyIds.has(poke.id)}
            inCompare={compareIds.has(poke.id)}
            isSelected={selectedId === poke.id}
            isBusy={loadingDetailId === poke.id}
            onSelect={onSelect}
            onToggleParty={onToggleParty}
            onCompare={onCompare}
          />
        ))}
      </div>
    </div>
  );
}
