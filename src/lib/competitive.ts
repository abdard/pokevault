import type { PokemonDetail } from "./pokeapi";

export type StatKey = "hp" | "attack" | "defense" | "special-attack" | "special-defense" | "speed";

export type StatSpread = Record<StatKey, number>;

export interface NatureInfo {
  name: string;
  plus: StatKey | null;
  minus: StatKey | null;
}

export interface ZCrystalInfo {
  name: string;
  type: string;
  zMove: string;
}

export const TERA_TYPES = [
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
  "stellar",
] as const;

export const Z_CRYSTALS: ZCrystalInfo[] = [
  { name: "Normalium Z", type: "normal", zMove: "Breakneck Blitz" },
  { name: "Firium Z", type: "fire", zMove: "Inferno Overdrive" },
  { name: "Waterium Z", type: "water", zMove: "Hydro Vortex" },
  { name: "Electrium Z", type: "electric", zMove: "Gigavolt Havoc" },
  { name: "Grassium Z", type: "grass", zMove: "Bloom Doom" },
  { name: "Icium Z", type: "ice", zMove: "Subzero Slammer" },
  { name: "Fightinium Z", type: "fighting", zMove: "All-Out Pummeling" },
  { name: "Poisonium Z", type: "poison", zMove: "Acid Downpour" },
  { name: "Groundium Z", type: "ground", zMove: "Tectonic Rage" },
  { name: "Flyinium Z", type: "flying", zMove: "Supersonic Skystrike" },
  { name: "Psychium Z", type: "psychic", zMove: "Shattered Psyche" },
  { name: "Buginium Z", type: "bug", zMove: "Savage Spin-Out" },
  { name: "Rockium Z", type: "rock", zMove: "Continental Crush" },
  { name: "Ghostium Z", type: "ghost", zMove: "Never-Ending Nightmare" },
  { name: "Dragonium Z", type: "dragon", zMove: "Devastating Drake" },
  { name: "Darkinium Z", type: "dark", zMove: "Black Hole Eclipse" },
  { name: "Steelium Z", type: "steel", zMove: "Corkscrew Crash" },
  { name: "Fairium Z", type: "fairy", zMove: "Twinkle Tackle" },
];

export interface PokemonBuild {
  level: 50 | 100;
  nature: string;
  ability: string;
  ivs: StatSpread;
  evs: StatSpread;
  teraType?: string;
  zCrystal?: string;
  dynamax?: boolean;
}

export interface PartyMember extends PokemonDetail {
  build?: PokemonBuild;
}

export const STAT_KEYS: StatKey[] = [
  "hp",
  "attack",
  "defense",
  "special-attack",
  "special-defense",
  "speed",
];

export const SHOWDOWN_STAT_ABBR: Record<StatKey, string> = {
  hp: "HP",
  attack: "Atk",
  defense: "Def",
  "special-attack": "SpA",
  "special-defense": "SpD",
  speed: "Spe",
};

export const MAX_IV = 31;
export const MAX_EV_PER_STAT = 252;
export const MAX_TOTAL_EV = 510;

export const NATURES: NatureInfo[] = [
  { name: "Hardy", plus: null, minus: null },
  { name: "Lonely", plus: "attack", minus: "defense" },
  { name: "Brave", plus: "attack", minus: "speed" },
  { name: "Adamant", plus: "attack", minus: "special-attack" },
  { name: "Naughty", plus: "attack", minus: "special-defense" },
  { name: "Bold", plus: "defense", minus: "attack" },
  { name: "Docile", plus: null, minus: null },
  { name: "Relaxed", plus: "defense", minus: "speed" },
  { name: "Impish", plus: "defense", minus: "special-attack" },
  { name: "Lax", plus: "defense", minus: "special-defense" },
  { name: "Timid", plus: "speed", minus: "attack" },
  { name: "Hasty", plus: "speed", minus: "defense" },
  { name: "Serious", plus: null, minus: null },
  { name: "Jolly", plus: "speed", minus: "special-attack" },
  { name: "Naive", plus: "speed", minus: "special-defense" },
  { name: "Modest", plus: "special-attack", minus: "attack" },
  { name: "Mild", plus: "special-attack", minus: "defense" },
  { name: "Quiet", plus: "special-attack", minus: "speed" },
  { name: "Bashful", plus: null, minus: null },
  { name: "Rash", plus: "special-attack", minus: "special-defense" },
  { name: "Calm", plus: "special-defense", minus: "attack" },
  { name: "Gentle", plus: "special-defense", minus: "defense" },
  { name: "Sassy", plus: "special-defense", minus: "speed" },
  { name: "Careful", plus: "special-defense", minus: "special-attack" },
  { name: "Quirky", plus: null, minus: null },
];

