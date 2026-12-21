import { useEffect, useMemo, useState } from "react";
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
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  fetchPokemonBatch,
  fetchPokemonDetail,
  fetchEvolutionChain,
  TYPE_COLORS,
  type PokemonDetail,
  type EvolutionStage,
} from "./lib/pokeapi";
import { analyzePartyBalance } from "./lib/type-chart";

const PARTY_STORAGE_KEY = "pokevault_party_v1";
const PAGE_SIZE = 24;
const FILTER_TYPES = [
  "all",
  "fire",
  "water",
  "grass",
  "electric",
  "psychic",
  "dragon",
  "ghost",
  "fighting",
  "normal",
];

function formatDexNo(id: number): string {
  return `#${String(id).padStart(3, "0")}`;
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export default function App() {
  const [pokemonList, setPokemonList] = useState<PokemonDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [selectedType, setSelectedType] = useState("all");
  const [searchingRemote, setSearchingRemote] = useState(false);

  const [activePokemon, setActivePokemon] = useState<PokemonDetail | null>(null);
  const [showShiny, setShowShiny] = useState(false);
  const [evolutions, setEvolutions] = useState<EvolutionStage[]>([]);
  const [loadingEvo, setLoadingEvo] = useState(false);

  const [party, setParty] = useState<PokemonDetail[]>(() => {
    try {
      const raw = localStorage.getItem(PARTY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as PokemonDetail[]) : [];
    } catch {
      return [];
    }
  });
  const [showPartyModal, setShowPartyModal] = useState(false);

  const [compareSlots, setCompareSlots] = useState<PokemonDetail[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const firstBatch = await fetchPokemonBatch(0, PAGE_SIZE);
        if (active) setPokemonList(firstBatch);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat PokéAPI");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PARTY_STORAGE_KEY, JSON.stringify(party));
    } catch {
      // Ignore storage quota issues
    }
  }, [party]);

  useEffect(() => {
    if (!activePokemon) {
      setEvolutions([]);
      return;
    }
    let mounted = true;
    setLoadingEvo(true);
    fetchEvolutionChain(activePokemon.id)
      .then((chain) => {
        if (mounted) setEvolutions(chain);
      })
      .catch(() => {
        if (mounted) setEvolutions([]);
      })
      .finally(() => {
        if (mounted) setLoadingEvo(false);
      });
    return () => {
      mounted = false;
    };
  }, [activePokemon]);

  async function jumpToPokemon(id: number) {
    const existing = pokemonList.find((p) => p.id === id);
    if (existing) {
      setActivePokemon(existing);
      setShowShiny(false);
      return;
    }
    try {
      const detail = await fetchPokemonDetail(id);
      setActivePokemon(detail);
      setShowShiny(false);
    } catch {
      // Ignore unreachable species
    }
  }

  async function handleLoadMore() {
    setLoadingMore(true);
    setError(null);
    try {
      const nextBatch = await fetchPokemonBatch(pokemonList.length, PAGE_SIZE);
      setPokemonList((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const merged = [...prev, ...nextBatch.filter((p) => !existingIds.has(p.id))];
        return merged.sort((a, b) => a.id - b.id);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat halaman berikutnya");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleDirectLookup(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return;

    const existing = pokemonList.find(
      (p) => p.name.toLowerCase() === trimmed || String(p.id) === trimmed
    );
    if (existing) {
      setActivePokemon(existing);
      setShowShiny(false);
      return;
    }

    setSearchingRemote(true);
    setError(null);
    try {
      const found = await fetchPokemonDetail(trimmed);
      setPokemonList((prev) =>
        prev.some((p) => p.id === found.id) ? prev : [found, ...prev]
      );
      setActivePokemon(found);
      setShowShiny(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pokémon tidak ditemukan");
    } finally {
      setSearchingRemote(false);
    }
  }

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pokemonList.filter((p) => {
      const matchType = selectedType === "all" || p.types.includes(selectedType);
      const matchQuery =
        !q || p.name.toLowerCase().includes(q) || String(p.id).includes(q);
      return matchType && matchQuery;
    });
  }, [pokemonList, query, selectedType]);

  function toggleParty(poke: PokemonDetail) {
    setParty((prev) => {
      if (prev.some((p) => p.id === poke.id)) {
        return prev.filter((p) => p.id !== poke.id);
      }
      if (prev.length >= 6) return prev;
      return [...prev, poke];
    });
  }

  function addToCompare(poke: PokemonDetail) {
    setCompareSlots((prev) => {
      if (prev.some((p) => p.id === poke.id)) return prev;
      const next = prev.length >= 2 ? [prev[1], poke] : [...prev, poke];
      if (next.length === 2) setShowCompareModal(true);
      return next;
    });
  }

  const partyTotalBst = party.reduce((s, p) => s + p.totalStats, 0);
  const partyBalance = useMemo(() => analyzePartyBalance(party), [party]);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-7 w-7" />
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              PokéVault
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Swords className="h-3.5 w-3.5 text-red-600" />
              Compare ({compareSlots.length}/2)
            </button>
            <button
              type="button"
              onClick={() => setShowPartyModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Users className="h-3.5 w-3.5" />
              My Party ({party.length}/6)
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 space-y-6">
        {/* Search & Element Filter Bar */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                Pokédex Field Guide
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                Cari Pokémon mana saja (tekan Enter untuk cari langsung di 1.000+ data PokéAPI), susun 6 Party, atau adu Base Stats.
              </p>
            </div>

            <form onSubmit={handleDirectLookup} className="relative flex w-full gap-2 sm:w-80">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nama atau nomor (mis. gengar, 150)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searchingRemote}
                className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {searchingRemote ? "..." : "Cari"}
              </button>
            </form>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTER_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSelectedType(t)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                  selectedType === t
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        {/* Pokémon Grid */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-red-600" />
            Memuat data dari PokéAPI...
          </div>
        ) : filteredList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
            Tidak ada di daftar lokal. Tekan tombol <strong>Cari</strong> untuk mengambil langsung dari PokéAPI!
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {filteredList.map((poke) => {
                const inParty = party.some((p) => p.id === poke.id);
                const inCompare = compareSlots.some((p) => p.id === poke.id);

                return (
                  <article
                    key={poke.id}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-400"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActivePokemon(poke);
                        setShowShiny(false);
                      }}
                      className="text-left"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-400 tabular-stat">
                        <span className="font-mono font-semibold">{formatDexNo(poke.id)}</span>
                        <span className="font-semibold text-slate-500">BST {poke.totalStats}</span>
                      </div>

                      <div className="my-3 flex h-28 items-center justify-center rounded-xl bg-slate-50 p-2">
                        <img
                          src={poke.artwork}
                          alt={poke.name}
                          loading="lazy"
                          className="h-24 w-24 object-contain transition-transform group-hover:scale-105"
                        />
                      </div>

                      <h2 className="text-sm font-bold text-slate-900">{capitalize(poke.name)}</h2>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {poke.types.map((t) => (
                          <span
                            key={t}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              TYPE_COLORS[t] ?? "bg-slate-100 text-slate-700 border-slate-200"
                            }`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </button>

                    <div className="mt-4 flex gap-1.5 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => toggleParty(poke)}
                        disabled={!inParty && party.length >= 6}
                        className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                          inParty
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40"
                        }`}
                      >
                        {inParty ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        {inParty ? "Di Party" : "Party"}
                      </button>
                      <button
                        type="button"
                        onClick={() => addToCompare(poke)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          inCompare
                            ? "bg-red-600 text-white"
                            : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                        title="Bandingkan statistik"
                      >
                        <Swords className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {loadingMore ? "Memuat..." : `Muat ${PAGE_SIZE} Pokémon Lagi`}
              </button>
            </div>
          </>
        )}
      </main>

      {/* Detail Modal */}
      {activePokemon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-slate-400">
                  {formatDexNo(activePokemon.id)}
                </span>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {capitalize(activePokemon.name)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePokemon(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative flex flex-col items-center rounded-2xl bg-slate-50 p-5">
              <button
                type="button"
                onClick={() => setShowShiny((v) => !v)}
                className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  showShiny
                    ? "bg-amber-400 text-slate-950"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                <Sparkles className="h-3 w-3" />
                {showShiny ? "Shiny ON" : "Shiny"}
              </button>
              <img
                src={showShiny ? activePokemon.shinyArtwork : activePokemon.artwork}
                alt={activePokemon.name}
                className="h-36 w-36 object-contain"
              />
              <div className="mt-3 flex gap-1.5">
                {activePokemon.types.map((t) => (
                  <span
                    key={t}
                    className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      TYPE_COLORS[t] ?? "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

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

            <div className="space-y-2">
              {activePokemon.stats.map((s) => (
                <div key={s.name} className="grid grid-cols-[64px_36px_1fr] items-center gap-2 text-xs tabular-stat">
                  <span className="font-medium text-slate-500">{s.label}</span>
                  <span className="font-bold text-slate-900 text-right">{s.value}</span>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-slate-900"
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
                          onClick={() => jumpToPokemon(stage.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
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
        </div>
      )}

      {/* My Party Modal (6 Slots) */}
      {showPartyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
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
                  {party.map((p) => (
                    <div
                      key={p.id}
                      className="relative flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center"
                    >
                      <button
                        type="button"
                        onClick={() => toggleParty(p)}
                        className="absolute top-2 right-2 text-slate-400 hover:text-red-600"
                        aria-label={`Hapus ${p.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <img src={p.artwork} alt={p.name} className="h-16 w-16 object-contain" />
                      <p className="mt-1 text-xs font-bold text-slate-900">{capitalize(p.name)}</p>
                      <p className="text-[10px] text-slate-500 tabular-stat">BST {p.totalStats}</p>
                    </div>
                  ))}
                </div>

                {/* Team Weakness & Coverage Analyzer */}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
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
                      <div key={s.name} className="grid grid-cols-[44px_1fr_70px_1fr_44px] items-center gap-2 text-xs tabular-stat">
                        <span className={`font-bold text-right ${a >= b ? "text-emerald-700" : "text-slate-400"}`}>
                          {a}
                        </span>
                        <div className="flex justify-end h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${a >= b ? "bg-emerald-600" : "bg-slate-400"}`}
                            style={{ width: `${Math.min(100, (a / 180) * 100)}%` }}
                          />
                        </div>
                        <span className="text-center font-semibold text-slate-500">{s.label}</span>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${b >= a ? "bg-emerald-600" : "bg-slate-400"}`}
                            style={{ width: `${Math.min(100, (b / 180) * 100)}%` }}
                          />
                        </div>
                        <span className={`font-bold ${b >= a ? "text-emerald-700" : "text-slate-400"}`}>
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
