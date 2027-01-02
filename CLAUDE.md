# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

NetStack is a client-side network sizing calculator supporting four modes: **Ethernet** (Dell Leaf-Spine + OOB under SONiC), **FC SAN** (Brocade Fibre Channel fabrics), **Converged** (combined Ethernet + FC in a single design — v3.0, in progress), and **HPC Cluster** (InfiniBand/Ethernet fat-tree compute and storage fabrics with phased growth, plus a frontend/OOB network — v7.0, speed range 100G-800G and Broadcom NICs — v7.1, multi-plane fabrics — v7.2, rail-optimized compute fabrics — v7.3, rail core tier — v7.4, Dragonfly+ — v7.5). It takes server count and connectivity inputs and produces a Bill of Materials with topology diagrams. No backend — pure browser PWA deployed to GitHub Pages with offline support via Workbox service worker.

**Status**: v2.0 shipped (Ethernet + FC SAN complete), v3.0 in progress (converged mode), v7.0 HPC Cluster and v7.1 (100G-800G link speeds, 19 NICs incl. Broadcom, in-app Reference page) on branch `feat/hpc-cluster-mode`, v7.2 multi-plane fabrics (ADR-0029) on branch `feat/hpc-multi-plane`, v7.3 rail-optimized compute fabrics (ADR-0030) on branch `feat/hpc-rail-optimized`, v7.4 rail core tier and DGX GB200 preset (ADR-0031) on branch `feat/hpc-rail-core`, v7.5 Dragonfly+ compute fabric (ADR-0032) on branch `feat/hpc-dragonfly`.

## Build & Test Commands

```bash
# Install dependencies
npm install

# Development server
npx vite dev

# Type checking
npx tsc --noEmit

# Run all tests
npx vitest run

# Run a single test file
npx vitest run src/domain/engine/sizing.test.ts

# Build for production
npx vite build

# Preview production build
npx vite preview
```

## Architecture

The codebase follows a strict layered architecture with one-way imports:

```
Domain (pure TS, no React) → Store (Zustand) → Features (React components)
```

### Domain Layer (`src/domain/`)

Pure TypeScript — zero React dependencies. Testable in isolation with Vitest (node environment). The Ethernet and FC domains are kept as **parallel architectures** per ADR-0009 — separate catalog/schemas/engine with no shared generics.

#### Ethernet Domain

- **`catalog/`** — Hardware specs as typed constants (`SWITCH_CATALOG`, `CABLE_CATALOG`), plus JSON override loader for extensibility
- **`schemas/`** — Zod v4 schemas as the single source of truth for types. All TypeScript types are inferred via `z.infer<>`, never declared separately
- **`engine/`** — Sizing logic: `calculateBOM(input: SizingInput): NetworkBOM` — a pure function with no side effects

#### FC SAN Domain

- **`catalog/brocade.ts`** — `FC_SWITCH_CATALOG` (9 Brocade models) and `FC_OPTICS_CATALOG` (SFPs/QSFPs by speed)
- **`schemas/fc-input.ts`** — `FCSizingInput` Zod schema for FC fabric inputs
- **`engine/fc-sizing.ts`** — `calculateFCBOM()` pure function for Brocade fabric sizing

#### Converged Domain (v3.0 — in progress)

- **`schemas/converged-input.ts`** — `ConvergedSizingInput` schema combining Ethernet + FC inputs
- **`engine/converged-sizing.ts`** — Converged engine orchestrating both sizing functions

#### HPC Domain (v7.0)

Parallel to Ethernet and FC (ADR-0024); `calculateBOM`, `calculateThreeTierBOM`, `calculateFCBOM` and `calculateConvergedBOM` are untouched.