const NATURE_MAP = new Map(NATURES.map((n) => [n.name, n]));

export function createZeroSpread(): StatSpread {
  return {
    hp: 0,
    attack: 0,
    defense: 0,
    "special-attack": 0,
    "special-defense": 0,
    speed: 0,
  };
}

export function createMaxIvSpread(): StatSpread {
  return {
    hp: MAX_IV,
    attack: MAX_IV,
    defense: MAX_IV,
    "special-attack": MAX_IV,
    "special-defense": MAX_IV,
    speed: MAX_IV,
  };
}

export function createDefaultBuild(defaultAbility = ""): PokemonBuild {
  return {
    level: 50,
    nature: "Hardy",
    ability: defaultAbility,
    ivs: createMaxIvSpread(),
    evs: createZeroSpread(),
    teraType: "",
    zCrystal: "",
    dynamax: false,
  };
}

export function getTotalEvs(evs: StatSpread): number {
  return STAT_KEYS.reduce((sum, key) => sum + (evs[key] || 0), 0);
}

export function clampIv(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_IV, Math.round(value)));
}

export function clampEvChange(evs: StatSpread, key: StatKey, nextValue: number): StatSpread {
  const safe = Number.isFinite(nextValue) ? Math.max(0, Math.min(MAX_EV_PER_STAT, Math.round(nextValue))) : 0;
  const otherTotal = getTotalEvs(evs) - (evs[key] || 0);
  const allowed = Math.max(0, Math.min(MAX_EV_PER_STAT, MAX_TOTAL_EV - otherTotal));
  return { ...evs, [key]: Math.min(safe, allowed) };
}

export function getNatureMultiplier(natureName: string, stat: StatKey): number {
  const nature = NATURE_MAP.get(natureName);
  if (!nature || stat === "hp") return 1;
  if (nature.plus === stat) return 1.1;
  if (nature.minus === stat) return 0.9;
  return 1;
}

export function formatNatureLabel(nature: NatureInfo): string {
  if (!nature.plus || !nature.minus) return `${nature.name} (Netral)`;
  return `${nature.name} (+${SHOWDOWN_STAT_ABBR[nature.plus]}, -${SHOWDOWN_STAT_ABBR[nature.minus]})`;
}

/**
 * Official Gen 3-9 Pokémon stat formula.
 * Shedinja (base HP === 1) always has 1 HP regardless of IV/EV/Level.
 */
export function calculateSingleStat(
  base: number,
  iv: number,
  ev: number,
  level: 50 | 100,
  stat: StatKey,
  natureName: string
): number {
  const evBonus = Math.floor(ev / 4);
  if (stat === "hp") {
    if (base === 1) return 1;
    return Math.floor(((2 * base + iv + evBonus) * level) / 100) + level + 10;
  }
  const raw = Math.floor(((2 * base + iv + evBonus) * level) / 100) + 5;
  return Math.floor(raw * getNatureMultiplier(natureName, stat));
}

export function calculateFinalStats(pokemon: PokemonDetail, build: PokemonBuild): StatSpread {
  const out = createZeroSpread();
  for (const s of pokemon.stats) {
    const key = s.name as StatKey;
    if (STAT_KEYS.includes(key)) {
      let value = calculateSingleStat(
        s.value,
        build.ivs[key] ?? MAX_IV,
        build.evs[key] ?? 0,
        build.level,
        key,
        build.nature
      );
      // Gen 8 Dynamax (Max Level 10) doubles HP (Shedinja stays 1 HP)
      if (key === "hp" && build.dynamax && s.value !== 1) {
        value *= 2;
      }
      out[key] = value;
    }
  }
  return out;
}

