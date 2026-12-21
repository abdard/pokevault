# PokéVault

PokéVault is a lightweight Pokédex, 6-slot Party Builder, and side-by-side Base Stat comparison web app powered by [PokéAPI](https://pokeapi.co/).

## Features

- Browse Pokémon with official artwork, element badges, and paginated loading backed by an in-memory client cache to avoid duplicate network requests.
- Search locally or press Enter to look up any Pokémon by name or National Dex number across 1,000+ PokéAPI entries.
- Inspect details including height, weight, abilities, base stat bars, total BST, Shiny artwork toggle, and a clickable Evolution Chain viewer.
- Build a 6-Pokémon Party saved in `localStorage` with combined team Base Stat Total and a live 18-type Team Weakness & Resistance Analyzer.
- Compare any two Pokémon side by side with per-stat winner highlights.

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