- **`catalog/hpc.ts`** — `HPC_SWITCH_CATALOG` (21 NVIDIA/Dell models), `HPC_NIC_CATALOG` (19 NICs: ConnectX-6/7/8/9, BlueField-3, Broadcom Thor), `HPC_REACH_M`; types in `catalog/hpc-types.ts`
- **`schemas/hpc-input.ts`**, **`schemas/hpc-bom.ts`** — `HPCSizingInput` and `HPCBOM` Zod schemas; `DEFAULT_HPC_INPUT` in `schemas/defaults.ts`
- **`engine/hpc/fat-tree.ts`** — `designFatTree()` radix-driven fat-tree design (ADR-0027)
- **`engine/hpc/phases.ts`** — `builtSwitches()` / `diffCounts()` for phased growth (ADR-0025)
- **`engine/hpc/cabling.ts`** — links, cables and optics per tier and cable medium
- **`engine/hpc-sizing.ts`** — `calculateHPCBOM()` composes the fabric engines and the existing `calculateBOM()` for the frontend

### Store Layer (`src/store/`)

- Ethernet, FC and converged input stores clamp numbers on `setInput` and validate stored state through `domain/schemas/parse-input.ts`; forms use the shared `features/input/useInputSync.ts`
- `inputStore` — persisted to localStorage (Ethernet user inputs)
- `resultStore` — derived (recomputed from inputStore on every change via Zustand subscription)
- `fcInputStore` — persisted to localStorage (FC SAN user inputs)
- `fcResultStore` — derived (recomputed from fcInputStore)
- `convergedInputStore` — persisted (converged mode inputs, v3.0)
- `convergedResultStore` — derived (converged mode results, v3.0)
- `hpcInputStore` — persisted to localStorage, version 2 (HPC Cluster user inputs; v1 states keep their models and gain a link speed; rehydrate is validated)
- `hpcResultStore` — derived (recomputed from hpcInputStore)

### Features Layer (`src/features/`)

React components organized by feature: input form, BOM panel, topology diagram, rack elevation, export.

## Hardware Catalog

### Ethernet — Dell Switches (5 models)

| Model | Role | Downlink Ports | Uplink Ports | Power |
|-------|------|----------------|--------------|-------|
| S5248F-ON | Leaf | 48×25G SFP28 | 4×100G QSFP28 | 647W |
| S5232F-ON | Spine | 32×100G QSFP28 | — | 635W |
| S5224F-ON | Leaf | 24×25G SFP28 | 4×100G QSFP28 | 455W |
| S5212F-ON | Leaf | 12×25G SFP28 | 3×100G QSFP28 | 304W |
| S3248T-ON | OOB | 48×1G RJ45 | 4×10G | 550W |

### FC SAN — Brocade Switches (9 models)

| Model | Gen | Speed | Total Ports | Base Ports | POD |
|-------|-----|-------|-------------|------------|-----|
| G610 | Gen6 | 32G | 24 | 24 | No |
| G620 | Gen6 | 32G | 64 | 24 | Yes |
| G630 | Gen6 | 32G | 128 | 48 | Yes |
| G720 | Gen7 | 64G | 64 | 24 | Yes |
| G730 | Gen7 | 64G | 128 | 48 | Yes |
| X6-4 | Gen6 | 32G | 192 | 48 | Yes |
| X6-8 | Gen6 | 32G | 384 | 96 | Yes |
| X7-4 | Gen7 | 64G | 192 | 48 | Yes |
| X7-8 | Gen7 | 64G | 384 | 96 | Yes |

### HPC — Switches (21 models) and NICs (19), `src/domain/catalog/hpc.ts`

One link speed per fabric: `linkSpeedGbps` ∈ 100/200/400/800. 1.6T switches are sized as 128×800G (ADR-0028).

| Top speed | Switches (most also run lower speeds by breakout) |
|-----------|----------|
| 100G | NVIDIA SB7800 (IB), SN2700, SN4600C; Dell S5232F-ON, Z9264F-ON |
| 200G | NVIDIA QM8700/QM8790 (IB), SN3700 |
| 400G | NVIDIA QM9700/QM9790 (IB), SN4700, SN5400; Dell Z9332F-ON, Z9432F-ON |
| 800G | NVIDIA Q3400-RA (IB), Q3400-RD (IB, unverified), SN5600, SN5610, SN6600 (1.6T cages); Dell Z9864F-ON, Z9964F-ON (1.6T cages) |