export interface CompetitivePreset {
  id: string;
  label: string;
  apply: (current: PokemonBuild) => PokemonBuild;
}

export const COMPETITIVE_PRESETS: CompetitivePreset[] = [
  {
    id: "phys",
    label: "Physical",
    apply: (b) => ({
      ...b,
      nature: "Jolly",
      ivs: createMaxIvSpread(),
      evs: { hp: 4, attack: 252, defense: 0, "special-attack": 0, "special-defense": 0, speed: 252 },
    }),
  },
  {
    id: "spec",
    label: "Special",
    apply: (b) => ({
      ...b,
      nature: "Timid",
      ivs: { ...createMaxIvSpread(), attack: 0 },
      evs: { hp: 4, attack: 0, defense: 0, "special-attack": 252, "special-defense": 0, speed: 252 },
    }),
  },
  {
    id: "bulky",
    label: "Bulky",
    apply: (b) => ({
      ...b,
      nature: "Bold",
      ivs: { ...createMaxIvSpread(), attack: 0 },
      evs: { hp: 252, attack: 0, defense: 128, "special-attack": 0, "special-defense": 128, speed: 0 },
    }),
  },
  {
    id: "trick-room",
    label: "Trick Room",
    apply: (b) => ({
      ...b,
      nature: "Brave",
      ivs: { ...createMaxIvSpread(), speed: 0 },
      evs: { hp: 252, attack: 252, defense: 4, "special-attack": 0, "special-defense": 0, speed: 0 },
    }),
  },
  {
    id: "reset",
    label: "Reset",
    apply: (b) => ({
      ...b,
      nature: "Hardy",
      ivs: createMaxIvSpread(),
      evs: createZeroSpread(),
      teraType: "",
      zCrystal: "",
      dynamax: false,
    }),
  },
];

function titleCase(str: string): string {
  return str
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function summarizeEvs(evs: StatSpread): string {
  const parts = STAT_KEYS.filter((k) => evs[k] > 0).map((k) => `${evs[k]} ${SHOWDOWN_STAT_ABBR[k]}`);
  return parts.length > 0 ? parts.join(" / ") : "0 EV";
}

export function formatShowdownSet(pokemon: PokemonDetail, build: PokemonBuild): string {
  const header = build.zCrystal
    ? `${titleCase(pokemon.name)} @ ${build.zCrystal}`
    : titleCase(pokemon.name);
  const lines: string[] = [header];

  const ability = build.ability || pokemon.abilities[0];
  if (ability) {
    lines.push(`Ability: ${titleCase(ability)}`);
  }

  lines.push(`Level: ${build.level}`);

  if (build.teraType) {
    lines.push(`Tera Type: ${titleCase(build.teraType)}`);
  }

  const evParts = STAT_KEYS.filter((k) => build.evs[k] > 0).map(
    (k) => `${build.evs[k]} ${SHOWDOWN_STAT_ABBR[k]}`
  );
  if (evParts.length > 0) {
    lines.push(`EVs: ${evParts.join(" / ")}`);
  }

  lines.push(`${build.nature} Nature`);

  const ivParts = STAT_KEYS.filter((k) => build.ivs[k] < MAX_IV).map(
    (k) => `${build.ivs[k]} ${SHOWDOWN_STAT_ABBR[k]}`
  );
  if (ivParts.length > 0) {
    lines.push(`IVs: ${ivParts.join(" / ")}`);
  }

  return lines.join("\n");
}

export function formatShowdownTeam(members: PartyMember[]): string {
  return members
    .map((m) => formatShowdownSet(m, m.build ?? createDefaultBuild(m.abilities[0] ?? "")))
    .join("\n\n");
}
