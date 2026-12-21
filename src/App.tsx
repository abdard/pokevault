import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Swords,
  Users,
  Sparkles,
  Plus,
  Trash2,
  X,
  Check,
  Loader2,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  ArrowUp,
  RotateCcw,
  SlidersHorizontal,
  Copy,
  Radio,
} from "lucide-react";
import {
  GENERATIONS,
  SPECIAL_MODES,
  TYPE_COLORS,
  TYPE_HERO_THEMES,
  fetchAllPokemonIndex,
  fetchTypeMemberIds,
  fetchPokemonDetail,
  fetchSpeciesInfo,
  type FormCategory,
  type PokemonSummary,
  type PokemonDetail,
  type EvolutionStage,
  type PokemonVariety,
} from "./lib/pokeapi";
import { analyzePartyBalance } from "./lib/type-chart";
import {
  createDefaultBuild,
  formatShowdownTeam,
  summarizeEvs,
  type PartyMember,
  type PokemonBuild,
} from "./lib/competitive";
import { StatCalculator } from "./components/StatCalculator";

const PARTY_STORAGE_KEY = "pokevault_party_v1";
const INITIAL_VISIBLE = 24;
const SCROLL_STEP = 24;

const FILTER_TYPES = [
  "all",
  "fire",
  "water",
  "grass",
  "electric",
  "psychic",
  "dragon",
  "ghost",
  "dark",
  "fairy",
  "steel",
  "fighting",
  "normal",
];

const TYPE_DOT_COLORS: Record<string, string> = {
  fire: "bg-orange-500",
  water: "bg-sky-500",
  grass: "bg-emerald-500",
  electric: "bg-amber-400",
  psychic: "bg-pink-500",
  dragon: "bg-indigo-500",
  ghost: "bg-violet-500",
  dark: "bg-slate-700",
  fairy: "bg-rose-400",
  steel: "bg-zinc-400",
  fighting: "bg-red-600",
  normal: "bg-neutral-400",
};

