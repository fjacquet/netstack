# Reference per Mode and PDF Sources Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Reference tab shows the active mode's sourced documents: new Dell and Brocade catalogs, plus the rail and Dragonfly+ document in HPC. Every PDF ends with a Sources appendix that lists the quoted hardware with its datasheet link and a ✅/⚠️ mark.

**Architecture:**
- Two researched Markdown documents join `docs/reference/`.
- The Ethernet and FC catalog entries gain `sourceUrl` and `verified`, taken from those documents.
- `ReferencePage` takes the mode and picks its documents.
- A shared PDF `SourcesPage` component, in the features layer, renders rows built per mode from each BOM.

**Tech Stack:** TypeScript strict, Zod v4, React 19, react-markdown with remark-gfm, @react-pdf/renderer, react-i18next (en/fr/de/it), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-reference-per-mode-design.md` (approved). Section 6 lists the designer's calls and is binding.

## Global Constraints

- **Mode to documents:**

  | Mode | Documents, in tab order |
  |---|---|
  | `ethernet` (incl. 3-tier) | Ethernet hardware |
  | `fc` | FC hardware |
  | `converged` | Ethernet hardware, FC hardware |
  | `hpc` | HPC/AI hardware, Connectors/optics/cables, Reference architectures |

- **New documents** (English):
  - `docs/reference/ethernet-hardware-catalog.md` covers the 9 `SWITCH_CATALOG` models (S5248F-ON, S5232F-ON, S5224F-ON, S5212F-ON, S5296F-ON, S3248T-ON, Z9264F-ON, Z9332F-ON, Z9432F-ON) and the 3 `CABLE_CATALOG` classes (DAC, AOC, fiber).
  - `docs/reference/fc-hardware-catalog.md` covers the 9 `FC_SWITCH_CATALOG` models (G710, G720, G730, X7-4, X7-8, 7850, G820, X8-4, X8-8) and the 3 `FC_OPTICS_CATALOG` entries.
- **Marks:** every figure has ✅ official, ⚠️ reseller or third party, or ❌ unpublished, plus a source link. An official standard (an IEEE 802.3 clause) counts as ✅ for the generic cables.
- **Catalog fields:**
  - required on built-in entries: `sourceUrl: string` (a URL) and `verified: boolean`;
  - `verified: true` only when the document row for that model is ✅ on the figures NetStack uses;
  - a catalog value contradicted by an official source gets `verified: false`, and the document records the discrepancy;
  - **catalog numeric values are never changed.**
  - JSON override entries (ADR-0012) may omit both fields, and then count as ⚠️ with no source.
- **Results:** no Ethernet, 3-tier, FC, converged or HPC result, advisory or violation changes. `verified` outside HPC drives only the PDF mark and the document.
- **Sources appendix:**
  - it is the last page of `NetStackDocument`, `ThreeTierNetStackDocument`, `FCNetStackDocument`, `ConvergedNetStackDocument` and `HPCNetStackDocument`;
  - it has one row per distinct item present in the quoted BOM;
  - columns: Model, Vendor, Role, Mark, Source;
  - generic cables appear as e.g. `DAC (generic)` with vendor `—`;
  - converged lists the Ethernet rows, then the FC rows;
  - HPC lists the fabric switches, the NICs, then the frontend Dell switches.
- **i18n:** chrome only, in all 4 locales. Copy (en):
  - `sources.title` "Sources";
  - columns "Model", "Vendor", "Role", "Mark", "Source";
  - footer "Figures come from vendor datasheets and standards as of {{date}}. Check ⚠️ rows before a binding quote.";
  - `reference.ethernet` "Ethernet hardware", `reference.fc` "FC hardware", `reference.architectures` "Reference architectures".
- **Code, tooling, commits:**
  - pure TS domain, ADR-0009 parallel domains, TDD with a red step shown, PDF lazy-loaded;
  - use the local binaries `./node_modules/.bin/{vitest,tsc,vite,biome}`, and `biome check . --diagnostic-level=error` must be clean;
  - commit with `git commit -F <file>`, never squash, with these trailers verbatim:
    - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
    - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **Switching mode while on `/reference`.** The tabs change to the new mode's documents, and the first one is selected. There is no blank panel and no stale tab id. Test in Task 3.
2. **A JSON-overridden switch in an Ethernet BOM.** It has no source, and the appendix shows ⚠️ with an empty source rather than crashing. Test in Task 4.
3. **An HPC BOM with no storage fabric and no frontend.** The appendix lists only the compute items. Test in Task 4.
4. **The same model used in two roles** (a Z9432F-ON as leaf and spine, or one QM9700 for leaf and spine). It gets one appendix row, with the roles joined. Test in Task 4.
5. **A discrepancy found in research.** The catalog number is unchanged, `verified` is false, and the document names the discrepancy. Test in Task 2 (a snapshot of the catalog numbers before and after).

---

### Task 1: Research the Dell and Brocade reference documents

**Files:** create `docs/reference/ethernet-hardware-catalog.md`, `docs/reference/fc-hardware-catalog.md` and `docs/reference/discrepancies-2026-11-30.md`. Documents only, no code.

**Interfaces:** Produces, per catalog model or cable class, one document row giving the figures NetStack uses, a mark, a source URL and a "verdict" (✅ / ⚠️ / ❌). Task 2 reads the verdict and the URL.

- [ ] **Step 1: List the figures NetStack uses** per entry, from `src/domain/catalog/hardware.ts`, `cables.ts` and `brocade.ts`:
  - ports and speeds, uplinks, power, U height, capacity;
  - FC base and total ports and POD increments;
  - optic speed and reach.
- [ ] **Step 2: Research each entry.** Use Perplexity first, then the vendor datasheet PDF (Dell PowerSwitch spec sheets, Broadcom/Brocade product briefs, IEEE 802.3 clauses for DAC/AOC/fiber reach). Record the URL for every figure.
- [ ] **Step 3: Write both documents** in the layout of `docs/reference/hpc-ai-hardware-catalog.md`:
  - a table per family, with a mark on each figure and a source column;
  - a Verdict column per model;
  - a short "How NetStack sizes" note that links ADR-0011 (Ethernet) and the FC ADRs.
- [ ] **Step 4: Write `discrepancies-2026-11-30.md`.** It lists every case where an official source disagrees with a catalog value: model, field, catalog value, source value, URL. It is empty if there are none.
- [ ] **Step 5: Commit** `docs(reference): sourced Dell Ethernet and Brocade FC catalogs`.

### Task 2: Catalog source fields

**Files:**
- `src/domain/catalog/types.ts` (`SwitchSpec`, `CableSpec`) and `fc-types.ts` (`FCSwitchSpec`, `FCOpticsSpec`): add `sourceUrl: string` and `verified: boolean`.
- `hardware.ts`, `cables.ts`, `brocade.ts`: fill both fields from Task 1's verdicts.
- `src/domain/schemas/catalog.ts`, if it validates these specs: same fields. They are optional only on the override loader path (`loader.ts`).
- Tests: `hardware.test.ts`, `brocade.test.ts`, and a new `src/domain/catalog/reference-docs.test.ts`.

**Interfaces:** Produces `sourceUrl` and `verified` on every built-in Ethernet and FC entry. Task 4 reads them.

- [ ] **Step 1: Failing tests.**
  - Every `SWITCH_CATALOG`, `CABLE_CATALOG`, `FC_SWITCH_CATALOG` and `FC_OPTICS_CATALOG` entry has a `sourceUrl` that parses as a URL, and a boolean `verified`.
  - `reference-docs.test.ts` imports the two documents with `?raw`. Every Ethernet model id appears in `ethernet-hardware-catalog.md`, and every FC model id in `fc-hardware-catalog.md`.
  - **Review Focus 5:** an inline snapshot of every catalog's numeric fields, taken before the edit, still matches after it.
  - An override entry without the fields still loads through `loader.ts`.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: Run** vitest, tsc and biome. Expected: pass, and all existing BOM fixtures unchanged.
- [ ] **Step 4: Commit** `feat(catalog): source and verification on Ethernet and FC entries`.

### Task 3: Reference tab per mode

**Files:**
- `src/features/reference/ReferencePage.tsx`:
  - default export takes `{ mode: AppMode }`;
  - add `DOCS_BY_MODE`;
  - import the new documents and `rail-optimized-reference-architectures.md` with `?raw`.
- `src/App.tsx`: pass `mode` to the route.
- i18n in 4 locales: `reference.ethernet`, `reference.fc`, `reference.architectures`.
- `ReferencePage.test.tsx`.

**Interfaces:** Consumes `AppMode` from `src/domain/schemas/mode.ts`.

- [ ] **Step 1: Failing tests.**
  - `mode="ethernet"` renders one tab, "Ethernet hardware", and a heading from that document.
  - `fc` renders one tab, "FC hardware".
  - `converged` renders two tabs, Ethernet then FC.
  - `hpc` renders three tabs, the third being "Reference architectures".
  - **Review Focus 1:** rerender from `hpc` (third tab selected) to `ethernet`. The selected tab is "Ethernet hardware" and its panel is visible.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.** Keep the find-in-page behaviour (`hidden="until-found"` panels) and the existing `regionNames` labels. The tab state resets when `mode` changes.
- [ ] **Step 3: Run** vitest, tsc, biome and `vite build`. Check that the reference chunk stays lazy.
- [ ] **Step 4: Commit** `feat(reference): documents follow the active mode`.

### Task 4: PDF Sources appendix and docs

**Files:**
- Create `src/features/export/pdf/SourcesPage.tsx` and `src/features/export/sources.ts`. The latter holds the per-mode row builders:
  - `ethernetSourceRows(bom)`;
  - `threeTierSourceRows(bom)`;
  - `fcSourceRows(bom)`;
  - `convergedSourceRows(bom)`;
  - `hpcSourceRows(bom)`.

  Each returns `SourceRow[]`.
- Modify the 5 `*NetStackDocument.tsx` files: add `<SourcesPage rows=… date=… />` last.
- i18n in 4 locales: the `sources.*` keys.
- Tests: `sources.test.ts`, plus a check in each PDF document test that the Sources page is present.
- Docs:
  - an ADR-0026 amendment (every mode, the catalog fields, the appendix);
  - `docs/userguide.md` (the Reference tab per mode and the Sources appendix);
  - `docs/CHANGELOG.md` under `[Unreleased]`;
  - `CLAUDE.md` (Reference line).
  - Set the spec Status to Implemented.

**Interfaces:**
- `type SourceRow = { model: string; vendor: string; role: string; verified: boolean; sourceUrl: string | null }`.
- Consumes the catalog fields from Task 2 and the HPC catalog's existing `sourceUrl`/`verified`.

- [ ] **Step 1: Failing tests** (`sources.test.ts`, using the default inputs of each mode).
  - `ethernetSourceRows`:
    - one row per switch model in the BOM (leaf, spine, OOB, border leaf if any);
    - one row per cable class used, e.g. `{ model: 'DAC (generic)', vendor: '—' }`.
  - **Review Focus 4:** a BOM using one model in two roles gives one row, with role `"Leaf, Spine"`.
  - `fcSourceRows`: the switch model rows and the optic rows used.
  - `convergedSourceRows`: the Ethernet rows, then the FC rows.
  - `hpcSourceRows` on the default HPC input:
    - the compute leaf and spine models, the NIC, then the frontend Dell switches;
    - `verified` and `sourceUrl` come from `HPC_SWITCH_CATALOG` and `HPC_NIC_CATALOG`.
  - **Review Focus 3:** with no storage fabric and no frontend (quote 0), only the compute rows remain.
  - **Review Focus 2:** an Ethernet BOM whose leaf model has no `sourceUrl` (simulated override) gives `verified: false, sourceUrl: null`, and `SourcesPage` renders without throwing.
  - Each PDF document test finds the "Sources" heading.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - The rows come from the BOM's own model ids and cable types, never from the whole catalog.
  - `SourcesPage` reuses the existing PDF page styles.
  - The mark is rendered as the text "verified" or "check", not as emoji glyphs the PDF font may lack, and the legend is in the footer.
- [ ] **Step 3: Docs** as listed under Files.
- [ ] **Step 4: Run** vitest, tsc, biome and `vite build`. Expected: pass.
- [ ] **Step 5: Commit** `feat(export): Sources appendix in every PDF`.