NICs: NVIDIA ConnectX-6 (3 variants incl. Dx), ConnectX-7 (3), ConnectX-8 (3), ConnectX-9 (2), BlueField-3 (3); Broadcom Thor (5, Ethernet only). Only CX6DX-100 is unverified. Q3200-RA is excluded (two independent 36-port switches in one chassis). Full values and sources: `docs/reference/hpc-ai-hardware-catalog.md` and `docs/reference/connectors-optics-cables.md`, audit catalogs with ✅/⚠️/❌ marks that stay in the repo for support and developers (Ethernet and FC: `docs/reference/ethernet-hardware-catalog.md`, `fc-hardware-catalog.md`). The app's Reference page (`#/reference`, `src/features/reference/`) instead renders presales guides from `src/features/reference/guides/<locale>/<page>.md` (en, fr, de, it; pages per mode in `guides/index.ts`): never hardcode catalog values in them, use fenced `netstack` directives (`<kind> <family>`, kind models|specs|reach, families in `guides/families.ts`, followed by `- **<modelId>**: text` when-lines) and inline `{{source:key}}` tokens (grammar in `guides/directives.ts`); `guides/content.test.ts` checks content and locale parity. Every PDF ends with a Sources page built from the BOM's models (`src/features/export/sources.ts`, ADR-0026 amendment).

## Sizing Formulas

- **Racks**: `ceil(totalServers / serversPerRack)`
- **Leafs**: `2 × racks` (redundant ToR pair)
- **Spines**: `max(2, ceil((leafSwitches + borderLeafSwitches) / 32))` (see ADR-0011); each border leaf has `min(spines, its uplink ports)` cables
- **OOB**: `racks × ceil((serversPerRack + 2) / 48)` — alert when ports > 48
- **Cables**: computed from link counts, not port sums (avoids off-by-2 error); lengths are the run + 15%, rounded up to 1/3/5/10 m, or to a whole metre above 10 m
- **Network racks**: `packRacks()` in `engine/rack-packing.ts`, used by the engines (count) and the rack drawings (contents)
- **FC ISLs**: `max(switchesPerFabric, ceil(hostPortsPerFabric / 7))` for multi-switch fabrics (see ADR-0010)
- **Oversubscription**: required field on every BOM output

### HPC fat tree (ADR-0027)

- **Leaf split**: `down = floor(k·b / (b+1))`, `up = k − down`, aligned to cages (64 ports: 32/32 at 1:1; QM9700 at 4:1: 50/14, ADR-0027 amendment)
- **Upper tier**: smallest divisor of the uplinks per lower switch that is at least `ceil(lowerCount · uplinks / upperRadix)`; the minimum of 2 spines is applied before rounding; `HPC_SPINE_ROUNDING` advisory when inflated
- **Levels**: 2 when `endpoints ≤ spineRadix · down`, else 3 up to `spineRadix · floor(spineRadix/2) · down`, else `null` (`HPC_FABRIC_CAPACITY_EXCEEDED`)
- **3 levels**: `leafsPerPod = floor(spineRadix/2)`, `pods = ceil(leafs / leafsPerPod)`, `aggregations = pods · up`
- **Phases**: to order = built(after) − built(before) on the target structure; spine policy `day-one` or `pro-rata` (`HPC_RECABLING_REQUIRED`)
- **Planes**: per-plane fat-tree × P (ADR-0029); links per node must divide by P (`HPC_PLANE_SPLIT_UNEVEN`)
- **Rail-optimized**: compute only, leafs per started SU; 2 levels with spines by divisor rule (ADR-0030), 3 levels (pods, pod spines, core, `HPC_RAIL_POD_LIMIT`) above one spine radix of leafs or with `rail.podLeafs` (ADR-0031)
- **Dragonfly+**: InfiniBand compute only; `S = spinesPerGroup ?? up`, `lps = floor(up/S)`, `L = leafsPerGroup ?? floor(floor(R/2)/lps)`; `groups = ceil(leafs/L)`, global ports per group `G = S·(R − L·lps)`, max groups `G+1`, pair links `floor(G/(groups−1))` (`HPC_DRAGONFLY_GROUP_LIMIT`, ADR-0032)
- Default fixture (QM9700, 1:1, target 1024, quote 256): 32 target leafs, 16 spines; 8 leafs to order

