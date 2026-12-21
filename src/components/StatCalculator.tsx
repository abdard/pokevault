import { Copy, Check, Gem, Zap, Maximize2 } from "lucide-react";
import { useState } from "react";
import type { PokemonDetail } from "../lib/pokeapi";
import {
  COMPETITIVE_PRESETS,
  MAX_EV_PER_STAT,
  MAX_IV,
  MAX_TOTAL_EV,
  NATURES,
  SHOWDOWN_STAT_ABBR,
  TERA_TYPES,
  Z_CRYSTALS,
  calculateFinalStats,
  clampEvChange,
  clampIv,
  formatNatureLabel,
  formatShowdownSet,
  getNatureMultiplier,
  getTotalEvs,
  type PokemonBuild,
  type StatKey,
} from "../lib/competitive";

interface StatCalculatorProps {
  pokemon: PokemonDetail;
  build: PokemonBuild;
  onChange: (next: PokemonBuild) => void;
  onCopySuccess: (message: string) => void;
}

export function StatCalculator({
  pokemon,
  build,
  onChange,
  onCopySuccess,
}: StatCalculatorProps) {
  const [copied, setCopied] = useState(false);

  const finalStats = calculateFinalStats(pokemon, build);
  const totalEvs = getTotalEvs(build.evs);
  const remainingEvs = MAX_TOTAL_EV - totalEvs;
  const maxBar = build.level === 50 ? 250 : 480;

  async function handleCopyShowdown() {
    const text = formatShowdownSet(pokemon, build);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onCopySuccess("Format Pokémon Showdown disalin ke clipboard.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopySuccess("Gagal menyalin otomatis. Coba ulangi di browser.");
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Level & EV Budget Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
          {([50, 100] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onChange({ ...build, level: lvl })}
              className={`min-h-9 rounded-lg px-3 py-1.5 transition-colors ${
                build.level === lvl
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Lv. {lvl}
              {lvl === 50 ? " (VGC)" : ""}
            </button>
          ))}
        </div>

        <span
          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold tabular-stat ${
            remainingEvs === 0
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          EV: {totalEvs}/{MAX_TOTAL_EV} (Sisa {remainingEvs})
        </span>
      </div>

      {/* Nature & Ability */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-slate-500">Nature</span>
          <select
            value={build.nature}
            onChange={(e) => onChange({ ...build, nature: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          >
            {NATURES.map((n) => (
              <option key={n.name} value={n.name}>
                {formatNatureLabel(n)}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-slate-500">Ability</span>
          <select
            value={build.ability || pokemon.abilities[0] || ""}
            onChange={(e) => onChange({ ...build, ability: e.target.value })}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium capitalize text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
          >
            {pokemon.abilities.map((ab) => (
              <option key={ab} value={ab}>
                {ab}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Battle Gimmicks: Terastallize (Crystal), Z-Crystal (Batu Z), Dynamax (HP x2) */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700">
            Battle Gimmick (Tera · Batu Z · Dynamax)
          </span>
          <button
            type="button"
            onClick={() => onChange({ ...build, dynamax: !build.dynamax })}
            className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
              build.dynamax
                ? "bg-rose-600 text-white shadow-xs"
                : "border border-slate-200 bg-white text-slate-700 hover:border-slate-400"
            }`}
          >
            <Maximize2 className="h-3 w-3" />
            {build.dynamax ? "Dynamax ON (HP ×2)" : "Dynamax (HP ×2)"}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Gem className="h-3 w-3 text-sky-600" />
              Tera Crystal (Gen 9)
            </span>
            <select
              value={build.teraType ?? ""}
              onChange={(e) => onChange({ ...build, teraType: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">Tanpa Terastallize</option>
              {TERA_TYPES.map((t) => (
                <option key={t} value={t}>
                  Tera {t}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Zap className="h-3 w-3 text-amber-500" />
              Z-Crystal / Batu Z (Gen 7)
            </span>
            <select
              value={build.zCrystal ?? ""}
              onChange={(e) => onChange({ ...build, zCrystal: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="">Tanpa Batu Z</option>
              {Z_CRYSTALS.map((z) => (
                <option key={z.name} value={z.name}>
                  {z.name} ({z.type})
                </option>
              ))}
            </select>
          </label>
        </div>

        {build.zCrystal && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
            <strong>Z-Move aktif:</strong>{" "}
            {Z_CRYSTALS.find((z) => z.name === build.zCrystal)?.zMove}
          </p>
        )}
      </div>

      {/* Quick Competitive Presets */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold text-slate-500">Preset Cepat (1 Tap)</span>
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
          {COMPETITIVE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.apply(build))}
              className={`min-h-9 shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                preset.id === "reset"
                  ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stat Rows with Final Value + EV Slider/Input + Quick Max/0 Toggle + IV Input */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="grid grid-cols-[40px_34px_1fr_42px_40px_36px] items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          <span>Stat</span>
          <span className="text-right">Final</span>
          <span className="pl-1">EV</span>
          <span className="text-center">Nilai</span>
          <span className="text-center">Cepat</span>
          <span className="text-center">IV</span>
        </div>

        {pokemon.stats.map((s) => {
          const key = s.name as StatKey;
          const mult = getNatureMultiplier(build.nature, key);
          const finalVal = finalStats[key];
          const evVal = build.evs[key] ?? 0;
          const ivVal = build.ivs[key] ?? MAX_IV;
          const isMaxed = evVal >= MAX_EV_PER_STAT;

          return (
            <div key={key} className="space-y-1">
              <div className="grid grid-cols-[40px_34px_1fr_42px_40px_36px] items-center gap-1 text-xs tabular-stat">
                <span className="font-semibold text-slate-700">
                  {SHOWDOWN_STAT_ABBR[key]}
                  {mult > 1 && <span className="ml-0.5 text-emerald-600">+</span>}
                  {mult < 1 && <span className="ml-0.5 text-red-600">-</span>}
                </span>

                <span
                  className={`text-right font-extrabold ${
                    mult > 1
                      ? "text-emerald-700"
                      : mult < 1
                      ? "text-red-600"
                      : "text-slate-900"
                  }`}
                >
                  {finalVal}
                </span>

                <input
                  type="range"
                  min={0}
                  max={MAX_EV_PER_STAT}
                  step={4}
                  value={evVal}
                  aria-label={`EV ${SHOWDOWN_STAT_ABBR[key]}`}
                  onChange={(e) =>
                    onChange({
                      ...build,
                      evs: clampEvChange(build.evs, key, Number(e.target.value)),
                    })
                  }
                  className="h-2 w-full cursor-pointer accent-red-600"
                />

                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_EV_PER_STAT}
                  value={evVal}
                  aria-label={`Angka EV ${SHOWDOWN_STAT_ABBR[key]}`}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) =>
                    onChange({
                      ...build,
                      evs: clampEvChange(build.evs, key, Number(e.target.value)),
                    })
                  }
                  className="h-8 w-full rounded-md border border-slate-200 bg-white px-1 text-center text-[11px] font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...build,
                      evs: clampEvChange(build.evs, key, isMaxed ? 0 : MAX_EV_PER_STAT),
                    })
                  }
                  className={`min-h-8 rounded-md px-1.5 text-[10px] font-bold transition-colors active:scale-95 ${
                    isMaxed
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                  title={isMaxed ? "Reset EV ke 0" : "Isi EV maksimal"}
                >
                  {isMaxed ? "0" : "Max"}
                </button>

                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX_IV}
                  value={ivVal}
                  aria-label={`IV ${SHOWDOWN_STAT_ABBR[key]}`}
                  onFocus={(e) => e.currentTarget.select()}
                  onChange={(e) =>
                    onChange({
                      ...build,
                      ivs: { ...build.ivs, [key]: clampIv(Number(e.target.value)) },
                    })
                  }
                  className="h-8 w-full rounded-md border border-slate-200 bg-white px-1 text-center text-[11px] font-semibold text-slate-700 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="h-1 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full rounded-full transition-all ${
                    mult > 1 ? "bg-emerald-600" : mult < 1 ? "bg-red-500" : "bg-slate-800"
                  }`}
                  style={{ width: `${Math.min(100, (finalVal / maxBar) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Showdown Export Action */}
      <button
        type="button"
        onClick={handleCopyShowdown}
        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600" /> Tersalin (Showdown Format)
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-slate-600" /> Copy Showdown Set
          </>
        )}
      </button>
    </div>
  );
}
