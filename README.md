# PokéVault

PokéVault is a fast National Pokédex, 6-slot Party Builder, and competitive IV/EV stat calculator built on top of [PokéAPI](https://pokeapi.co/).

## Features

- **Full 1,025 National Dex (Gen 1–9)**: Browse all Pokémon immediately with generation tabs (Kanto through Paldea), element filtering, instant search by name or Dex number, and automatic progressive scrolling.
- **Detail Inspector**: Official artwork, Shiny toggle, original Pokémon Cry audio playback, Base Stats, abilities, Prev/Next switcher, and a clickable Evolution Chain viewer.
- **Competitive IV / EV & Nature Calculator**: Real-time Gen 3–9 stat calculation for Level 50 (VGC) and Level 100, all 25 Natures with `+10% / -10%` indicators, IV (`0–31`) and EV (`0–252`, total cap `510`) controls, quick presets (Physical, Special, Bulky, Trick Room), and one-click Pokémon Showdown set copy.
- **6-Slot Party Builder & Weakness Analyzer**: Save your team and each member's custom IV/EV build in `localStorage`, inspect live 18-type defensive weaknesses and resistances, and export the full squad in Pokémon Showdown format.
- **Side-by-Side Stat Compare**: Compare any two Pokémon with per-stat winner highlights.

## Tech stack

- React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons, PokéAPI v2.

## Local setup

```bash
pnpm install
pnpm dev
```

## Build

```bash
pnpm build
```
