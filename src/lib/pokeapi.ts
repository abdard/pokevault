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

export type FormCategory = "hisui" | "mega" | "gmax" | "regional";

export interface PokemonVariety {
  id: number;
  name: string;
  label: string;
  isDefault: boolean;
}

export interface PokemonSpeciesInfo {
  genus: string;
  flavorText: string;
  evolutions: EvolutionStage[];
  varieties: PokemonVariety[];
}

export interface PokemonSummary {
  id: number;
  name: string;
  artwork: string;
  thumb?: string;
  formCategory?: FormCategory | null;
}

export interface PokemonDetail extends PokemonSummary {
  speciesId?: number;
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

export const TYPE_HERO_THEMES: Record<string, string> = {
  fire: "bg-gradient-to-br from-orange-100 via-red-50 to-orange-200 text-orange-950",
  water: "bg-gradient-to-br from-sky-100 via-blue-50 to-cyan-200 text-sky-950",
  grass: "bg-gradient-to-br from-emerald-100 via-green-50 to-teal-200 text-emerald-950",
  electric: "bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200 text-amber-950",
  psychic: "bg-gradient-to-br from-pink-100 via-rose-50 to-fuchsia-200 text-pink-950",
  ice: "bg-gradient-to-br from-cyan-100 via-sky-50 to-cyan-200 text-cyan-950",
  dragon: "bg-gradient-to-br from-indigo-100 via-blue-50 to-violet-200 text-indigo-950",
  dark: "bg-gradient-to-br from-slate-200 via-slate-100 to-zinc-300 text-slate-900",
  fairy: "bg-gradient-to-br from-rose-100 via-pink-50 to-rose-200 text-rose-950",
  fighting: "bg-gradient-to-br from-red-100 via-orange-50 to-red-200 text-red-950",
  poison: "bg-gradient-to-br from-purple-100 via-fuchsia-50 to-purple-200 text-purple-950",
  ground: "bg-gradient-to-br from-yellow-100 via-amber-50 to-yellow-200 text-yellow-950",
  flying: "bg-gradient-to-br from-blue-100 via-sky-50 to-indigo-100 text-blue-950",
  bug: "bg-gradient-to-br from-lime-100 via-green-50 to-lime-200 text-lime-950",
  rock: "bg-gradient-to-br from-stone-200 via-amber-50 to-stone-300 text-stone-900",
  ghost: "bg-gradient-to-br from-violet-100 via-purple-50 to-indigo-200 text-violet-950",
  steel: "bg-gradient-to-br from-zinc-200 via-slate-100 to-zinc-300 text-zinc-900",
  normal: "bg-gradient-to-br from-neutral-100 via-stone-50 to-neutral-200 text-neutral-900",
};

const detailCache = new Map<string, PokemonDetail>();
const evolutionCache = new Map<number, EvolutionStage[]>();
const speciesCache = new Map<number, PokemonSpeciesInfo>();
const typeMemberCache = new Map<string, Set<number>>();
let indexCache: PokemonSummary[] | null = null;

function artworkUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
}

function spriteThumbUrl(id: number): string {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
}

function extractIdFromUrl(url: string): number {
  const match = url.match(/\/(\d+)\/?$/);
  return match ? Number(match[1]) : 0;
}

export interface SpecialModeFilter {
  id: FormCategory;
  label: string;
  hint: string;
}

export const SPECIAL_MODES: SpecialModeFilter[] = [
  { id: "hisui", label: "Hisui (Masa Lalu)", hint: "Legends: Arceus" },
  { id: "mega", label: "Mega & Primal", hint: "Gen 6" },
  { id: "gmax", label: "Gigantamax", hint: "Gen 8" },
  { id: "regional", label: "Alola / Galar / Paldea", hint: "Regional" },
];

export function detectFormCategory(name: string, id: number): FormCategory | null {
  const lower = name.toLowerCase();
  if (lower.includes("-hisui") || (id >= 899 && id <= 905)) return "hisui";
  if (lower.includes("-mega") || lower.includes("-primal")) return "mega";
  if (lower.includes("-gmax")) return "gmax";
  if (
    lower.includes("-alola") ||
    lower.includes("-galar") ||
    lower.includes("-paldea")
  ) {
    return "regional";
  }
  return null;
}

export function formatVarietyLabel(name: string, isDefault: boolean): string {
  if (isDefault) return "Normal";
  const lower = name.toLowerCase();
  if (lower.endsWith("-mega-x")) return "Mega X";
  if (lower.endsWith("-mega-y")) return "Mega Y";
  if (lower.endsWith("-mega")) return "Mega";
  if (lower.endsWith("-primal")) return "Primal";
  if (lower.endsWith("-gmax")) return "Gigantamax";
  if (lower.includes("-hisui")) return "Hisui";
  if (lower.includes("-alola")) return "Alola";
  if (lower.includes("-galar")) return "Galar";
  if (lower.includes("-paldea")) return "Paldea";
  const parts = name.split("-");
  const suffix = parts.slice(1).join(" ");
  return suffix
    ? suffix.replace(/\b\w/g, (c) => c.toUpperCase())
    : "Form";
}

