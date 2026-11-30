# Presales Reference Guides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the audit documents in the Reference tab with presales "decision guides" in en, fr, de and it. The prose is in Markdown, and the cards and tables are generated from the code catalogs.

**Architecture:**
- `src/features/reference/guides/` holds:
  - the Markdown pages per locale;
  - a pure directive module (parse `netstack` fences and `{{…}}` tokens, resolve families against the catalogs);
  - React blocks (model cards, specs accordion, reach table).
- `ReferencePage` renders the guide pages for the active mode and locale.

**Tech Stack:** React 19, react-markdown (already installed), react-i18next, Vitest, Tailwind v4 style C (PR #36).

**Spec:** `docs/superpowers/specs/2026-11-30-reference-guides-design.md` (approved). Branch `feat/reference-guides`, stacked on `feat/visual-refresh`.

## Global Constraints

- **Pages and files:**
  - Pages per mode (spec §5.1):
    - Ethernet: `ethernet-guide`, `ethernet-cables`;
    - FC: `fc-guide`, `fc-optics`;
    - Converged: `ethernet-guide`, `fc-guide`, `ethernet-cables`, `fc-optics`;
    - HPC: `hpc-hardware`, `hpc-cables`, `hpc-architectures`.
  - Files live at `src/features/reference/guides/<locale>/<page>.md`, with locale ∈ `en`, `fr`, `de`, `it`. Missing locale content falls back to `en` at runtime.
- **Page structure:**
  - Guide pages: `## In brief`, `## Which model to choose?`, `## Cables and optics: what, when` (or a link line to the cables page), `## Full specifications` (collapsed).
  - Cables and optics pages: glossary plus reach blocks.
- **Directive:**
  - A fenced block with the info string `netstack`, holding exactly one line `<kind> <family>`, where kind ∈ `models | specs | reach`.
  - An unknown kind or family is a test failure. The block renders where it is placed.
- **Inline token:** `{{<source>:<key>…}}`, for example `{{reach:DAC:25}}`. It is substituted from the catalogs, and an unknown token is a test failure.
- **"When" lines:**
  - They immediately follow a `models` block, as `- **<modelId>**: <text>` with the catalog id verbatim.
  - Every model in a `models` block needs exactly one line.
  - The cards show the line, and the list itself is not rendered separately.
- **Data source:** the same exported catalogs the engines import:
  - `SWITCH_CATALOG`, `CABLE_CATALOG` (`hardware.ts`, `cables.ts`);
  - `FC_SWITCH_CATALOG`, `FC_OPTICS_CATALOG` (`brocade.ts`);
  - `HPC_SWITCH_CATALOG`, `HPC_NIC_CATALOG`, `HPC_REACH_M` (`hpc.ts`).

  The DAC reach per speed comes from `CABLE_CATALOG.DAC.maxDistanceBySpeed`, which is what `sizing.ts:154` uses.
- **No noise in guides:** no ✅, ⚠️ or ❌, no `src/`, no `http`, no `ADR`, and no figure typed in prose that exists in a catalog. Use tokens or blocks for those.
- **Sizing rules quoted in prose must match CLAUDE.md "Sizing Formulas":**
  - 2 leafs per rack;
  - spines `max(2, ceil(leafs/32))`;
  - OOB per rack;
  - FC, HPC fat-tree, rail, multi-plane and Dragonfly+ as written there.
- **Generated-block labels** (column headers, units, section titles that are not in Markdown) go in `src/i18n/locales/{en,fr,de,it}`, under the existing parity test.
- **Style C:**
  - each `##` section is a glass `Card`;
  - model cards use the `KpiTile`-like look with `RoleDot` (`src/components/ui/kpi-tile.tsx`, `src/lib/roleStyle.ts`);
  - the full specifications sit in `Accordion` (`src/components/ui/accordion.tsx`).
- **Keep:**
  - all panels mounted with `hidden="until-found"` (set imperatively, see `ReferencePage.tsx:77`);
  - the table region names;
  - `reference-docs.test.ts` unchanged.
- **Audit docs:** `docs/reference/*.md?raw` imports leave `ReferencePage.tsx`. The docs themselves are not edited.
- **Tooling and commits:**
  - Use `./node_modules/.bin/{vitest,tsc,biome,vite}`; `biome check . --diagnostic-level=error` must be clean.
  - Commit with `git commit -F <file>`, never squash, with these trailers verbatim:
    - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
    - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **A catalog model added later and absent from every family** silently never appears. Task 1 adds a test that every switch in each catalog belongs to at least one `specs` family.
2. **The language switches while on the Reference tab.** The page re-renders in the new locale, with no stale `en` text when that locale exists. Task 2 adds a test that renders in `fr` and asserts a French heading.
3. **Prose contradicting the engine** ("DAC up to 5 m" at 25G). Tokens remove typed figures; Task 2's lint test rejects `\d+\s?(m|W|G|U)\b` digits in prose lines outside tokens and code fences. Rule wording such as "2 leafs" is allowed through a short allowlist.
4. **Find-in-page across tabs and collapsed specs** keeps working. Task 2 keeps the existing `ReferencePage.test.tsx` `until-found` assertions.
5. **A converged user** sees both Ethernet and FC guides. Task 2 tests the converged mode tab list.

---

### Task 1: Guide engine (directives, tokens, families, blocks)

**Files:**
- Create in `src/features/reference/guides/`:
  - `directives.ts`, `directives.test.ts`;
  - `families.ts`;
  - `blocks.tsx`, `blocks.test.tsx`.
- Modify: `src/i18n/locales/*/` (labels).

**Interfaces:** Produces:
- `type Directive = { kind: 'models' | 'specs' | 'reach'; family: string }`.
- `parseDirective(src: string): Directive`, which throws on an unknown kind or family.
- `resolveToken(token: string): string`, which throws on unknown.
- `substituteTokens(md: string): string`.
- `whenLines(md: string, afterIndex: number): Record<string, string>`.
- `FAMILIES: Record<string, { kind: 'models' | 'specs' | 'reach'; entries: () => FamilyEntry[] }>`, where `FamilyEntry = { id: string; tone: Role; figures: { labelKey: string; value: string }[] }`.
- `GuideBlock({ directive, when }: { directive: Directive; when: Record<string, string> })`.

- [ ] **Step 1: Failing tests**
  - `parseDirective('models ethernet-leaf')` returns that directive.
  - `parseDirective('foo x')` and `parseDirective('models nope')` throw.
  - `resolveToken('reach:DAC:25')` equals `String(CABLE_CATALOG.DAC.maxDistanceBySpeed[25])`.
  - `resolveToken('reach:nope')` throws.
  - The `models ethernet-leaf` entries' port figures equal `SWITCH_CATALOG` values.
  - Every model id in `SWITCH_CATALOG`, `FC_SWITCH_CATALOG` and `HPC_SWITCH_CATALOG`, and every NIC in `HPC_NIC_CATALOG`, appears in at least one `specs` family (Review Focus 1).
  - `GuideBlock` for `models` renders one card per entry with its `when` text.
  - `GuideBlock` for `specs` renders a table inside an accordion.
  - Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - Families at minimum:
    - Ethernet: `ethernet-leaf`, `ethernet-spine`, `ethernet-oob`, `ethernet-3tier`, `ethernet-all`;
    - FC: `fc-switches`, `fc-directors`, `fc-all`;
    - HPC: `hpc-ib-switches`, `hpc-eth-switches`, `hpc-nics`;
    - reach: `reach ethernet`, `reach fc`, `reach hpc`.
  - The builder picks the 2–4 key figures per family.
- [ ] **Step 3: Run** vitest, tsc and biome.
- [ ] **Step 4: Commit** `feat(reference): guide directives and catalog blocks`.

### Task 2: ReferencePage on guides, with the Ethernet and FC English content

**Files:**
- Modify: `src/features/reference/ReferencePage.tsx`, `ReferencePage.test.tsx`.
- Create: `src/features/reference/guides/en/{ethernet-guide,ethernet-cables,fc-guide,fc-optics}.md`, `guides/index.ts` (the page registry per mode and locale, using `import.meta.glob('./*/*.md', { query: '?raw', eager: true })`), `guides/content.test.ts`.

**Interfaces:**
- Consumes Task 1.
- Produces `GUIDES_BY_MODE: Record<AppMode, readonly { id: string; labelKey: string }[]>` and `guideMarkdown(locale: string, id: string): string`, which falls back to `en`.

- [ ] **Step 1: Failing tests**
  - `ReferencePage`:
    - in Ethernet mode, the tabs are the `ethernet-guide` and `ethernet-cables` labels;
    - in converged mode there are 4 tabs (Review Focus 5);
    - no rendered text matches `/✅|⚠️|❌|src\/|https?:|ADR/`;
    - the `until-found` assertions are kept (Review Focus 4);
    - with i18n set to `fr`, the French heading of `ethernet-guide` shows. This is temporary: assert the `en` fallback until Task 4, then switch the assertion to French in Task 4 (Review Focus 2).
  - `content.test.ts`, for every `en` page:
    - each `netstack` fence parses;
    - each token resolves;
    - each `models` block has exactly one "when" line per entry;
    - the guide pages contain the 4 headings;
    - no noise pattern appears;
    - no typed figure appears outside tokens or fences (allowlist: `2 leafs`, `2 spines`, `1:1`, `4:1`; Review Focus 3).
  - Run them. Expected: FAIL.
- [ ] **Step 2: Implement** the page registry, the rendering (react-markdown with a `code` component override for `netstack` fences, `##` sections wrapped in `Card`), and the 4 English pages per spec §5.4 in presales language.
- [ ] **Step 3: Run** vitest, tsc, biome and `vite build`.
- [ ] **Step 4: Commit** `feat(reference): presales guides for Ethernet and FC`.

### Task 3: HPC English content

**Files:**
- Create: `src/features/reference/guides/en/{hpc-hardware,hpc-cables,hpc-architectures}.md`.
- Modify: `guides/index.ts` (HPC entries) and the tests.

- [ ] **Step 1: Failing test.** In HPC mode the tabs are the 3 HPC pages. `content.test.ts` now covers the HPC pages.
- [ ] **Step 2: Write the pages.**
  - **hpc-hardware:** choosing by speed and technology (IB vs Ethernet), with switch cards; NICs only in a `specs` block.
  - **hpc-cables:** DAC, ACC, AOC and optics, OSFP and QSFP, MPO; reach from `reach hpc`.
  - **hpc-architectures:**
    - fat-tree 2 and 3 levels;
    - multi-plane;
    - rail-optimized and SuperPOD presets;
    - rail core;
    - Dragonfly+ (InfiniBand only).

    The rules come from CLAUDE.md, and each architecture says "when to use it".
- [ ] **Step 3: Run** vitest, tsc and biome.
- [ ] **Step 4: Commit** `feat(reference): presales guides for HPC`.

### Task 4: French, German and Italian

**Files:**
- Create: `src/features/reference/guides/{fr,de,it}/*.md`, all 7 pages each.
- Modify: `content.test.ts` (it now loops over all locales) and `ReferencePage.test.tsx` (the French assertion).

- [ ] **Step 1: Failing test.** Locale parity: every locale has the same page set, the same `##` heading count and order, the same `netstack` fences in the same order, and the same "when" model ids. All content rules from Task 2 apply per locale. Run it. Expected: FAIL.
- [ ] **Step 2: Translate.** Use natural presales language per locale. Model and part names, tokens and fences stay verbatim.
- [ ] **Step 3: Run** vitest, tsc and biome.
- [ ] **Step 4: Commit** `feat(reference): guides in French, German and Italian`.

### Task 5: Docs

**Files:**
- `docs/userguide.md`: the Reference section now describes the presales guides, and says the audit catalogs stay in `docs/reference/` for support.
- `docs/CHANGELOG.md`: `[Unreleased]`.
- `CLAUDE.md`: replace the sentence about the Reference page rendering `docs/reference/*.md` with the guides location and the directive and token rules (one short paragraph).
- The spec Status becomes "Implemented 2026-11-30".

- [ ] **Step 1:** Edit the docs.
- [ ] **Step 2:** Run biome and `vite build`.
- [ ] **Step 3:** Commit `docs: presales reference guides`.