## Key Conventions

- **TypeScript strict** — no `any`, ever. Equipment modeled with interfaces.
- **Types from Zod** — use `z.infer<typeof Schema>`, never declare types separately from schemas.
- **ConstraintViolation** — domain errors are typed discriminated unions (`OOB_PORT_SATURATION`, `SPINE_CAPACITY_EXCEEDED`, `DAC_DISTANCE_ADVISORY`), never raw strings.
- **Zustand selectors** — always use `useShallow` from `zustand/shallow` to avoid infinite render loops.
- **Tailwind v4** — uses `@tailwindcss/vite` plugin, no `tailwind.config.js` or PostCSS config.
- **@react-pdf/renderer** — for PDF generation (not `react-pdf` which is a viewer). Must be lazy-loaded.
- **@xyflow/react** — for topology diagrams (not the deprecated `reactflow` package).
- **i18n** — FR, EN, DE, IT with language switcher.
- **Theme** — light/dark mode with system preference detection; style C tokens in src/index.css: role colours `--role-<name>` (+ `-to`), `bg-role-*` / `role-gradient-*`; white text AA guarded by src/index.css.test.ts.
- **`vite-plugin-pwa`** — PWA with Workbox service worker, prompt-based updates for offline support.
- **FC parallel domain** — separate catalog/schemas/engine per ADR-0009, no shared generics between Ethernet and FC.
- **3D rack view** — `src/features/rack-elevation/three/`, plain `three` (no React wrapper), lazy-loaded through `RackStage`; off by default (`rackViewStore`). Racks come from the same builders as 2D (`rackRow.ts`); cables come from the BOM (`rackCables.ts`).
- **Switch positioning** — ToR/MoR/BoR selector affects rack elevation layout and cable distance advisory.

## Planning

Project planning lives in `.planning/`:

- `PROJECT.md` — project charter and requirements overview
- `REQUIREMENTS.md` — v1/v2/v3 requirements with REQ-IDs and phase traceability, including v3.0 converged requirements (CONV-01 through CONV-12)
- `ROADMAP.md` — 17 phases across 4 milestones (v1.0, v1.1, v2.0, v3.0)
- `STATE.md` — current progress and accumulated context
- `research/` — stack, features, architecture, pitfalls research
- `phases/` — per-phase plans, research, and execution summaries

---

<!-- rtk-instructions v2 -->
# RTK (Rust Token Killer) - Token-Optimized Commands

## Golden Rule

**Always prefix commands with `rtk`**. If RTK has a dedicated filter, it uses it. If not, it passes through unchanged. This means RTK is always safe to use.

**Important**: Even in command chains with `&&`, use `rtk`:

```bash
# ❌ Wrong
git add . && git commit -m "msg" && git push

# ✅ Correct
rtk git add . && rtk git commit -m "msg" && rtk git push
```

## RTK Commands by Workflow

### Build & Compile (80-90% savings)

```bash
rtk cargo build         # Cargo build output
rtk cargo check         # Cargo check output
rtk cargo clippy        # Clippy warnings grouped by file (80%)
rtk tsc                 # TypeScript errors grouped by file/code (83%)
rtk lint                # ESLint/Biome violations grouped (84%)
rtk prettier --check    # Files needing format only (70%)
rtk next build          # Next.js build with route metrics (87%)
```

