# Presales Reference Guides — Design

**Date:** 2026-11-30
**Status:** Draft (builder check done)
**Branch:** `feat/reference-guides`, stacked on `feat/visual-refresh` (PR #36), because both touch `ReferencePage.tsx`.

## 1. Intent

The user says the Reference pages are hard to read. Today the app renders the repo's audit documents (`docs/reference/*.md`), which mix three readers:
- support, with the source audit: ✅/⚠️/❌ in every cell, conflicting figures in parentheses, HTTP 403 and mirror notes;
- developers, with `src/...` paths, ADR links, `verified` / `sourceUrl` fields and transcription notes;
- presales.

The user ruled: **audit and development material is backend documentation and does not belong in the app.** The Reference tab serves presales only.

## 2. Goals, non-goals, anti-goals

**Goals (decided with the user)**
- **New presales guides**, one set per mode, rendered in the Reference tab instead of the audit documents. They follow structure A, "decision guide" (mockup `reference-page.html`), where each page has:
  1. **In brief:** how NetStack sizes this mode, in a few plain sentences.
  2. **Which model to choose?:** one card per model, with key figures and the situation it fits.
  3. **Cables and optics: what, when:** distance-driven rules (DAC, SR/OM4/LC, LR/OS2, AOC; FC SWL/LWL; HPC media), with a short glossary.
  4. **Full specifications:** a table, collapsed by default.
- **Figures come from the code catalogs** (`hardware.ts`, `cables.ts`, `brocade.ts`, `hpc.ts`), the same values the engines use, so there is no copy to drift. Prose is written by hand.
- **Four languages now:** en, fr, de and it. The separate "translation" project from the roadmap is absorbed here.
- No ✅/⚠️/❌, no source URLs, no code paths, no ADR references in the app.

**Non-goals**
- Changing catalog values. The 25 known discrepancies are the next project, "data", and the guides show whatever the catalog holds.
- Editing or deleting the audit documents in `docs/reference/`. They stay for support and developers, with their marks.
- PDF and CSV.

**Anti-goals**
- **Text that contradicts the engine.** A guide stating a rule (for example "2 leafs per rack", "DAC up to 3 m") that differs from engine behaviour. Rules quoted in prose must match the sizing formulas in CLAUDE.md and the engines; where a figure exists in code, it is rendered from code rather than typed.
- **Audit or development noise creeping back** into the app pages.
- **A language falling out of sync**: a page or section that exists in one locale but not another.

## 3. Constraints

- **Layers:** Domain → Store → Features. The guide renderer lives in `src/features/reference/` and reads the domain catalogs. Nothing in the domain changes.
- **Rendering:** `react-markdown` is already used for prose. No new dependency.
- **Style C** from PR #36: glass `Card`, the `RoleDot` / `KpiTile` role colours, and the role mapping (leaf, spine, oob, fc, fcb, server).
- **Tooling and commits:**
  - TDD; use `./node_modules/.bin/{vitest,tsc,biome,vite}`;
  - never squash; every subagent runs on sonnet.

## 4. Approaches

1. **Separate presales pages, with tables generated from the catalogs (chosen by the user).** The prose is in Markdown per locale, and the cards and tables are rendered from catalog data.
2. Hand-written presales pages: figures are copied, and they drift (25 discrepancies already exist between docs and code). Rejected.
3. Filtering the audit documents at render time: fragile, and the structure stays an audit document. Rejected.

User choices: structure A, "decision guide", over B, "clean catalog"; all four languages now.

## 5. Design

### 5.1 Pages per mode

| Mode | Tabs |
|---|---|
| Ethernet | Ethernet guide (leaf-spine and 3-tier), Cables and optics |
| FC | FC guide (switch vs director, POD licences, ISL), Optics (SWL/LWL/ELWL, OM/OS) |
| Converged | Ethernet guide, FC guide, Ethernet cables and optics, FC optics (the same pages as the other modes; no new file) |
| HPC | Switches and NICs (choose by speed and technology), Cables and optics (DAC/ACC/AOC/optics, OSFP/QSFP, MPO), Architectures (fat-tree, multi-plane, rail-optimized and SuperPOD presets, Dragonfly+) |

### 5.2 Content model

- **Prose:**
  - one Markdown file per page per locale: `src/features/reference/guides/<locale>/<page>.md`;
  - the locales are en, fr, de and it;
  - all four locales have the same set of pages and the same headings order. A test enforces this.
- **Generated blocks:**
  - a fenced directive in the Markdown, for example
    ```` ```netstack
    models ethernet-leaf
    ``` ````
    is replaced by a React block built from the catalog;
  - **cards** (`models <family>`) show the model name, a role dot and 2–4 key figures (ports and speeds, U, and where relevant capacity or power);
  - **spec tables** (`specs <family>`) are collapsed in an accordion;
  - **reach tables** (`reach <medium-family>`) come from `CABLE_CATALOG`, `FC_OPTICS_CATALOG` and `HPC_REACH_M`;
  - **families** select catalog entries by role, tier, vendor or tech. The builder defines them in one map.
- **"When to choose":** the per-model situation text is prose in the Markdown, placed under the card block as a short list keyed by model name. The cards look up their line by model id, and a model with no line is a test failure.
- **Labels in generated blocks:** column headers and units go through i18n (4 locales). Model names and part names are not translated.

### 5.3 Rendering

- `ReferencePage` keeps its per-mode tabs, but they point at the guide pages for the active locale, falling back to `en`.
- The audit-document imports (`docs/reference/*.md?raw`) are removed from the app bundle.
- Style C: each top-level section is a glass `Card`, model cards use the `KpiTile` look with a `RoleDot`, and the full specifications sit in an `Accordion`.

### 5.4 Content rules

- **Plain presales language, short sentences.** Each section answers one question.
- **Sizing rules quoted from the engines:**
  - 2 leafs per rack;
  - spines `max(2, ceil(leafs/32))`;
  - OOB per rack;
  - the DAC reach from `CABLE_CATALOG`;
  - the FC fan-in and POD rules;
  - the HPC fat-tree, rail, multi-plane and Dragonfly+ rules from CLAUDE.md.
- Where the engine raises an advisory (DAC reach, spine rounding, rail pod limit, Dragonfly group limit), the guide says so in one line, without the code name.

## 6. Calls made by the designer (check these)

1. The guides are new files under `src/features/reference/guides/`. They are app content, not repo docs.
2. Directive blocks inside Markdown (a fenced `netstack` block) keep prose and data in one readable file per locale.
3. A parity test fails the build if a locale is missing a page, a heading or a model's "when" line.
4. The audit documents leave the app bundle entirely. Developers and support read them in the repo.
5. The guides show the catalog as it is. The discrepancy fixes (G730 POD and others) come with the next project.
6. **Data source:**
   - The generated blocks read the same exported catalogs the engines import, so the guides always equal what sizing uses.
   - There is no store access.
7. **No catalog figure is typed in prose.**
   - Prose may embed an inline token `{{<source>:<key>}}`, for example `{{reach:DAC:25}}` or `{{reach:DAC:100}}`. It is substituted from the same catalogs.
   - The DAC reach quoted per link speed uses `maxDistanceBySpeed`, the field the engine's DAC advisory uses. The builder confirms this in the engine.
   - An unknown token is a test failure.
8. **Directive grammar:**
   - Exactly one directive per fenced `netstack` block, on a single line: `<kind> <family>`, where kind ∈ `models`, `specs`, `reach`.
   - An unknown kind or family is a test failure.
   - A block renders exactly where it is placed.
9. **"When" lines:**
   - The list immediately follows its `models` block, one line per model: `- **<modelId>**: <text>`, with the catalog id verbatim.
   - Only models shown in a `models` block need a line.
   - HPC NICs and the long tail of models appear only in `specs` tables. The cards are for the switches a presales engineer chooses between.
10. **Labels:** generated-block labels live in `src/i18n/locales/*`, under the existing parity test.
11. **Accessibility:**
    - The current tab behaviour is kept: all panels are mounted, `hidden="until-found"` and the table region names, so browser find works across tabs.
    - Collapsed specification sections use `hidden="until-found"` too where the Accordion allows it.
12. `reference-docs.test.ts` (the audit docs) is unchanged.

## 7. Left to the builder

- Exact family definitions and which key figures each card shows.
- Wording, within §5.4.
- Component split inside `src/features/reference/`.

## 8. Verification

- Tests:
  - locale parity (pages, headings, "when" lines);
  - every directive resolves to catalog entries;
  - no ✅/⚠️/❌, `src/` or `http` text in any guide;
  - generated figures equal the catalog.
- vitest, tsc, biome and `vite build` are clean.
- Chrome: each mode, in en and fr, in light and dark.
