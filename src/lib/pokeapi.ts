export interface PokemonStat {
  name: string;
  label: string;
  value: number;
}

export interface EvolutionStage {
  id: number;
  name: string;
  artwork: string;
}

export interface PokemonSummary {
  id: number;
  name: string;
  artwork: string;
}

export interface PokemonDetail extends PokemonSummary {
  types: string[];
  shinyArtwork: string;
  cryUrl: string | null;
  heightMeters: number;
  weightKg: number;
  abilities: string[];
  stats: PokemonStat[];
  totalStats: number;
}

export interface GenerationRange {
  id: number; // 0 = All
  label: string;
  region: string;
  start: number;
  end: number;
}

export const GENERATIONS: GenerationRange[] = [
  { id: 0, label: "Semua", region: "National Dex", start: 1, end: 1025 },
  { id: 1, label: "Gen 1", region: "Kanto", start: 1, end: 151 },
  { id: 2, label: "Gen 2", region: "Johto", start: 152, end: 251 },
  { id: 3, label: "Gen 3", region: "Hoenn", start: 252, end: 386 },
  { id: 4, label: "Gen 4", region: "Sinnoh", start: 387, end: 493 },
  { id: 5, label: "Gen 5", region: "Unova", start: 494, end: 649 },
  { id: 6, label: "Gen 6", region: "Kalos", start: 650, end: 721 },
  { id: 7, label: "Gen 7", region: "Alola", start: 722, end: 809 },
  { id: 8, label: "Gen 8", region: "Galar", start: 810, end: 905 },
  { id: 9, label: "Gen 9", region: "Paldea", start: 906, end: 1025 },
];

const STAT_LABELS: Record<string, string> = {
  hp: "HP",
  attack: "Attack",
  defense: "Defense",
  "special-attack": "Sp. Atk",
  "special-defense": "Sp. Def",
  speed: "Speed",
};