### Test (90-99% savings)

```bash
rtk cargo test          # Cargo test failures only (90%)
rtk vitest run          # Vitest failures only (99.5%)
rtk playwright test     # Playwright failures only (94%)
rtk test <cmd>          # Generic test wrapper - failures only
```

### Git (59-80% savings)

```bash
rtk git status          # Compact status
rtk git log             # Compact log (works with all git flags)
rtk git diff            # Compact diff (80%)
rtk git show            # Compact show (80%)
rtk git add             # Ultra-compact confirmations (59%)
rtk git commit          # Ultra-compact confirmations (59%)
rtk git push            # Ultra-compact confirmations
rtk git pull            # Ultra-compact confirmations
rtk git branch          # Compact branch list
rtk git fetch           # Compact fetch
rtk git stash           # Compact stash
rtk git worktree        # Compact worktree
```

Note: Git passthrough works for ALL subcommands, even those not explicitly listed.

### GitHub (26-87% savings)

```bash
rtk gh pr view <num>    # Compact PR view (87%)
rtk gh pr checks        # Compact PR checks (79%)
rtk gh run list         # Compact workflow runs (82%)
rtk gh issue list       # Compact issue list (80%)
rtk gh api              # Compact API responses (26%)
```

### JavaScript/TypeScript Tooling (70-90% savings)

```bash
rtk pnpm list           # Compact dependency tree (70%)
rtk pnpm outdated       # Compact outdated packages (80%)
rtk pnpm install        # Compact install output (90%)
rtk npm run <script>    # Compact npm script output
rtk npx <cmd>           # Compact npx command output
rtk prisma              # Prisma without ASCII art (88%)
```

### Files & Search (60-75% savings)

```bash
rtk ls <path>           # Tree format, compact (65%)
rtk read <file>         # Code reading with filtering (60%)
rtk grep <pattern>      # Search grouped by file (75%)
rtk find <pattern>      # Find grouped by directory (70%)
```

### Analysis & Debug (70-90% savings)

```bash
rtk err <cmd>           # Filter errors only from any command
rtk log <file>          # Deduplicated logs with counts
rtk json <file>         # JSON structure without values
rtk deps                # Dependency overview
rtk env                 # Environment variables compact
rtk summary <cmd>       # Smart summary of command output
rtk diff                # Ultra-compact diffs
```

### Infrastructure (85% savings)

```bash
rtk docker ps           # Compact container list
rtk docker images       # Compact image list
rtk docker logs <c>     # Deduplicated logs
rtk kubectl get         # Compact resource list
rtk kubectl logs        # Deduplicated pod logs
```

### Network (65-70% savings)

```bash
rtk curl <url>          # Compact HTTP responses (70%)
rtk wget <url>          # Compact download output (65%)
```

### Meta Commands

```bash
rtk gain                # View token savings statistics
rtk gain --history      # View command history with savings
rtk discover            # Analyze Claude Code sessions for missed RTK usage
rtk proxy <cmd>         # Run command without filtering (for debugging)
rtk init                # Add RTK instructions to CLAUDE.md
rtk init --global       # Add RTK to ~/.claude/CLAUDE.md
```

## Token Savings Overview

| Category | Commands | Typical Savings |
|----------|----------|-----------------|
| Tests | vitest, playwright, cargo test | 90-99% |
| Build | next, tsc, lint, prettier | 70-87% |
| Git | status, log, diff, add, commit | 59-80% |
| GitHub | gh pr, gh run, gh issue | 26-87% |
| Package Managers | pnpm, npm, npx | 70-90% |
| Files | ls, read, grep, find | 60-75% |
| Infrastructure | docker, kubectl | 85% |
| Network | curl, wget | 65-70% |

Overall average: **60-90% token reduction** on common development operations.
<!-- /rtk-instructions -->