export async function fetchAllPokemonIndex(): Promise<PokemonSummary[]> {
  if (indexCache) return indexCache;

  const res = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1350&offset=0");
  if (!res.ok) {
    throw new Error("Gagal memuat indeks Pokédex dari PokéAPI");
  }
  const json = (await res.json()) as {
    results: Array<{ name: string; url: string }>;
  };

  indexCache = json.results
    .map((item) => {
      const id = extractIdFromUrl(item.url);
      const formCategory = detectFormCategory(item.name, id);
      return {
        id,
        name: item.name,
        artwork: artworkUrl(id),
        thumb: spriteThumbUrl(id),
        formCategory,
      };
    })
    .filter((p) => (p.id >= 1 && p.id <= 1025) || p.formCategory !== null);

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
    if (id > 0) ids.add(id);
  }
  typeMemberCache.set(key, ids);
  return ids;
}

interface RawPokeApiResponse {
  id: number;
  name: string;
  height: number;
  weight: number;
  species?: { url: string };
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
  const speciesId = raw.species?.url ? extractIdFromUrl(raw.species.url) : raw.id;

  return {
    id: raw.id,
    speciesId: speciesId > 0 ? speciesId : raw.id,
    name: raw.name,
    formCategory: detectFormCategory(raw.name, raw.id),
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

const SESSION_DETAIL_PREFIX = "pv_detail_v1_";

export async function fetchPokemonDetail(nameOrId: string | number): Promise<PokemonDetail> {
  const key = String(nameOrId).trim().toLowerCase();
  const cached = detailCache.get(key);
  if (cached) return cached;

  try {
    const rawStored = sessionStorage.getItem(SESSION_DETAIL_PREFIX + key);
    if (rawStored) {
      const parsed = JSON.parse(rawStored) as PokemonDetail;
      detailCache.set(String(parsed.id), parsed);
      detailCache.set(parsed.name.toLowerCase(), parsed);
      return parsed;
    }
  } catch {
    // Ignore storage access errors
  }

  const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(key)}`);
  if (!res.ok) {
    throw new Error(`Pokémon "${nameOrId}" tidak ditemukan`);
  }
  const raw = (await res.json()) as RawPokeApiResponse;
  const normalized = normalizePokemon(raw);
  detailCache.set(String(normalized.id), normalized);
  detailCache.set(normalized.name.toLowerCase(), normalized);
  try {
    sessionStorage.setItem(SESSION_DETAIL_PREFIX + normalized.id, JSON.stringify(normalized));
  } catch {
    // Ignore sessionStorage quota limits
  }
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

function cleanFlavorText(text: string): string {
  return text.replace(/[\f\n\r]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export async function fetchSpeciesInfo(speciesId: number): Promise<PokemonSpeciesInfo> {
  const cached = speciesCache.get(speciesId);
  if (cached) return cached;

  const speciesRes = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${speciesId}`);
  if (!speciesRes.ok) {
    return { genus: "", flavorText: "", evolutions: [], varieties: [] };
  }

  const speciesJson = (await speciesRes.json()) as {
    genera?: Array<{ genus: string; language: { name: string } }>;
    flavor_text_entries?: Array<{ flavor_text: string; language: { name: string } }>;
    evolution_chain?: { url?: string };
    varieties?: Array<{ is_default: boolean; pokemon: { name: string; url: string } }>;
  };

  const genus =
    speciesJson.genera?.find((g) => g.language.name === "en")?.genus ?? "";

  const enEntries =
    speciesJson.flavor_text_entries?.filter((e) => e.language.name === "en") ?? [];
  const rawFlavor = enEntries[enEntries.length - 1]?.flavor_text ?? "";
  const flavorText = rawFlavor ? cleanFlavorText(rawFlavor) : "";

  const varieties: PokemonVariety[] = (speciesJson.varieties ?? [])
    .map((v) => ({
      id: extractIdFromUrl(v.pokemon.url),
      name: v.pokemon.name,
      label: formatVarietyLabel(v.pokemon.name, v.is_default),
      isDefault: v.is_default,
    }))
    .filter((v) => v.id > 0);

  let evolutions = evolutionCache.get(speciesId) ?? [];
  const chainUrl = speciesJson.evolution_chain?.url;
  if (evolutions.length === 0 && chainUrl) {
    const chainRes = await fetch(chainUrl);
    if (chainRes.ok) {
      const chainJson = (await chainRes.json()) as { chain?: EvolutionNode };
      if (chainJson.chain) {
        evolutions = flattenEvolutionTree(chainJson.chain);
        for (const s of evolutions) {
          evolutionCache.set(s.id, evolutions);
        }
      }
    }
  }

  const info: PokemonSpeciesInfo = { genus, flavorText, evolutions, varieties };
  speciesCache.set(speciesId, info);
  return info;
}

export async function fetchEvolutionChain(pokemonId: number): Promise<EvolutionStage[]> {
  const info = await fetchSpeciesInfo(pokemonId);
  return info.evolutions;
}
