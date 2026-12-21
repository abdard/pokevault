import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Swords,
  Users,
  Trash2,
  X,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  SlidersHorizontal,
  Copy,
  Filter,
  Share2,
} from "lucide-react";
import {
  GENERATIONS,
  SPECIAL_MODES,
  TYPE_COLORS,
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
  calculateFinalStats,
  createDefaultBuild,
  formatShowdownTeam,
  summarizeEvs,
  type PartyMember,
  type PokemonBuild,
  type StatKey,
} from "./lib/competitive";
import { PokemonInspector } from "./components/PokemonInspector";
import { VirtualizedPokemonGrid } from "./components/VirtualizedPokemonGrid";
import { BackToTopButton } from "./components/BackToTopButton";

const PARTY_STORAGE_KEY = "pokevault_party_v1";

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

function capitalize(str: string): string {
  return str
    .split("-")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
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
  const [showFilters, setShowFilters] = useState(false);
  const [useHdArt, setUseHdArt] = useState(false);
  const hasMountedFilterRef = useRef(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Split-View Live Inspector state (docked on desktop, bottom-sheet on mobile)
  const [activePokemon, setActivePokemon] = useState<PokemonDetail | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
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
  const [compareMode, setCompareMode] = useState<"base" | 50 | 100>("base");

  // Load National Dex + Special Forms index in 1 request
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

  // Restore active Pokémon from ?p=<id> (default #25 Pikachu) and optional ?team=1,6,94 shared link
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const paramId = Number(params.get("p"));
    const initialId = Number.isFinite(paramId) && paramId > 0 ? paramId : 25;

    fetchPokemonDetail(initialId)
      .then((detail) => {
        if (!active) return;
        setActivePokemon((prev) => {
          if (prev) return prev;
          const saved = partyRef.current.find((p) => p.id === detail.id);
          setDraftBuild(saved?.build ?? createDefaultBuild(detail.abilities[0] ?? ""));
          return detail;
        });
      })
      .catch(() => {
        // Ignore silent preload error
      });

    const teamParam = params.get("team");
    if (teamParam) {
      const ids = teamParam
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 6);
      if (ids.length > 0) {
        Promise.all(ids.map((id) => fetchPokemonDetail(id).catch(() => null))).then((results) => {
          if (!active) return;
          const valid = results.filter((p): p is PokemonDetail => p !== null);
          if (valid.length > 0) {
            setParty(valid.map((d) => ({ ...d, build: createDefaultBuild(d.abilities[0] ?? "") })));
            setShowPartyModal(true);
            setToast(`Tim dibagikan (${valid.length} Pokémon) berhasil dimuat!`);
          }
        });
      }
    }

    return () => {
      active = false;
    };
  }, []);

  // Sync active Pokémon ID into URL (?p=<id>) for refresh persistence
  useEffect(() => {
    if (!activePokemon) return;
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("p") !== String(activePokemon.id)) {
        url.searchParams.set("p", String(activePokemon.id));
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      // Ignore history API restrictions
    }
  }, [activePokemon]);

  // Lock background scroll & trap keyboard focus whenever a modal/sheet is open
  useEffect(() => {
    const anyModalOpen = Boolean(mobileSheetOpen || showPartyModal || showCompareModal);
    if (!anyModalOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () => {
      const dialog = document.querySelector('[role="dialog"]');
      if (!dialog) return [];
      return Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
    };

    const focusTimer = setTimeout(() => {
      const first = getFocusable()[0];
      first?.focus();
    }, 20);

    const onTrapKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const nodes = getFocusable();
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onTrapKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", onTrapKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus();
    };
  }, [mobileSheetOpen, showPartyModal, showCompareModal]);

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

  // Load species metadata (genus, flavor text, varieties, evolution chain)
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

  // Keyboard shortcuts: Esc closes overlays, '/' focuses search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileSheetOpen(false);
        setShowPartyModal(false);
        setShowCompareModal(false);
        return;
      }
      if (e.key === "/" && !mobileSheetOpen && !showPartyModal && !showCompareModal) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          e.preventDefault();
          searchInputRef.current?.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileSheetOpen, showPartyModal, showCompareModal]);

  // Auto-scroll back to top whenever filter/mode/generation changes
  useEffect(() => {
    if (!hasMountedFilterRef.current) {
      hasMountedFilterRef.current = true;
      return;
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [selectedGenId, selectedSpecialMode, selectedType]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const currentGen = GENERATIONS.find((g) => g.id === selectedGenId) ?? GENERATIONS[0];

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPokemon.filter((p) => {
      if (selectedSpecialMode) {
        if (p.formCategory !== selectedSpecialMode) return false;
      } else if (selectedGenId === 0) {
        if (!q && p.id > 1025) return false;
      } else {
        if (p.id < currentGen.start || p.id > currentGen.end) return false;
      }
      if (typeMemberIds && !typeMemberIds.has(p.id)) return false;
      if (q && !p.name.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
      return true;
    });
  }, [allPokemon, currentGen, selectedGenId, selectedSpecialMode, typeMemberIds, query]);

  const partyIds = useMemo(() => new Set(party.map((p) => p.id)), [party]);
  const compareIds = useMemo(() => new Set(compareSlots.map((p) => p.id)), [compareSlots]);

  const activeFilterCount =
    (selectedGenId !== 0 ? 1 : 0) + (selectedType !== "all" ? 1 : 0);
  const hasAnyFilter =
    activeFilterCount > 0 || selectedSpecialMode !== null || query.trim() !== "";

  const partyRef = useRef(party);
  partyRef.current = party;
  const activePokemonRef = useRef(activePokemon);
  activePokemonRef.current = activePokemon;
  const draftBuildRef = useRef(draftBuild);
  draftBuildRef.current = draftBuild;
  const compareSlotsRef = useRef(compareSlots);
  compareSlotsRef.current = compareSlots;

  const selectPokemon = useCallback(
    async (
      id: number,
      initialTab: "base" | "build" = "base",
      openSheetOnMobile = true
    ) => {
      setLoadingDetailId(id);
      setError(null);
      try {
        const detail = await fetchPokemonDetail(id);
        const savedMember = partyRef.current.find((p) => p.id === detail.id);
        setActivePokemon(detail);
        setModalTab(initialTab);
        setDraftBuild(savedMember?.build ?? createDefaultBuild(detail.abilities[0] ?? ""));
        setShowShiny(false);
        if (openSheetOnMobile && window.innerWidth < 1024) {
          setMobileSheetOpen(true);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Gagal memuat detail Pokémon");
      } finally {
        setLoadingDetailId(null);
      }
    },
    []
  );

  const handleCardSelect = useCallback(
    (id: number) => {
      void selectPokemon(id, "base", true);
    },
    [selectPokemon]
  );

  function handleBuildChange(nextBuild: PokemonBuild) {
    setDraftBuild(nextBuild);
    if (!activePokemon) return;
    setParty((prev) =>
      prev.map((member) =>
        member.id === activePokemon.id ? { ...member, build: nextBuild } : member
      )
    );
  }

  const togglePartyById = useCallback(async (id: number) => {
    const existing = partyRef.current.find((p) => p.id === id);
    if (existing) {
      setParty((prev) => prev.filter((p) => p.id !== id));
      setToast(`${capitalize(existing.name)} dihapus dari Party.`);
      return;
    }
    if (partyRef.current.length >= 6) {
      setToast("Party sudah penuh (6/6). Hapus 1 Pokémon dulu.");
      return;
    }
    setLoadingDetailId(id);
    try {
      const detail = await fetchPokemonDetail(id);
      const memberBuild =
        activePokemonRef.current?.id === detail.id
          ? draftBuildRef.current
          : createDefaultBuild(detail.abilities[0] ?? "");
      setParty((prev) =>
        prev.some((p) => p.id === detail.id) || prev.length >= 6
          ? prev
          : [...prev, { ...detail, build: memberBuild }]
      );
      setToast(`${capitalize(detail.name)} masuk ke Party (${Math.min(6, partyRef.current.length + 1)}/6).`);
    } finally {
      setLoadingDetailId(null);
    }
  }, []);

  const addToCompareById = useCallback(async (id: number) => {
    if (compareSlotsRef.current.some((p) => p.id === id)) {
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
  }, []);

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

  async function shareTeamUrl() {
    if (party.length === 0) return;
    try {
      const url = new URL(window.location.origin + window.location.pathname);
      url.searchParams.set("team", party.map((p) => p.id).join(","));
      await navigator.clipboard.writeText(url.toString());
      setToast("Link tim disalin! Kirim ke teman untuk langsung membuka timmu.");
    } catch {
      setToast("Gagal menyalin link tim.");
    }
  }

  const partyTotalBst = party.reduce((s, p) => s + p.totalStats, 0);
  const partyBalance = useMemo(() => analyzePartyBalance(party), [party]);

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141416]">
      {/* Silph Co. Field Instrument Header */}
      <header className="sticky top-0 z-30 border-b-2 border-[#141416] bg-[#D92B2B] text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center gap-3 text-left focus:outline-none"
          >
            {/* Optical Scanner Lens + 3 Hardware LEDs */}
            <div className="flex items-center gap-2">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-sky-200 via-sky-500 to-blue-800 shadow-inner ${
                  isSpeaking ? "lens-speaking" : ""
                }`}
              >
                <span className="h-2.5 w-2.5 -translate-x-0.5 -translate-y-0.5 rounded-full bg-white/85" />
              </div>
              <div className="hidden items-center gap-1 self-start pt-0.5 sm:flex">
                <span className="h-2 w-2 rounded-full border border-black/30 bg-rose-300" />
                <span className="h-2 w-2 rounded-full border border-black/30 bg-amber-300" />
                <span className="h-2 w-2 rounded-full border border-black/30 bg-emerald-300" />
              </div>
            </div>
            <div>
              <span className="font-display block text-lg font-bold tracking-tight leading-none">
                PokéVault
              </span>
              <span className="font-mono-tech hidden text-[10px] tracking-wider text-red-100/90 uppercase sm:block">
                Field Dex · Gen 1–9 + All Gimmicks
              </span>
            </div>
          </button>

          {/* Desktop Live 6-Slot Party Pokéball Strip + Compare */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/25 bg-black/15 px-3 text-xs font-bold text-white transition-all active:scale-95 hover:bg-black/25"
            >
              <Swords className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Adu</span>
              <span className="font-mono-tech">({compareSlots.length}/2)</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPartyModal(true)}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-[#141416] px-3 text-xs font-bold text-white transition-all active:scale-95 hover:bg-[#27272A]"
              aria-label="Buka Party Builder"
            >
              <div className="hidden items-center gap-1 md:flex">
                {Array.from({ length: 6 }).map((_, idx) => {
                  const member = party[idx];
                  return (
                    <span
                      key={idx}
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        member
                          ? "border-emerald-400/70 bg-white/15"
                          : "border-white/20 bg-white/5"
                      }`}
                    >
                      {member ? (
                        <img
                          src={member.artwork}
                          alt={member.name}
                          className="h-4 w-4 object-contain"
                        />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                      )}
                    </span>
                  );
                })}
              </div>
              <Users className="h-3.5 w-3.5 md:hidden" />
              <span className="font-mono-tech">Party {party.length}/6</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-white/15 bg-[#141416] px-4 py-2.5 text-xs font-semibold text-white shadow-xl sm:bottom-6">
          {toast}
        </div>
      )}

      {/* Back to Top Button (Isolated scroll listener) */}
      <BackToTopButton />

      {/* Thumb-Friendly Mobile Bottom Dock (Solid surface for 60fps scroll) */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed right-3 bottom-3 left-3 z-30 flex items-center justify-around gap-1.5 rounded-2xl border border-[#141416]/15 bg-[#FDFCFA] p-1.5 shadow-lg lg:hidden"
      >
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            setTimeout(() => searchInputRef.current?.focus(), 250);
          }}
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold text-[#141416] active:scale-95 hover:bg-[#EFECE6]"
        >
          <Search className="h-4 w-4 text-[#141416]/60" />
          Cari
        </button>
        <button
          type="button"
          onClick={() => setShowCompareModal(true)}
          className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold active:scale-95 ${
            compareSlots.length > 0
              ? "bg-red-50 text-[#D92B2B]"
              : "text-[#141416] hover:bg-[#EFECE6]"
          }`}
        >
          <Swords className="h-4 w-4 text-[#D92B2B]" />
          Adu ({compareSlots.length}/2)
        </button>
        <button
          type="button"
          onClick={() => setShowPartyModal(true)}
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141416] px-2 text-xs font-bold text-white active:scale-95"
        >
          <Users className="h-4 w-4" />
          Party ({party.length}/6)
        </button>
      </nav>

      {/* Main Workspace: Split-View on Desktop (Grid + Sticky Live Field Inspector) */}
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-6 lg:pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_410px] lg:items-start">
          {/* LEFT COLUMN: Compact Command Bar + Specimen Grid */}
          <div className="min-w-0 space-y-4">
            {/* Ultra-Compact Command Bar (Keeps Cards Immediately Above the Fold on Mobile!) */}
            <section className="rounded-2xl border border-[#141416]/12 bg-[#FDFCFA] p-3.5 sm:p-4 space-y-3 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="sr-only">PokéVault National Pokédex</h1>

                {/* Instant Search */}
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#141416]/40" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama, nomor, mega, hisui..."
                    className="min-h-10 w-full rounded-xl border border-[#141416]/15 bg-[#F5F3EE] py-2 pr-9 pl-9 text-xs font-medium text-[#141416] placeholder:text-[#141416]/45 focus:border-[#141416] focus:bg-white focus:outline-none"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute top-2.5 right-2.5 text-[#141416]/45 hover:text-[#141416]"
                      aria-label="Hapus pencarian"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <kbd className="font-mono-tech pointer-events-none absolute top-2.5 right-2.5 hidden rounded border border-[#141416]/15 bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#141416]/45 sm:inline-block">
                      /
                    </kbd>
                  )}
                </div>

                {/* Collapsible Filter Drawer Toggle */}
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                    showFilters || activeFilterCount > 0
                      ? "border-[#141416] bg-[#141416] text-white"
                      : "border-[#141416]/15 bg-white text-[#141416] hover:bg-[#F5F3EE]"
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filter
                  {activeFilterCount > 0 && (
                    <span className="font-mono-tech rounded-md bg-[#D92B2B] px-1.5 py-0.5 text-[10px] text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {/* Sprite (Fast) vs HD Art Toggle */}
                <button
                  type="button"
                  onClick={() => setUseHdArt((v) => !v)}
                  className={`inline-flex min-h-10 shrink-0 items-center rounded-xl border px-2.5 text-xs font-bold transition-all active:scale-95 ${
                    useHdArt
                      ? "border-[#D92B2B] bg-red-50 text-[#D92B2B]"
                      : "border-[#141416]/15 bg-white text-[#141416]/75 hover:bg-[#F5F3EE]"
                  }`}
                  title="Ganti antara Sprite Ringan (super cepat) dan Official Artwork HD"
                >
                  {useHdArt ? "HD Art" : "Sprite"}
                </button>

                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGenId(0);
                      setSelectedSpecialMode(null);
                      setSelectedType("all");
                      setQuery("");
                    }}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-[#D92B2B] transition-all active:scale-95 hover:bg-red-100"
                    title="Reset semua filter"
                    aria-label="Reset semua filter"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* 1-Row Quick Mode Switcher (National Dex + All Special Modes) */}
              <div className="flex items-center justify-between gap-2">
                <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSpecialMode(null);
                      setSelectedGenId(0);
                    }}
                    className={`min-h-9 shrink-0 rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                      selectedSpecialMode === null && selectedGenId === 0
                        ? "border-[#D92B2B] bg-[#D92B2B] text-white shadow-xs"
                        : "border-[#141416]/12 bg-[#F5F3EE] text-[#141416]/80 hover:border-[#141416]/35"
                    }`}
                  >
                    National Dex
                  </button>
                  {SPECIAL_MODES.map((mode) => {
                    const active = selectedSpecialMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          setSelectedSpecialMode((prev) => (prev === mode.id ? null : mode.id))
                        }
                        className={`min-h-9 shrink-0 rounded-xl border px-3 text-xs font-bold transition-all active:scale-95 ${
                          active
                            ? "border-[#141416] bg-[#141416] text-white shadow-xs"
                            : "border-[#141416]/12 bg-white text-[#141416]/80 hover:border-[#141416]/35"
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>

                <span className="font-mono-tech hidden shrink-0 text-[11px] font-bold text-[#141416]/50 sm:inline">
                  {filteredList.length} entri
                </span>
              </div>

              {/* Collapsible Gen 1-9 & Element Filter Matrix */}
              {showFilters && (
                <div className="border-t border-[#141416]/10 pt-3 space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#141416]/45">
                      Generasi
                    </span>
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
                            className={`min-h-9 shrink-0 rounded-xl border px-3 text-xs font-semibold transition-all active:scale-95 ${
                              active
                                ? "border-[#D92B2B] bg-[#D92B2B] text-white"
                                : "border-[#141416]/12 bg-[#F5F3EE] text-[#141416]/80 hover:border-[#141416]/35"
                            }`}
                          >
                            {gen.label}
                            {gen.id !== 0 && (
                              <span
                                className={`ml-1 font-normal ${
                                  active ? "text-white/85" : "text-[#141416]/45"
                                }`}
                              >
                                · {gen.region}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#141416]/45">
                        Elemen
                      </span>
                      {loadingType && (
                        <Loader2 className="h-3 w-3 animate-spin text-[#141416]/50" />
                      )}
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
                            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold capitalize transition-all active:scale-95 ${
                              active
                                ? t === "all"
                                  ? "border-[#141416] bg-[#141416] text-white"
                                  : `${TYPE_COLORS[t] ?? "bg-[#141416] text-white"} ring-1 ring-[#141416]/25`
                                : "border-[#141416]/12 bg-white text-[#141416]/80 hover:bg-[#F5F3EE]"
                            }`}
                          >
                            {dotColor && (
                              <span
                                className={`h-2 w-2 rounded-full ${dotColor}`}
                                aria-hidden="true"
                              />
                            )}
                            {t === "all" ? "Semua" : t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {error && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setReloadTick((t) => t + 1)}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#D92B2B] px-3 text-xs font-bold text-white hover:bg-red-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Coba Lagi
                </button>
              </div>
            )}

            {/* Tactile Specimen Grid */}
            {loading ? (
              <div
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4"
                aria-busy="true"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#141416]/10 bg-[#FDFCFA] p-3.5 space-y-2.5 animate-pulse"
                  >
                    <div className="h-3 w-12 rounded bg-[#141416]/10" />
                    <div className="h-24 rounded-xl bg-[#EFECE6]" />
                    <div className="h-4 w-24 rounded bg-[#141416]/10" />
                    <div className="h-8 rounded-xl bg-[#EFECE6]" />
                  </div>
                ))}
              </div>
            ) : filteredList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#141416]/20 bg-[#FDFCFA] p-12 text-center text-sm text-[#141416]/60">
                Tidak ada Pokémon yang cocok dengan kombinasi filter saat ini.
              </div>
            ) : (
              <VirtualizedPokemonGrid
                items={filteredList}
                useHdArt={useHdArt}
                partyIds={partyIds}
                compareIds={compareIds}
                selectedId={activePokemon?.id ?? null}
                loadingDetailId={loadingDetailId}
                onSelect={handleCardSelect}
                onToggleParty={togglePartyById}
                onCompare={addToCompareById}
              />
            )}
          </div>

          {/* RIGHT COLUMN (Desktop Only): Sticky Live Pokédex Field Inspector */}
          <aside className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto no-scrollbar">
            {activePokemon ? (
              <PokemonInspector
                pokemon={activePokemon}
                speciesGenus={speciesGenus}
                speciesFlavor={speciesFlavor}
                speciesVarieties={speciesVarieties}
                evolutions={evolutions}
                loadingEvo={loadingEvo}
                showShiny={showShiny}
                onToggleShiny={() => setShowShiny((v) => !v)}
                isSpeaking={isSpeaking}
                onSpeak={speakDexEntry}
                onPlayCry={playCry}
                modalTab={modalTab}
                onTabChange={setModalTab}
                draftBuild={draftBuild}
                onBuildChange={handleBuildChange}
                inParty={party.some((p) => p.id === activePokemon.id)}
                onToggleParty={() => togglePartyById(activePokemon.id)}
                onAddToCompare={() => addToCompareById(activePokemon.id)}
                onSelectPokemonId={(id, tab) => selectPokemon(id, tab ?? modalTab, false)}
                onToast={setToast}
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-[#141416]/20 bg-[#FDFCFA] p-10 text-center text-xs text-[#141416]/55">
                Pilih Pokémon di sebelah kiri untuk memindai statistik, form, dan build kompetitif.
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile / Tablet Bottom-Sheet Inspector (< lg) */}
      {mobileSheetOpen && activePokemon && (
        <div
          onClick={() => setMobileSheetOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/60 backdrop-blur-[2px] lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto"
          >
            <PokemonInspector
              pokemon={activePokemon}
              speciesGenus={speciesGenus}
              speciesFlavor={speciesFlavor}
              speciesVarieties={speciesVarieties}
              evolutions={evolutions}
              loadingEvo={loadingEvo}
              showShiny={showShiny}
              onToggleShiny={() => setShowShiny((v) => !v)}
              isSpeaking={isSpeaking}
              onSpeak={speakDexEntry}
              onPlayCry={playCry}
              modalTab={modalTab}
              onTabChange={setModalTab}
              draftBuild={draftBuild}
              onBuildChange={handleBuildChange}
              inParty={party.some((p) => p.id === activePokemon.id)}
              onToggleParty={() => togglePartyById(activePokemon.id)}
              onAddToCompare={() => addToCompareById(activePokemon.id)}
              onSelectPokemonId={(id, tab) => selectPokemon(id, tab ?? modalTab, true)}
              onToast={setToast}
              onClose={() => setMobileSheetOpen(false)}
            />
          </div>
        </div>
      )}

      {/* My Party & Weakness Analyzer Modal */}
      {showPartyModal && (
        <div
          onClick={() => setShowPartyModal(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#141416]/15 bg-[#FDFCFA] p-6 shadow-xl space-y-4 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#141416]">
                  My Party ({party.length}/6)
                </h2>
                <p className="font-mono-tech text-xs text-[#141416]/60">
                  Total Power tim (BST): <strong>{partyTotalBst}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPartyModal(false)}
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl bg-[#EFECE6] text-[#141416] hover:bg-[#E4E0D8]"
                aria-label="Tutup Party"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {party.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#141416]/20 p-8 text-center text-xs text-[#141416]/60">
                Belum ada Pokémon di Party. Tekan tombol <strong>+ Party</strong> di kartu Pokémon untuk menyusun timmu.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {party.map((p) => {
                    const memberBuild = p.build ?? createDefaultBuild(p.abilities[0] ?? "");
                    return (
                      <div
                        key={p.id}
                        className="relative flex flex-col items-center rounded-xl border border-[#141416]/12 bg-[#F5F3EE] p-3 text-center"
                      >
                        <button
                          type="button"
                          onClick={() => togglePartyById(p.id)}
                          className="absolute top-2 right-2 text-[#141416]/40 hover:text-[#D92B2B]"
                          aria-label={`Hapus ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <img src={p.artwork} alt={p.name} className="h-14 w-14 object-contain" />
                        <p className="font-display mt-1 text-xs font-bold text-[#141416]">
                          {capitalize(p.name)}
                        </p>
                        <p className="font-mono-tech text-[10px] font-bold text-[#141416]/65">
                          Lv.{memberBuild.level} · {memberBuild.nature}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-[#141416]/50">
                          {summarizeEvs(memberBuild.evs)}
                        </p>
                        {(memberBuild.teraType || memberBuild.zCrystal || memberBuild.dynamax) && (
                          <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                            {memberBuild.teraType && (
                              <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold capitalize text-sky-900">
                                Tera {memberBuild.teraType}
                              </span>
                            )}
                            {memberBuild.zCrystal && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-900">
                                {memberBuild.zCrystal}
                              </span>
                            )}
                            {memberBuild.dynamax && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-900">
                                D-Max
                              </span>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setShowPartyModal(false);
                            selectPokemon(p.id, "build", true);
                          }}
                          className="mt-2 inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#141416]/15 bg-white px-2.5 py-1 text-[10px] font-bold text-[#141416] hover:border-[#141416]"
                        >
                          <SlidersHorizontal className="h-3 w-3 text-[#D92B2B]" />
                          Edit Build
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={copyShowdownTeam}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#141416] px-3 text-xs font-bold text-white transition-all active:scale-95 hover:bg-[#27272A]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Showdown ({party.length})
                  </button>
                  <button
                    type="button"
                    onClick={shareTeamUrl}
                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#141416]/15 bg-white px-3 text-xs font-bold text-[#141416] transition-all active:scale-95 hover:bg-[#F5F3EE]"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#D92B2B]" />
                    Share Link Tim
                  </button>
                </div>

                <div className="rounded-xl border border-[#141416]/12 bg-[#F5F3EE] p-4 space-y-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D92B2B]">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Kelemahan Elemen Tim
                    </p>
                    {partyBalance.weaknesses.length === 0 ? (
                      <p className="mt-1 text-xs text-[#141416]/60">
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

                  <div className="border-t border-[#141416]/10 pt-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Pertahanan Terkuat Tim
                    </p>
                    {partyBalance.resistances.length === 0 ? (
                      <p className="mt-1 text-xs text-[#141416]/60">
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl border border-[#141416]/15 bg-[#FDFCFA] p-6 shadow-xl space-y-5 sm:rounded-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#141416]">Adu Statistik</h2>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-xl bg-[#EFECE6] text-[#141416] hover:bg-[#E4E0D8]"
                aria-label="Tutup Compare"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {compareSlots.length < 2 ? (
              <p className="rounded-xl border border-dashed border-[#141416]/20 p-8 text-center text-xs text-[#141416]/60">
                Pilih <strong>2 Pokémon</strong> dengan tombol <strong>Adu</strong> di kartu Pokémon untuk membandingkan statistiknya.
              </p>
            ) : (
              <>
                {/* Mode Toggle: Base Stats vs Competitive Lv.50 / Lv.100 */}
                <div className="grid grid-cols-3 rounded-xl border border-[#141416]/12 bg-[#F5F3EE] p-1 text-xs font-bold">
                  {(["base", 50, 100] as const).map((m) => (
                    <button
                      key={String(m)}
                      type="button"
                      onClick={() => setCompareMode(m)}
                      className={`min-h-8 rounded-lg transition-all ${
                        compareMode === m
                          ? "bg-white text-[#141416] shadow-xs"
                          : "text-[#141416]/55 hover:text-[#141416]"
                      }`}
                    >
                      {m === "base" ? "Base Stats" : `Lv. ${m}`}
                    </button>
                  ))}
                </div>

                {(() => {
                  const [pA, pB] = compareSlots;
                  const savedA = party.find((m) => m.id === pA.id)?.build;
                  const savedB = party.find((m) => m.id === pB.id)?.build;
                  const statsA =
                    compareMode === "base"
                      ? null
                      : calculateFinalStats(pA, {
                          ...(savedA ?? createDefaultBuild(pA.abilities[0] ?? "")),
                          level: compareMode,
                        });
                  const statsB =
                    compareMode === "base"
                      ? null
                      : calculateFinalStats(pB, {
                          ...(savedB ?? createDefaultBuild(pB.abilities[0] ?? "")),
                          level: compareMode,
                        });
                  const barMax = compareMode === "base" ? 180 : compareMode === 50 ? 250 : 480;

                  return (
                    <>
                      <div className="grid grid-cols-2 gap-4 text-center">
                        {[
                          { p: pA, saved: savedA },
                          { p: pB, saved: savedB },
                        ].map(({ p, saved }) => (
                          <div
                            key={p.id}
                            className="dot-specimen-pad rounded-xl border border-[#141416]/10 bg-[#F5F3EE] p-3"
                          >
                            <img
                              src={p.artwork}
                              alt={p.name}
                              className="mx-auto h-20 w-20 object-contain"
                            />
                            <p className="font-display mt-1 text-sm font-bold text-[#141416]">
                              {capitalize(p.name)}
                            </p>
                            <p className="font-mono-tech text-xs font-bold text-[#D92B2B]">
                              {compareMode === "base"
                                ? `Total BST: ${p.totalStats}`
                                : saved
                                ? `${saved.nature} · Party Build`
                                : `Lv.${compareMode} · 31 IV`}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2.5">
                        {pA.stats.map((s, idx) => {
                          const key = s.name as StatKey;
                          const a = statsA ? statsA[key] : s.value;
                          const b = statsB ? statsB[key] : (pB.stats[idx]?.value ?? 0);
                          return (
                            <div
                              key={s.name}
                              className="font-mono-tech grid grid-cols-[44px_1fr_68px_1fr_44px] items-center gap-2 text-xs"
                            >
                              <span
                                className={`text-right font-bold ${
                                  a >= b ? "text-emerald-700" : "text-[#141416]/40"
                                }`}
                              >
                                {a}
                              </span>
                              <div className="flex h-2 justify-end overflow-hidden rounded-full bg-[#141416]/8">
                                <div
                                  className={`h-full rounded-full ${
                                    a >= b ? "bg-emerald-600" : "bg-[#141416]/30"
                                  }`}
                                  style={{ width: `${Math.min(100, (a / barMax) * 100)}%` }}
                                />
                              </div>
                              <span className="font-sans text-center font-semibold text-[#141416]/60">
                                {s.label}
                              </span>
                              <div className="h-2 overflow-hidden rounded-full bg-[#141416]/8">
                                <div
                                  className={`h-full rounded-full ${
                                    b >= a ? "bg-emerald-600" : "bg-[#141416]/30"
                                  }`}
                                  style={{ width: `${Math.min(100, (b / barMax) * 100)}%` }}
                                />
                              </div>
                              <span
                                className={`font-bold ${
                                  b >= a ? "text-emerald-700" : "text-[#141416]/40"
                                }`}
                              >
                                {b}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  );
                })()}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCompareSlots([])}
                    className="min-h-9 rounded-xl border border-[#141416]/15 px-3.5 text-xs font-bold text-[#141416] hover:bg-[#F5F3EE]"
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