export const TYPE_COLORS: Record<string, string> = {
  fire: "bg-orange-100 text-orange-800 border-orange-200",
  water: "bg-sky-100 text-sky-800 border-sky-200",
  grass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  electric: "bg-amber-100 text-amber-900 border-amber-200",
  psychic: "bg-pink-100 text-pink-800 border-pink-200",
  ice: "bg-cyan-100 text-cyan-800 border-cyan-200",
  dragon: "bg-indigo-100 text-indigo-800 border-indigo-200",
  dark: "bg-slate-200 text-slate-900 border-slate-300",
  fairy: "bg-rose-100 text-rose-800 border-rose-200",
  fighting: "bg-red-100 text-red-800 border-red-200",
  poison: "bg-purple-100 text-purple-800 border-purple-200",
  ground: "bg-yellow-100 text-yellow-900 border-yellow-200",
  flying: "bg-blue-100 text-blue-800 border-blue-200",
  bug: "bg-lime-100 text-lime-800 border-lime-200",
  rock: "bg-stone-200 text-stone-800 border-stone-300",
  ghost: "bg-violet-100 text-violet-900 border-violet-200",
  steel: "bg-zinc-200 text-zinc-800 border-zinc-300",
  normal: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

const detailCache = new Map<string, PokemonDetail>();
const evolutionCache = new Map<number, EvolutionStage[]>();
const typeMemberCache = new Map<string, Set<number>>();
let indexCache: PokemonSummary[] | null = null;

function artworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

function extractIdFromUrl(url: string): number {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

export async function fetchAllPokemonIndex(): Promise<PokemonSummary[]> {
  if (indexCache) return indexCache;

  const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1025&offset=0");
  if (!res.ok) {
    throw new Error("Gagal memuat indeks National Dex dari PokéAPI");
  }
  const json = (await res.json()) as {
    results: Array<{ name: string; url: string }>;
  };

  indexCache = json.results
    .map((item) => {
      const id = extractIdFromUrl(item.url);
      return { id, name: item.name, artwork: artworkUrl(id) };
    })
    .filter((p) => p.id >= 1 && p.id <= 1025);

  return indexCache;
}

export async function fetchTypeMemberIds(type: string): Promise<Set<number>> {
  const key = type.toLowerCase();
  const cached = typeMemberCache.get(key);
  if (cached) return cached;

  const res = await fetch(`https://pokeapi.co/api/v2/type/${encodeURIComponent(key)}`);
  if (!res.ok) return new Set();
  const json = (await res.json()) as {
    pokemon: Array<{ pokemon: { url: string } }>;
  };

  const ids = new Set<number>();
  for (const entry of json.pokemon) {
    const id = extractIdFromUrl(entry.pokemon.url);
    if (id >= 1 && id <= 1025) ids.add(id);
  }
  typeMemberCache.set(key, ids);
  return ids;
}

interface RawPokeApiResponse {
  id: number;
  name: string;
  height: number;
  weight: number;
  types: Array<{ type: { name: string } }>;
  abilities: Array<{ ability: { name: string } }>;
  stats: Array<{ base_stat: number; stat: { name: string } }>;
  cries?: { latest?: string | null; legacy?: string | null };
  sprites: {
    front_default: string | null;
    other?: {
      "official-artwork"?: {
        front_default: string | null;
        front_shiny: string | null;
      };
    };
  };
}

function normalizePokemon(raw: RawPokeApiResponse): PokemonDetail {
  const stats: PokemonStat[] = raw.stats.map((s) => ({
    name: s.stat.name,
    label: STAT_LABELS[s.stat.name] ?? s.stat.name,
    value: s.base_stat,
  }));
  const official = raw.sprites.other?.["official-artwork"];
  const artwork = official?.front_default || raw.sprites.front_default || artworkUrl(raw.id);
  const shinyArtwork = official?.front_shiny || artwork;

  return {
    id: raw.id,
    name: raw.name,
    types: raw.types.map((t) => t.type.name),
    artwork,
    shinyArtwork,
    cryUrl: raw.cries?.latest || raw.cries?.legacy || null,
    heightMeters: raw.height / 10,
    weightKg: raw.weight / 10,
    abilities: raw.abilities.map((a) => a.ability.name.replace(/-/g, " ")),
    stats,
    totalStats: stats.reduce((sum, s) => sum + s.value, 0),
  };
}

export async function fetchPokemonDetail(nameOrId: string | number): Promise<PokemonDetail> {
  const key = String(nameOrId).trim().toLowerCase();
  const cached = detailCache.get(key);
  if (cached) return cached;

  const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(key)}`);
  if (!res.ok) {
    throw new Error(`Pokémon "${nameOrId}" tidak ditemukan`);
  }
  const raw = (await res.json()) as RawPokeApiResponse;
  const normalized = normalizePokemon(raw);
  detailCache.set(String(normalized.id), normalized);
  detailCache.set(normalized.name.toLowerCase(), normalized);
  return normalized;
}

interface EvolutionNode {
  species: { name: string; url: string };
  evolves_to: EvolutionNode[];
}

function flattenEvolutionTree(node: EvolutionNode, acc: EvolutionStage[] = []): EvolutionStage[] {
  const id = extractIdFromUrl(node.species.url);
  if (id > 0 && !acc.some((s) => s.id === id)) {
    acc.push({ id, name: node.species.name, artwork: artworkUrl(id) });
  }
  for (const child of node.evolves_to) {
    flattenEvolutionTree(child, acc);
  }
  return acc;
}

export async function fetchEvolutionChain(pokemonId: number): Promise<EvolutionStage[]> {
  const cached = evolutionCache.get(pokemonId);
  if (cached) return cached;

  const speciesRes = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${pokemonId}`);
  if (!speciesRes.ok) return [];
  const speciesJson = (await speciesRes.json()) as {
    evolution_chain?: { url?: string };
  };
  const chainUrl = speciesJson.evolution_chain?.url;
  if (!chainUrl) return [];

  const chainRes = await fetch(chainUrl);
  if (!chainRes.ok) return [];
  const chainJson = (await chainRes.json()) as { chain?: EvolutionNode };
  if (!chainJson.chain) return [];

  const stages = flattenEvolutionTree(chainJson.chain);
  for (const s of stages) {
    evolutionCache.set(s.id, stages);
  }
  return stages;
}
