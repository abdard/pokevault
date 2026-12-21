import { describe, expect, it } from "vitest";
import { analyzePartyBalance, getDefensiveMultiplier } from "./type-chart";
import type { PokemonDetail } from "./pokeapi";

function makePokemon(id: number, name: string, types: string[]): PokemonDetail {
  return {
    id,
    name,
    artwork: "",
    shinyArtwork: "",
    cryUrl: null,
    types,
    heightMeters: 1,
    weightKg: 10,
    abilities: [],
    stats: [],
    totalStats: 500,
  };
}

describe("18-type defensive effectiveness chart", () => {
  it("computes 4x weakness and 0x immunity for dual-type Fire/Flying", () => {
    expect(getDefensiveMultiplier("rock", ["fire", "flying"])).toBe(4);
    expect(getDefensiveMultiplier("ground", ["fire", "flying"])).toBe(0);
    expect(getDefensiveMultiplier("grass", ["fire", "flying"])).toBe(0.25);
  });

  it("identifies shared team weaknesses and resistances", () => {
    const party = [
      makePokemon(6, "charizard", ["fire", "flying"]),
      makePokemon(130, "gyarados", ["water", "flying"]),
    ];

    const balance = analyzePartyBalance(party);
    const electricWeak = balance.weaknesses.find((w) => w.type === "electric");
    const rockWeak = balance.weaknesses.find((w) => w.type === "rock");
    const groundResist = balance.resistances.find((r) => r.type === "ground");

    expect(electricWeak?.weakCount).toBe(2);
    expect(rockWeak?.weakCount).toBe(2);
    expect(groundResist?.resistCount).toBe(2);
  });
});
