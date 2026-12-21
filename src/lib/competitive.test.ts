import { describe, expect, it } from "vitest";
import {
  MAX_TOTAL_EV,
  calculateFinalStats,
  calculateSingleStat,
  clampEvChange,
  clampIv,
  createDefaultBuild,
  createZeroSpread,
  formatShowdownSet,
  getTotalEvs,
} from "./competitive";
import type { PokemonDetail } from "./pokeapi";

const MOCK_GARCHOMP: PokemonDetail = {
  id: 445,
  name: "garchomp",
  artwork: "",
  shinyArtwork: "",
  cryUrl: null,
  types: ["dragon", "ground"],
  heightMeters: 1.9,
  weightKg: 95,
  abilities: ["sand veil", "rough skin"],
  stats: [
    { name: "hp", label: "HP", value: 108 },
    { name: "attack", label: "Attack", value: 130 },
    { name: "defense", label: "Defense", value: 95 },
    { name: "special-attack", label: "Sp. Atk", value: 80 },
    { name: "special-defense", label: "Sp. Def", value: 85 },
    { name: "speed", label: "Speed", value: 102 },
  ],
  totalStats: 600,
};

describe("competitive stat engine", () => {
  it("matches official Gen 3-9 VGC Lv.50 stats for Jolly 252 Atk / 252 Spe / 4 HP Garchomp", () => {
    expect(calculateSingleStat(108, 31, 4, 50, "hp", "Jolly")).toBe(184);
    expect(calculateSingleStat(130, 31, 252, 50, "attack", "Jolly")).toBe(182);
    expect(calculateSingleStat(102, 31, 252, 50, "speed", "Jolly")).toBe(169);
    expect(calculateSingleStat(80, 31, 0, 50, "special-attack", "Jolly")).toBe(90);
  });

  it("always keeps Shedinja HP at 1 regardless of level, IV, or EV", () => {
    expect(calculateSingleStat(1, 31, 252, 100, "hp", "Adamant")).toBe(1);
    expect(calculateSingleStat(1, 0, 0, 50, "hp", "Hardy")).toBe(1);
  });

  it("enforces 252 per-stat EV limit and 510 total EV cap", () => {
    let evs = createZeroSpread();
    evs = clampEvChange(evs, "attack", 300);
    expect(evs.attack).toBe(252);

    evs = clampEvChange(evs, "speed", 252);
    expect(evs.speed).toBe(252);

    evs = clampEvChange(evs, "hp", 252);
    expect(evs.hp).toBe(6);
    expect(getTotalEvs(evs)).toBe(MAX_TOTAL_EV);
  });

  it("clamps IV values strictly between 0 and 31", () => {
    expect(clampIv(-5)).toBe(0);
    expect(clampIv(40)).toBe(31);
    expect(clampIv(15.6)).toBe(16);
  });

  it("exports valid Pokémon Showdown format including custom IVs", () => {
    const build = {
      ...createDefaultBuild("rough skin"),
      level: 50 as const,
      nature: "Jolly",
      evs: { hp: 4, attack: 252, defense: 0, "special-attack": 0, "special-defense": 0, speed: 252 },
      ivs: { hp: 31, attack: 31, defense: 31, "special-attack": 0, "special-defense": 31, speed: 31 },
    };

    const output = formatShowdownSet(MOCK_GARCHOMP, build);
    expect(output).toContain("Garchomp");
    expect(output).toContain("Ability: Rough Skin");
    expect(output).toContain("Level: 50");
    expect(output).toContain("EVs: 4 HP / 252 Atk / 252 Spe");
    expect(output).toContain("Jolly Nature");
    expect(output).toContain("IVs: 0 SpA");
  });

  it("doubles HP under Dynamax and includes Tera Type & Z-Crystal in Showdown export", () => {
    const build = {
      ...createDefaultBuild("rough skin"),
      level: 50 as const,
      nature: "Jolly",
      evs: { hp: 4, attack: 252, defense: 0, "special-attack": 0, "special-defense": 0, speed: 252 },
      teraType: "ground",
      zCrystal: "Dragonium Z",
      dynamax: true,
    };

    const stats = calculateFinalStats(MOCK_GARCHOMP, build);
    expect(stats.hp).toBe(368); // 184 * 2 under Dynamax

    const output = formatShowdownSet(MOCK_GARCHOMP, build);
    expect(output).toContain("Garchomp @ Dragonium Z");
    expect(output).toContain("Tera Type: Ground");
  });
});
