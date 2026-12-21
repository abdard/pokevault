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

export interface PokemonDetail {
  id: number;
  name: string;
  types: string[];
  artwork: string;
  shinyArtwork: string;
  heightMeters: number;
  weightKg: number;
  abilities: string[];
  stats: PokemonStat[];
  totalStats: number;
}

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

interface RawPokeApiResponse {
  id: number;
  name: string;
  height: number;
  weight: number;
  types: Array<{ type: { name: string } }>;
  abilities: Array<{ ability: { name: string } }>;
  stats: Array<{ base_stat: number; stat: { name: string } }>;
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
  const artwork =
    official?.front_default ||
    raw.sprites.front_default ||
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${raw.id}.png`;
  const shinyArtwork = official?.front_shiny || artwork;

  return {
    id: raw.id,
    name: raw.name,
    types: raw.types.map((t) => t.type.name),
    artwork,
    shinyArtwork,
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

export async function fetchPokemonBatch(offset: number, limit: number): Promise<PokemonDetail[]> {
  const listRes = await fetch(
    `https://pokeapi.co/api/v2/pokemon?offset=${offset}&limit=${limit}`
  );
  if (!listRes.ok) {
    throw new Error("Gagal memuat daftar Pokémon dari PokéAPI");
  }
  const listJson = (await listRes.json()) as { results: Array<{ name: string }> };
  const details = await Promise.all(
    listJson.results.map((item) => fetchPokemonDetail(item.name))
  );
  return details.sort((a, b) => a.id - b.id);
}

interface EvolutionNode {
  species: { name: string; url: string };
  evolves_to: EvolutionNode[];
}

function extractIdFromUrl(url: string): number {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

function flattenEvolutionTree(node: EvolutionNode, acc: EvolutionStage[] = []): EvolutionStage[] {
  const id = extractIdFromUrl(node.species.url);
  if (id > 0 && !acc.some((s) => s.id === id)) {
    acc.push({
      id,
      name: node.species.name,
      artwork: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
    });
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
