import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Radio,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Volume2,
  X,
} from "lucide-react";
import {
  TYPE_COLORS,
  TYPE_HERO_THEMES,
  type EvolutionStage,
  type PokemonDetail,
  type PokemonVariety,
} from "../lib/pokeapi";
import type { PokemonBuild } from "../lib/competitive";
import { StatCalculator } from "./StatCalculator";

interface PokemonInspectorProps {
  pokemon: PokemonDetail;
  speciesGenus: string;
  speciesFlavor: string;
  speciesVarieties: PokemonVariety[];
  evolutions: EvolutionStage[];
  loadingEvo: boolean;
  showShiny: boolean;
  onToggleShiny: () => void;
  isSpeaking: boolean;
  onSpeak: () => void;
  onPlayCry: (url: string | null) => void;
  modalTab: "base" | "build";
  onTabChange: (tab: "base" | "build") => void;
  draftBuild: PokemonBuild;
  onBuildChange: (next: PokemonBuild) => void;
  inParty: boolean;
  onToggleParty: () => void;
  onAddToCompare: () => void;
  onSelectPokemonId: (id: number, tab?: "base" | "build") => void;
  onToast: (msg: string) => void;
  onClose?: () => void;
}

function capitalize(str: string): string {
  return str
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

function formatDexNo(id: number): string {
  return id > 10000 ? "FORM" : `#${String(id).padStart(4, "0")}`;
}

function getStatBarColor(value: number): string {
  if (value >= 120) return "bg-sky-500";
  if (value >= 90) return "bg-emerald-500";
  if (value >= 60) return "bg-amber-400";
  return "bg-rose-500";
}

export function PokemonInspector({
  pokemon,
  speciesGenus,
  speciesFlavor,
  speciesVarieties,
  evolutions,
  loadingEvo,
  showShiny,
  onToggleShiny,
  isSpeaking,
  onSpeak,
  onPlayCry,
  modalTab,
  onTabChange,
  draftBuild,
  onBuildChange,
  inParty,
  onToggleParty,
  onAddToCompare,
  onSelectPokemonId,
  onToast,
  onClose,
}: PokemonInspectorProps) {
  const speciesId = pokemon.speciesId ?? pokemon.id;

  return (
    <div className="flex flex-col overflow-hidden rounded-t-3xl border border-[#141416]/12 bg-[#FDFCFA] shadow-xl lg:rounded-2xl lg:shadow-sm">
      {/* Dynamic Type-Themed Specimen Hero */}
      <div
        className={`relative overflow-hidden p-5 ${
          TYPE_HERO_THEMES[pokemon.types[0]] ??
          "bg-gradient-to-br from-stone-100 to-stone-200 text-stone-900"
        }`}
      >
        {/* Subtle Pokéball Watermark */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -bottom-8 h-44 w-44 opacity-[0.11]"
          viewBox="0 0 100 100"
          fill="none"
        >
          <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="8" />
          <line x1="6" y1="50" x2="94" y2="50" stroke="currentColor" strokeWidth="8" />
          <circle cx="50" cy="50" r="14" fill="white" stroke="currentColor" strokeWidth="8" />
        </svg>

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div>
            <span className="font-mono-tech text-xs font-bold tracking-wider opacity-70">
              {formatDexNo(pokemon.id)}
            </span>
            <h2 className="font-display text-2xl font-bold tracking-tight leading-tight">
              {capitalize(pokemon.name)}
            </h2>
            {speciesGenus && (
              <p className="text-xs font-semibold opacity-80">{speciesGenus}</p>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={speciesId <= 1}
              onClick={() => onSelectPokemonId(speciesId - 1, modalTab)}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl bg-white/75 text-[#141416] transition-all active:scale-95 hover:bg-white disabled:opacity-30"
              aria-label="Pokémon sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={speciesId >= 1025}
              onClick={() => onSelectPokemonId(speciesId + 1, modalTab)}
              className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl bg-white/75 text-[#141416] transition-all active:scale-95 hover:bg-white disabled:opacity-30"
              aria-label="Pokémon berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl bg-white/75 text-[#141416] transition-all active:scale-95 hover:bg-white"
                aria-label="Tutup panel detail"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Form Switcher (Normal / Mega / Gigantamax / Hisui / Regional) */}
        {speciesVarieties.length > 1 && (
          <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
            {speciesVarieties.map((v) => {
              const isCurrentForm = v.id === pokemon.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectPokemonId(v.id, modalTab)}
                  className={`min-h-8 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                    isCurrentForm
                      ? "bg-[#141416] text-white shadow-xs"
                      : "bg-white/75 text-[#141416] hover:bg-white"
                  }`}
                >
                  {v.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Artwork & Media Dock */}
        <div className="relative z-10 mt-3 flex flex-col items-center">
          <img
            src={showShiny ? pokemon.shinyArtwork : pokemon.artwork}
            alt={pokemon.name}
            className="h-36 w-36 object-contain drop-shadow-md transition-transform duration-300"
          />

          <div className="mt-2 flex gap-1.5">
            {pokemon.types.map((t) => (
              <span
                key={t}
                className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold capitalize shadow-2xs ${
                  TYPE_COLORS[t] ?? "bg-white/90 text-slate-700"
                }`}
              >
                {t}
              </span>
            ))}
          </div>

          <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl bg-white/80 p-1 backdrop-blur-xs">
            <button
              type="button"
              onClick={onSpeak}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                isSpeaking
                  ? "bg-sky-600 text-white shadow-xs"
                  : "text-[#141416] hover:bg-white"
              }`}
              title="Bacakan entri Pokédex"
            >
              <Radio className="h-3.5 w-3.5" />
              Dex Voice
            </button>
            {pokemon.cryUrl && (
              <button
                type="button"
                onClick={() => onPlayCry(pokemon.cryUrl)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#141416] transition-all active:scale-95 hover:bg-white"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#D92B2B]" />
                Cry
              </button>
            )}
            <button
              type="button"
              onClick={onToggleShiny}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                showShiny
                  ? "bg-amber-400 text-[#141416] shadow-xs"
                  : "text-[#141416]/80 hover:bg-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {showShiny ? "Shiny ON" : "Shiny"}
            </button>
          </div>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 space-y-4">
        {speciesFlavor && (
          <p className="rounded-xl border border-[#141416]/10 bg-[#F5F3EE] px-3.5 py-2.5 text-xs leading-relaxed text-[#141416]/80">
            <strong className="text-[#141416]">Entri Pokédex:</strong> {speciesFlavor}
          </p>
        )}

        {/* Key Measurements */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono-tech">
          <div className="rounded-xl border border-[#141416]/8 bg-[#F5F3EE] p-2.5">
            <p className="font-sans text-[11px] text-[#141416]/55">Tinggi</p>
            <p className="mt-0.5 font-bold text-[#141416]">{pokemon.heightMeters} m</p>
          </div>
          <div className="rounded-xl border border-[#141416]/8 bg-[#F5F3EE] p-2.5">
            <p className="font-sans text-[11px] text-[#141416]/55">Berat</p>
            <p className="mt-0.5 font-bold text-[#141416]">{pokemon.weightKg} kg</p>
          </div>
          <div className="rounded-xl border border-[#141416]/8 bg-[#F5F3EE] p-2.5">
            <p className="font-sans text-[11px] text-[#141416]/55">Total BST</p>
            <p className="mt-0.5 font-bold text-[#D92B2B]">{pokemon.totalStats}</p>
          </div>
        </div>

        {/* Stat Mode Switcher */}
        <div className="grid grid-cols-2 rounded-xl border border-[#141416]/12 bg-[#F5F3EE] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => onTabChange("base")}
            className={`min-h-9 rounded-lg py-1.5 transition-all ${
              modalTab === "base"
                ? "bg-white text-[#141416] shadow-xs"
                : "text-[#141416]/60 hover:text-[#141416]"
            }`}
          >
            Base Stats
          </button>
          <button
            type="button"
            onClick={() => onTabChange("build")}
            className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-lg py-1.5 transition-all ${
              modalTab === "build"
                ? "bg-white text-[#141416] shadow-xs"
                : "text-[#141416]/60 hover:text-[#141416]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#D92B2B]" />
            IV / EV & Gimmick
          </button>
        </div>

        {modalTab === "base" ? (
          <>
            <div className="space-y-2">
              {pokemon.stats.map((s) => (
                <div
                  key={s.name}
                  className="grid grid-cols-[62px_36px_1fr] items-center gap-2 text-xs font-mono-tech"
                >
                  <span className="font-sans font-medium text-[#141416]/65">{s.label}</span>
                  <span className="text-right font-bold text-[#141416]">{s.value}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-[#141416]/8">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${getStatBarColor(s.value)}`}
                      style={{ width: `${Math.min(100, (s.value / 180) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-[#141416]/70">
              <strong className="text-[#141416]">Abilities:</strong>{" "}
              <span className="capitalize">{pokemon.abilities.join(", ")}</span>
            </p>
          </>
        ) : (
          <StatCalculator
            pokemon={pokemon}
            build={draftBuild}
            onChange={onBuildChange}
            onCopySuccess={onToast}
          />
        )}

        {/* Evolution Chain */}
        <div className="border-t border-[#141416]/10 pt-3.5">
          <p className="text-xs font-bold text-[#141416]">Alur Evolusi</p>
          {loadingEvo ? (
            <p className="mt-2 text-xs text-[#141416]/50">Memuat alur evolusi...</p>
          ) : evolutions.length <= 1 ? (
            <p className="mt-1.5 text-xs text-[#141416]/50">Tidak memiliki evolusi lanjutan.</p>
          ) : (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {evolutions.map((stage, idx) => {
                const isCurrent = stage.id === speciesId;
                return (
                  <div key={stage.id} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectPokemonId(stage.id, modalTab)}
                      className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                        isCurrent
                          ? "border-[#141416] bg-[#141416] text-white"
                          : "border-[#141416]/12 bg-[#F5F3EE] text-[#141416] hover:border-[#141416]/35"
                      }`}
                    >
                      <img
                        src={stage.artwork}
                        alt={stage.name}
                        className="h-6 w-6 object-contain"
                      />
                      <span>{capitalize(stage.name)}</span>
                    </button>
                    {idx < evolutions.length - 1 && (
                      <ChevronRight className="h-3.5 w-3.5 text-[#141416]/40" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Thumb-Friendly Action Bar (Solid surface for 60fps scroll) */}
      <div className="sticky bottom-0 z-20 grid grid-cols-2 gap-2 border-t border-[#141416]/10 bg-[#FDFCFA] px-5 py-3">
        <button
          type="button"
          onClick={onToggleParty}
          className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 ${
            inParty
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-[#141416] text-white hover:bg-[#27272A]"
          }`}
        >
          {inParty ? (
            <>
              <Check className="h-4 w-4" /> Di Party
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" /> Masuk Party
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onAddToCompare}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#141416]/15 bg-white text-xs font-bold text-[#141416] transition-all active:scale-95 hover:bg-[#F5F3EE]"
        >
          <Swords className="h-4 w-4 text-[#D92B2B]" />
          Adu Statistik
        </button>
      </div>
    </div>
  );
}