const FORM_BADGE_LABELS: Record<FormCategory, { label: string; style: string }> = {
  hisui: { label: "HISUI", style: "bg-amber-100 text-amber-900 border-amber-200" },
  mega: { label: "MEGA", style: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200" },
  gmax: { label: "G-MAX", style: "bg-rose-100 text-rose-900 border-rose-200" },
  regional: { label: "REGIONAL", style: "bg-teal-100 text-teal-900 border-teal-200" },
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

function getStatBarColor(value: number): string {
  if (value >= 120) return "bg-sky-500";
  if (value >= 90) return "bg-emerald-500";
  if (value >= 60) return "bg-amber-400";
  return "bg-rose-500";
}

export default function App() {
  const [allPokemon, setAllPokemon] = useState<PokemonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [selectedGenId, setSelectedGenId] = useState<number>(0);
  const [selectedSpecialMode, setSelectedSpecialMode] = useState<FormCategory | null>(null);
  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [typeMemberIds, setTypeMemberIds] = useState<Set<number> | null>(null);
  const [loadingType, setLoadingType] = useState(false);

  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  const [activePokemon, setActivePokemon] = useState<PokemonDetail | null>(null);
  const [modalTab, setModalTab] = useState<"base" | "build">("base");
  const [draftBuild, setDraftBuild] = useState<PokemonBuild>(() => createDefaultBuild());
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);
  const [showShiny, setShowShiny] = useState(false);
  const [speciesGenus, setSpeciesGenus] = useState("");
  const [speciesFlavor, setSpeciesFlavor] = useState("");
  const [speciesVarieties, setSpeciesVarieties] = useState<PokemonVariety[]>([]);
  const [evolutions, setEvolutions] = useState<EvolutionStage[]>([]);
  const [loadingEvo, setLoadingEvo] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const [party, setParty] = useState<PartyMember[]>(() => {
    try {
      const raw = localStorage.getItem(PARTY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PartyMember[]) : [];
    } catch {
      return [];
    }
  });
  const [showPartyModal, setShowPartyModal] = useState(false);

  const [compareSlots, setCompareSlots] = useState<PokemonDetail[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Load all 1,025 Pokémon index in 1 lightweight request
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const index = await fetchAllPokemonIndex();
        if (active) setAllPokemon(index);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat PokéAPI");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  // Lock background page scroll whenever a modal is open
  useEffect(() => {
    const anyModalOpen = Boolean(activePokemon || showPartyModal || showCompareModal);
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [activePokemon, showPartyModal, showCompareModal]);

  // Load type membership when element filter changes
  useEffect(() => {
    if (selectedType === "all") {
      setTypeMemberIds(null);
      return;
    }
    let active = true;
    setLoadingType(true);
    fetchTypeMemberIds(selectedType)
      .then((ids) => {
        if (active) setTypeMemberIds(ids);
      })
      .finally(() => {
        if (active) setLoadingType(false);
      });
    return () => {
      active = false;
    };
  }, [selectedType]);

  // Persist party
  useEffect(() => {
    try {
      localStorage.setItem(PARTY_STORAGE_KEY, JSON.stringify(party));
    } catch {
      // Ignore storage quota issues
    }
  }, [party]);

  // Load species metadata (genus, flavor text, evolution chain) when detail modal opens
  useEffect(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);

    if (!activePokemon) {
      setSpeciesGenus("");
      setSpeciesFlavor("");
      setSpeciesVarieties([]);
      setEvolutions([]);
      return;
    }
    let mounted = true;
    setLoadingEvo(true);
    fetchSpeciesInfo(activePokemon.speciesId ?? activePokemon.id)
      .then((info) => {
        if (mounted) {
          setSpeciesGenus(info.genus);
          setSpeciesFlavor(info.flavorText);
          setSpeciesVarieties(info.varieties);
          setEvolutions(info.evolutions);
        }
      })
      .catch(() => {
        if (mounted) {
          setSpeciesGenus("");
          setSpeciesFlavor("");
          setSpeciesVarieties([]);
          setEvolutions([]);
        }
      })
      .finally(() => {
        if (mounted) setLoadingEvo(false);
      });
    return () => {
      mounted = false;
    };
  }, [activePokemon]);

  // Keyboard shortcuts: Esc closes modals, '/' focuses search bar
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setActivePokemon(null);
        setShowPartyModal(false);
        setShowCompareModal(false);
        return;
      }
      if (e.key === "/" && !activePokemon && !showPartyModal && !showCompareModal) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePokemon, showPartyModal, showCompareModal]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Track scroll for Back to Top button
  useEffect(() => {
    function onScroll() {
      setShowBackToTop(window.scrollY > 600);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const currentGen = GENERATIONS.find((g) => g.id === selectedGenId) ?? GENERATIONS[0];

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPokemon.filter((p) => {
      if (selectedSpecialMode) {
        if (p.formCategory !== selectedSpecialMode) return false;
      } else if (selectedGenId === 0) {
        // On "Semua", show National Dex 1-1025 by default, or include special forms when searching
        if (!q && p.id > 1025) return false;
      } else {
        if (p.id < currentGen.start || p.id > currentGen.end) return false;
      }
      if (typeMemberIds && !typeMemberIds.has(p.id)) return false;
      if (q && !p.name.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
      return true;
    });
  }, [allPokemon, currentGen, selectedGenId, selectedSpecialMode, typeMemberIds, query]);

  // Reset visible window when filters change
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
  }, [selectedGenId, selectedSpecialMode, selectedType, query]);

  // Automatic infinite scroll — keeps DOM lean (~1,200 nodes) while revealing all 1,025 seamlessly
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleCount >= filteredList.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(prev + SCROLL_STEP, filteredList.length));
        }
      },
      { rootMargin: "400px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, filteredList.length]);

  const displayedList = useMemo(
    () => filteredList.slice(0, visibleCount),
    [filteredList, visibleCount]
  );

  const hasActiveFilter =
    selectedGenId !== 0 ||
    selectedSpecialMode !== null ||
    selectedType !== "all" ||
    query.trim() !== "";

  async function openDetail(id: number, initialTab: "base" | "build" = "base") {
    setLoadingDetailId(id);
    setError(null);
    try {
      const detail = await fetchPokemonDetail(id);
      const savedMember = party.find((p) => p.id === detail.id);
      setActivePokemon(detail);
      setModalTab(initialTab);
      setDraftBuild(savedMember?.build ?? createDefaultBuild(detail.abilities[0] ?? ""));
      setShowShiny(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail Pokémon");
    } finally {
      setLoadingDetailId(null);
    }
  }

  function handleBuildChange(nextBuild: PokemonBuild) {
    setDraftBuild(nextBuild);
    if (!activePokemon) return;
    setParty((prev) =>
      prev.map((member) =>
        member.id === activePokemon.id ? { ...member, build: nextBuild } : member
      )
    );
  }

  async function togglePartyById(id: number) {
    const existing = party.find((p) => p.id === id);
    if (existing) {
      setParty((prev) => prev.filter((p) => p.id !== id));
      setToast(`${capitalize(existing.name)} dihapus dari Party.`);
      return;
    }
    if (party.length >= 6) {
      setToast("Party sudah penuh (6/6). Hapus 1 Pokémon dulu.");
      return;
    }
    setLoadingDetailId(id);
    try {
      const detail = await fetchPokemonDetail(id);
      const memberBuild =
        activePokemon?.id === detail.id
          ? draftBuild
          : createDefaultBuild(detail.abilities[0] ?? "");
      setParty((prev) =>
        prev.some((p) => p.id === detail.id) || prev.length >= 6
          ? prev
          : [...prev, { ...detail, build: memberBuild }]
      );
      setToast(`${capitalize(detail.name)} masuk ke Party (${party.length + 1}/6).`);
    } finally {
      setLoadingDetailId(null);
    }
  }

  async function addToCompareById(id: number) {
    if (compareSlots.some((p) => p.id === id)) {
      setShowCompareModal(true);
      return;
    }
    setLoadingDetailId(id);
    try {
      const detail = await fetchPokemonDetail(id);
      setCompareSlots((prev) => {
        if (prev.some((p) => p.id === detail.id)) return prev;
        const next = prev.length >= 2 ? [prev[1], detail] : [...prev, detail];
        if (next.length === 2) {
          setShowCompareModal(true);
        } else {
          setToast(`${capitalize(detail.name)} dipilih. Pilih 1 Pokémon lagi untuk diadu.`);
        }
        return next;
      });
    } finally {
      setLoadingDetailId(null);
    }
  }

  function playCry(url: string | null) {
    if (!url) return;
    setIsSpeaking(true);
    const audio = new Audio(url);
    audio.volume = 0.45;
    audio.onended = () => setIsSpeaking(false);
    audio.onerror = () => setIsSpeaking(false);
    audio.play().catch(() => {
      setIsSpeaking(false);
      setToast("Browser memblokir audio otomatis.");
    });
  }

  function speakDexEntry() {
    if (!activePokemon) return;
    if (!("speechSynthesis" in window)) {
      setToast("Browser ini belum mendukung fitur suara Pokédex.");
      return;
    }
    window.speechSynthesis.cancel();
    const parts = [capitalize(activePokemon.name)];
    if (speciesGenus) parts.push(`the ${speciesGenus}.`);
    if (speciesFlavor) parts.push(speciesFlavor);
    const utter = new SpeechSynthesisUtterance(parts.join(", "));
    utter.lang = "en-US";
    utter.rate = 1.02;
    utter.onstart = () => setIsSpeaking(true);
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  async function copyShowdownTeam() {
    if (party.length === 0) return;
    try {
      await navigator.clipboard.writeText(formatShowdownTeam(party));
      setToast(`Tim (${party.length} Pokémon) disalin ke format Showdown.`);
    } catch {
      setToast("Gagal menyalin otomatis. Coba ulangi di browser.");
    }
  }

  const partyTotalBst = party.reduce((s, p) => s + p.totalStats, 0);
  const partyBalance = useMemo(() => analyzePartyBalance(party), [party]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827]">
      {/* Pokédex Hardware Header (Modern Rotom-Classic Hybrid) */}
      <header className="sticky top-0 z-30 border-b border-red-700 bg-[#DC2626] text-white shadow-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-sky-300 via-sky-500 to-blue-700 shadow-inner ${
                  isSpeaking ? "lens-speaking" : ""
                }`}
              >
                <span className="h-2.5 w-2.5 -translate-x-0.5 -translate-y-0.5 rounded-full bg-white/80" />
              </div>
              <div className="hidden items-center gap-1 self-start pt-0.5 sm:flex">
                <span className="h-2 w-2 rounded-full border border-red-950/30 bg-rose-300" />
                <span className="h-2 w-2 rounded-full border border-amber-950/30 bg-amber-300" />
                <span className="h-2 w-2 rounded-full border border-emerald-950/30 bg-emerald-300" />
              </div>
            </div>
            <div>
              <span className="block text-base font-extrabold tracking-tight leading-none text-white sm:text-lg">
                PokéVault
              </span>
              <span className="hidden text-[11px] font-medium text-red-100/90 sm:block">
                National Pokédex · Gen 1–9
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25 sm:px-3"
            >
              <Swords className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Compare</span> ({compareSlots.length}/2)
            </button>
            <button
              type="button"
              onClick={() => setShowPartyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-950 sm:px-3.5"
            >
              <Users className="h-3.5 w-3.5" />
              Party ({party.length}/6)
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification (Positioned cleanly above mobile bottom dock) */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg sm:bottom-6">
          {toast}
        </div>
      )}

      {/* Back to Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed right-4 bottom-20 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-md transition-transform active:scale-95 hover:bg-slate-50 sm:bottom-6"
          aria-label="Kembali ke atas"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Thumb-Friendly Mobile Bottom Dock */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed right-3 bottom-3 left-3 z-30 flex items-center justify-around gap-1.5 rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur sm:hidden"
      >
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            setTimeout(() => searchInputRef.current?.focus(), 250);
          }}
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-slate-700 active:scale-95 hover:bg-slate-100"
        >
          <Search className="h-4 w-4 text-slate-500" />
          Cari
        </button>
        <button
          type="button"
          onClick={() => setShowCompareModal(true)}
          className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold active:scale-95 ${
            compareSlots.length > 0
              ? "bg-red-50 text-red-700"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <Swords className="h-4 w-4 text-red-600" />
          Adu ({compareSlots.length}/2)
        </button>
        <button
          type="button"
          onClick={() => setShowPartyModal(true)}
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-2 text-xs font-semibold text-white active:scale-95"
        >
          <Users className="h-4 w-4" />
          Party ({party.length}/6)
        </button>
      </nav>

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 sm:px-6 sm:py-7 space-y-5">
        {/* Compact Multi-Device Filter Panel (Single-Row Horizontal Scroll on Mobile!) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline justify-between gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                National Pokédex
              </h1>
              <span className="text-xs font-semibold text-slate-500 tabular-stat">
                {filteredList.length} Pokémon
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama atau nomor (mis. pikachu, 150)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-10 pl-9 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className="absolute top-2 right-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Hapus pencarian"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute top-2 right-2.5 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-400 sm:inline-block">
                    /
                  </kbd>
                )}
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGenId(0);
                    setSelectedSpecialMode(null);
                    setSelectedType("all");
                    setQuery("");
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  title="Reset semua filter"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Generation Strip — Labeled & thumb-friendly */}
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">Generasi</span>
            <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {GENERATIONS.map((gen) => {
                const active = selectedSpecialMode === null && gen.id === selectedGenId;
                return (
                  <button
                    key={gen.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpecialMode(null);
                      setSelectedGenId(gen.id);
                    }}
                    className={`min-h-9 shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                      active
                        ? "border-red-600 bg-red-600 text-white shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    {gen.label}
                    {gen.id !== 0 && (
                      <span className={`ml-1 font-normal ${active ? "text-white/85" : "text-slate-400"}`}>
                        · {gen.region}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Special Modes & Forms Strip (Hisui, Mega/Primal, Gigantamax, Regional) */}
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400">
              Mode & Form Khusus (Hisui · Mega · Gigantamax · Regional)
            </span>
            <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {SPECIAL_MODES.map((mode) => {
                const active = selectedSpecialMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      setSelectedSpecialMode((prev) => (prev === mode.id ? null : mode.id))
                    }
                    className={`min-h-9 shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    {mode.label}
                    <span className={`ml-1 font-normal ${active ? "text-white/75" : "text-slate-400"}`}>
                      · {mode.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Element Filter Strip — Color-coded dots for instant visual scanning */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400">Elemen</span>
              {loadingType && <Loader2 className="h-3 w-3 animate-spin text-slate-400" />}
            </div>
            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
              {FILTER_TYPES.map((t) => {
                const active = selectedType === t;
                const dotColor = TYPE_DOT_COLORS[t];
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedType(t)}
                    className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize transition-all active:scale-95 ${
                      active
                        ? t === "all"
                          ? "border-slate-900 bg-slate-900 text-white"
                          : `${TYPE_COLORS[t] ?? "bg-slate-900 text-white"} ring-1 ring-slate-900/20`
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {dotColor && (
                      <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                    )}
                    {t === "all" ? "Semua" : t}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        )}

        {/* Progressive National Dex Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" aria-busy="true">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 animate-pulse"
              >
                <div className="h-3 w-12 rounded bg-slate-200" />
                <div className="h-24 rounded-xl bg-slate-100" />
                <div className="h-4 w-24 rounded bg-slate-200" />
                <div className="h-7 rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filteredList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            Tidak ada Pokémon yang cocok dengan kombinasi filter saat ini.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {displayedList.map((poke) => {
                const inParty = party.some((p) => p.id === poke.id);
                const inCompare = compareSlots.some((p) => p.id === poke.id);
                const isBusy = loadingDetailId === poke.id;

                return (
                  <article
                    key={poke.id}
                    className="poke-card group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 transition-all hover:border-red-300 hover:shadow-sm"
                  >
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-4 -bottom-4 h-24 w-24 text-slate-900 opacity-0 transition-opacity duration-200 group-hover:opacity-[0.045]"
                      viewBox="0 0 100 100"
                      fill="none"
                    >
                      <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="8" />
                      <line x1="6" y1="50" x2="94" y2="50" stroke="currentColor" strokeWidth="8" />
                      <circle cx="50" cy="50" r="14" stroke="currentColor" strokeWidth="8" />
                    </svg>

                    <button
                      type="button"
                      onClick={() => openDetail(poke.id)}
                      className="relative z-10 text-left focus:outline-none"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-stat">
                        {poke.formCategory && poke.id > 10000 ? (
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${FORM_BADGE_LABELS[poke.formCategory].style}`}
                          >
                            {FORM_BADGE_LABELS[poke.formCategory].label}
                          </span>
                        ) : (
                          <span className="font-mono font-semibold">{formatDexNo(poke.id)}</span>
                        )}
                        {isBusy && <Loader2 className="h-3 w-3 animate-spin text-red-600" />}
                      </div>

                      <div className="my-2 flex h-24 items-center justify-center rounded-xl bg-slate-50 p-2">
                        <img
                          src={poke.artwork}
                          alt={poke.name}
                          width={80}
                          height={80}
                          loading="lazy"
                          decoding="async"
                          className="h-20 w-20 object-contain transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105"
                        />
                      </div>

                      <h2 className="truncate text-sm font-bold text-slate-900">
                        {capitalize(poke.name)}
                      </h2>
                    </button>

                    <div className="relative z-10 mt-3 grid grid-cols-2 gap-1.5 border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => togglePartyById(poke.id)}
                        className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition-all active:scale-95 ${
                          inParty
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                        }`}
                      >
                        {inParty ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        {inParty ? "Di Party" : "Party"}
                      </button>
                      <button
                        type="button"
                        onClick={() => addToCompareById(poke.id)}
                        className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold transition-all active:scale-95 ${
                          inCompare
                            ? "bg-red-600 text-white shadow-2xs"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
              })}
            </div>

            {/* Automatic Infinite Scroll Sentinel */}
            {visibleCount < filteredList.length && (
              <div ref={sentinelRef} className="flex justify-center py-6 text-xs text-slate-400">
                Menampilkan {displayedList.length} dari {filteredList.length} Pokémon...
              </div>
            )}
          </>
        )}
      </main>

      {/* Detail Modal (Dynamic Type-Themed Hero + Anime Dex Entry & Voice + IV/EV Calculator) */}
      {activePokemon && (
        <div
          onClick={() => setActivePokemon(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl"
          >
            {/* Dynamic Type-Themed Hero */}
            <div
              className={`relative overflow-hidden p-5 ${
                TYPE_HERO_THEMES[activePokemon.types[0]] ??
                "bg-gradient-to-br from-slate-100 to-slate-200 text-slate-900"
              }`}
            >
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -bottom-6 h-40 w-40 opacity-[0.12]"
                viewBox="0 0 100 100"
                fill="none"
              >
                <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="8" />
                <line x1="6" y1="50" x2="94" y2="50" stroke="currentColor" strokeWidth="8" />
                <circle cx="50" cy="50" r="14" fill="white" stroke="currentColor" strokeWidth="8" />
              </svg>

              <div className="relative z-10 flex items-start justify-between">
                <div>
                  <span className="font-mono text-xs font-bold opacity-75">
                    {formatDexNo(activePokemon.id)}
                  </span>
                  <h2 className="text-xl font-extrabold tracking-tight">
                    {capitalize(activePokemon.name)}
                  </h2>
                  {speciesGenus && (
                    <p className="text-xs font-semibold opacity-80">{speciesGenus}</p>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={(activePokemon.speciesId ?? activePokemon.id) <= 1}
                    onClick={() => openDetail((activePokemon.speciesId ?? activePokemon.id) - 1)}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-white/65 text-slate-800 hover:bg-white disabled:opacity-30"
                    aria-label="Pokémon sebelumnya"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={(activePokemon.speciesId ?? activePokemon.id) >= 1025}
                    onClick={() => openDetail((activePokemon.speciesId ?? activePokemon.id) + 1)}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-white/65 text-slate-800 hover:bg-white disabled:opacity-30"
                    aria-label="Pokémon berikutnya"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePokemon(null)}
                    className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg bg-white/65 text-slate-800 hover:bg-white"
                    aria-label="Tutup modal"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Alternate Form Switcher (Normal / Mega / Gigantamax / Hisui / Regional) */}
              {speciesVarieties.length > 1 && (
                <div className="relative z-10 mt-3 flex flex-wrap gap-1.5">
                  {speciesVarieties.map((v) => {
                    const isCurrentForm = v.id === activePokemon.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => openDetail(v.id, modalTab)}
                        className={`min-h-8 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                          isCurrentForm
                            ? "bg-slate-900 text-white shadow-xs"
                            : "bg-white/75 text-slate-800 hover:bg-white"
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="relative z-10 mt-2 flex flex-col items-center">
                <img
                  src={showShiny ? activePokemon.shinyArtwork : activePokemon.artwork}
                  alt={activePokemon.name}
                  className="h-36 w-36 object-contain drop-shadow-sm"
                />

                <div className="mt-2 flex gap-1.5">
                  {activePokemon.types.map((t) => (
                    <span
                      key={t}
                      className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold capitalize shadow-2xs ${
                        TYPE_COLORS[t] ?? "bg-white/90 text-slate-700"
                      }`}
                    >
                      {t}
                    </span>
                  ))}
                </div>

                {/* Unified Media Action Dock below artwork */}
                <div className="mt-3 inline-flex flex-wrap items-center justify-center gap-1 rounded-xl bg-white/75 p-1 backdrop-blur-xs">
                  <button
                    type="button"
                    onClick={speakDexEntry}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                      isSpeaking
                        ? "bg-sky-600 text-white shadow-xs"
                        : "text-slate-800 hover:bg-white"
                    }`}
                    title="Bacakan entri Pokédex seperti di anime"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    Dex Voice
                  </button>
                  {activePokemon.cryUrl && (
                    <button
                      type="button"
                      onClick={() => playCry(activePokemon.cryUrl)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-800 transition-all active:scale-95 hover:bg-white"
                      title="Putar suara Cry Pokémon"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-red-600" />
                      Cry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowShiny((v) => !v)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                      showShiny
                        ? "bg-amber-400 text-slate-950 shadow-xs"
                        : "text-slate-700 hover:bg-white"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {showShiny ? "Shiny ON" : "Shiny"}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Anime Pokédex Entry (Flavor Text) */}
              {speciesFlavor && (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
                  <strong className="text-slate-900">Entri Pokédex:</strong> {speciesFlavor}
                </p>
              )}

            {/* Quick In-Modal Actions moved to sticky footer for thumb reach */}

            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-stat">
              <div className="rounded-xl bg-slate-50 p-2.5">
                <p className="text-slate-400">Tinggi</p>
                <p className="mt-0.5 font-bold text-slate-900">{activePokemon.heightMeters} m</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <p className="text-slate-400">Berat</p>
                <p className="mt-0.5 font-bold text-slate-900">{activePokemon.weightKg} kg</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-2.5">
                <p className="text-slate-400">Total BST</p>
                <p className="mt-0.5 font-bold text-red-600">{activePokemon.totalStats}</p>
              </div>
            </div>

            {/* Stat Mode Switcher: Base Stats vs Competitive IV/EV Calculator */}
            <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalTab("base")}
                className={`min-h-9 rounded-lg py-1.5 transition-colors ${
                  modalTab === "base"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Base Stats
              </button>
              <button
                type="button"
                onClick={() => setModalTab("build")}
                className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-lg py-1.5 transition-colors ${
                  modalTab === "build"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-red-600" />
                IV / EV Build
              </button>
            </div>

            {modalTab === "base" ? (
              <>
                <div className="space-y-2">
                  {activePokemon.stats.map((s) => (
                    <div
                      key={s.name}
                      className="grid grid-cols-[64px_36px_1fr] items-center gap-2 text-xs tabular-stat"
                    >
                      <span className="font-medium text-slate-500">{s.label}</span>
                      <span className="text-right font-bold text-slate-900">{s.value}</span>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${getStatBarColor(s.value)}`}
                          style={{ width: `${Math.min(100, (s.value / 180) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500">
                  <strong className="text-slate-700">Abilities:</strong>{" "}
                  <span className="capitalize">{activePokemon.abilities.join(", ")}</span>
                </p>
              </>
            ) : (
              <StatCalculator
                pokemon={activePokemon}
                build={draftBuild}
                onChange={handleBuildChange}
                onCopySuccess={(msg) => setToast(msg)}
              />
            )}

            {/* Evolution Chain Viewer */}
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-bold text-slate-700">Alur Evolusi</p>
              {loadingEvo ? (
                <p className="mt-2 text-xs text-slate-400">Memuat alur evolusi...</p>
              ) : evolutions.length <= 1 ? (
                <p className="mt-1.5 text-xs text-slate-400">Tidak memiliki evolusi lanjutan.</p>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {evolutions.map((stage, idx) => {
                    const isCurrent = stage.id === activePokemon.id;
                    return (
                      <div key={stage.id} className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(stage.id)}
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            isCurrent
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400"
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
                          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </div>

            {/* Sticky Bottom Action Bar in Detail Modal */}
            <div className="sticky bottom-0 z-20 grid grid-cols-2 gap-2 border-t border-slate-200 bg-white/95 px-5 py-3 backdrop-blur">
              <button
                type="button"
                onClick={() => togglePartyById(activePokemon.id)}
                className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all active:scale-95 ${
                  party.some((p) => p.id === activePokemon.id)
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-900 text-white hover:bg-slate-800"
                }`}
              >
                {party.some((p) => p.id === activePokemon.id) ? (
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
                onClick={() => addToCompareById(activePokemon.id)}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 transition-all active:scale-95 hover:bg-slate-50"
              >
                <Swords className="h-4 w-4 text-red-600" />
                Adu Statistik
              </button>
            </div>
          </div>
        </div>
      )}

      {/* My Party Modal */}
      {showPartyModal && (
        <div
          onClick={() => setShowPartyModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  My Party ({party.length}/6)
                </h2>
                <p className="text-xs text-slate-500 tabular-stat">
                  Total Power tim (BST): <strong>{partyTotalBst}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPartyModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {party.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                Belum ada Pokémon di Party. Klik tombol <strong>+ Party</strong> pada kartu Pokémon untuk menyusun timmu!
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {party.map((p) => {
                    const memberBuild = p.build ?? createDefaultBuild(p.abilities[0] ?? "");
                    return (
                      <div
                        key={p.id}
                        className="relative flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center"
                      >
                        <button
                          type="button"
                          onClick={() => togglePartyById(p.id)}
                          className="absolute top-2 right-2 text-slate-400 hover:text-red-600"
                          aria-label={`Hapus ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <img src={p.artwork} alt={p.name} className="h-14 w-14 object-contain" />
                        <p className="mt-1 text-xs font-bold text-slate-900">{capitalize(p.name)}</p>
                        <p className="text-[10px] font-semibold text-slate-600 tabular-stat">
                          Lv.{memberBuild.level} · {memberBuild.nature}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-slate-400 tabular-stat">
                          {summarizeEvs(memberBuild.evs)}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowPartyModal(false);
                            openDetail(p.id, "build");
                          }}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-slate-400"
                        >
                          <SlidersHorizontal className="h-3 w-3 text-red-600" />
                          Edit IV/EV
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={copyShowdownTeam}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Showdown Team ({party.length} Pokémon)
                </button>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Kelemahan Elemen Tim
                    </p>
                    {partyBalance.weaknesses.length === 0 ? (
                      <p className="mt-1 text-xs text-slate-500">
                        Belum ada kelemahan ganda yang menonjol.
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {partyBalance.weaknesses.map((w) => (
                          <span
                            key={w.type}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              TYPE_COLORS[w.type] ?? "bg-white text-slate-700 border-slate-200"
                            }`}
                          >
                            {w.type} · {w.weakCount} rentan
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Pertahanan Terkuat Tim
                    </p>
                    {partyBalance.resistances.length === 0 ? (
                      <p className="mt-1 text-xs text-slate-500">
                        Tambahkan anggota tim untuk melihat coverage pertahanan.
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {partyBalance.resistances.map((r) => (
                          <span
                            key={r.type}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${
                              TYPE_COLORS[r.type] ?? "bg-white text-slate-700 border-slate-200"
                            }`}
                          >
                            {r.type} · {r.resistCount} tahan
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Stat Compare Modal */}
      {showCompareModal && (
        <div
          onClick={() => setShowCompareModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl space-y-5 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Adu Base Stats</h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {compareSlots.length < 2 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                Pilih <strong>2 Pokémon</strong> dengan menekan ikon pedang (⚔️) di kartu Pokémon untuk membandingkan statistiknya.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 text-center">
                  {compareSlots.map((p) => (
                    <div key={p.id} className="rounded-xl bg-slate-50 p-3">
                      <img src={p.artwork} alt={p.name} className="mx-auto h-20 w-20 object-contain" />
                      <p className="mt-1 text-sm font-extrabold text-slate-900">
                        {capitalize(p.name)}
                      </p>
                      <p className="text-xs font-semibold text-red-600 tabular-stat">
                        Total BST: {p.totalStats}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {compareSlots[0].stats.map((s, idx) => {
                    const a = s.value;
                    const b = compareSlots[1].stats[idx]?.value ?? 0;
                    return (
                      <div
                        key={s.name}
                        className="grid grid-cols-[44px_1fr_70px_1fr_44px] items-center gap-2 text-xs tabular-stat"
                      >
                        <span
                          className={`text-right font-bold ${
                            a >= b ? "text-emerald-700" : "text-slate-400"
                          }`}
                        >
                          {a}
                        </span>
                        <div className="flex h-2 justify-end overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              a >= b ? "bg-emerald-600" : "bg-slate-400"
                            }`}
                            style={{ width: `${Math.min(100, (a / 180) * 100)}%` }}
                          />
                        </div>
                        <span className="text-center font-semibold text-slate-500">{s.label}</span>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              b >= a ? "bg-emerald-600" : "bg-slate-400"
                            }`}
                            style={{ width: `${Math.min(100, (b / 180) * 100)}%` }}
                          />
                        </div>
                        <span
                          className={`font-bold ${b >= a ? "text-emerald-700" : "text-slate-400"}`}
                        >
                          {b}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCompareSlots([])}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Reset Pilihan
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
