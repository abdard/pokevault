# PokéVault

PokéVault is a fast National Pokédex, 6-slot Party Builder, and competitive IV/EV stat calculator built on top of [PokéAPI](https://pokeapi.co/).

## Features

- **Full National Dex (Gen 1–9) & Special Forms**: Browse all 1,025 Pokémon plus dedicated filters and an in-modal Form Switcher for **Hisui** (*Legends: Arceus*), **Mega & Primal Evolution**, **Gigantamax**, and **Alola / Galar / Paldea** regional forms.
- **Detail Inspector**: Modern Rotom-Classic interface with dynamic 18-type hero themes, official artwork, Shiny toggle, original Pokémon Cry audio, **Dex Voice** (Web Speech API) reading official Pokédex entries, Prev/Next switcher, and a clickable Evolution Chain viewer.
- **Competitive IV / EV, Nature & Battle Gimmicks**: Real-time Gen 3–9 stat calculation for Level 50 (VGC) and Level 100, all 25 Natures, IV (`0–31`) & EV (`0–252`, total cap `510`) with 1-tap `Max/0`, plus **Terastallize (18 Tera Types + Stellar)**, **Dynamax (`HP ×2`)**, **18 Z-Crystals** (with Z-Move names), and one-click Pokémon Showdown export.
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
