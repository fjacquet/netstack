# Reference Tab per Mode, with Sources in the PDF — Design

**Date:** 2026-11-30
**Status:** Implemented 2026-11-30
**Builds on:** ADR-0026 (reference catalogs as documents, source of the app catalog). Branch `feat/reference-per-mode`, from `main`.

## 1. Intent

The user is a presales engineer. They use the Reference tab to **justify a BOM to a customer**: where each figure comes from (vendor datasheets, NVIDIA reference architectures).

Three problems stand in the way today:
- **One fixed content.** The tab always shows the same two HPC/AI documents (`hpc-ai-hardware-catalog.md` and `connectors-optics-cables.md`), whatever the mode. An Ethernet or FC customer sees NVIDIA material that is irrelevant to them.
- **No sources for Ethernet and FC.**
  - The Dell catalog has 9 models in `hardware.ts` and no source URLs.
  - The cables in `cables.ts` have none either.
  - The Brocade catalog has 9 switches plus optics, with only 3 links between them.
  - There is no reference document for either.
- **An HPC document left out.** The rail and Dragonfly+ reference-architecture document (`rail-optimized-reference-architectures.md`) is never shown, though it is the strongest backing for an AI quote.

Customers usually receive the **PDF**, not the app, so the sources must travel with the BOM.

## 2. Goals, non-goals, anti-goals

**Goals (decided with the user)**
- The Reference tab shows the documents of the **active mode**.
- **Sourced reference documents for Ethernet (Dell/SONiC) and FC (Brocade)**, researched from vendor datasheets. Every figure carries a ✅/⚠️/❌ mark and a link, as for HPC.
- HPC also shows the rail / Dragonfly+ reference-architecture document.
- Every PDF export ends with a **"Sources" appendix** listing the hardware in the quote, with vendor, verification mark and datasheet link.

**Non-goals**
- CSV changes.
- In-app links from BOM rows to the reference.
- Translating the documents. Content stays English and only the chrome is i18n, as today.
- New catalog models.

**Anti-goals**
- **Silently changing an Ethernet or FC catalog value.** When research contradicts a current value:
  - the document records the discrepancy;
  - the catalog value stays as it is;
  - the discrepancy goes to the user as a finding to decide on.
- **Adding advisories or violations to Ethernet, FC or converged BOMs.** Their results stay identical. The new `verified` flag only drives the mark in the appendix and the reference.
- **Presenting reseller figures as official.**

## 3. Constraints

- **ADR-0026 rules extend to every mode:**
  - the docs are the source of truth;
  - a catalog entry is `verified: true` only if its reference row is ✅.
  - ADR-0026 gets an amendment saying so.
- **Research uses Perplexity first,** then the vendor datasheet PDF (user's global rule). Each figure keeps its source URL.
- **Ethernet and FC stay parallel domains** (ADR-0009). Each gets its own fields and nothing is shared generically with HPC.
- **TDD, i18n in 4 locales, PDF lazy-loaded** (existing rule).

## 4. Approaches (user picked 1)

1. **A per-mode tab plus a PDF Sources appendix (chosen).** Catalog entries gain a source URL and a verified flag, and each PDF lists the quoted hardware with its sources. This is the only option where the justification reaches the customer.
2. **A per-mode tab only.** It is simpler, but the PDF carries no sources.
3. **A per-mode tab plus in-app links from BOM rows.** It helps on a shared screen, but nothing goes into the PDF.

## 5. Design

### 5.1 Documents per mode

New documents in `docs/reference/`, in English, laid out like the HPC catalog:
- **`ethernet-hardware-catalog.md`:**
  - every Dell model in `SWITCH_CATALOG`: ports, speeds, power, U height, switching capacity, SONiC / Enterprise SONiC support;
  - Ethernet cables and optics in `CABLE_CATALOG`: DAC, AOC and fiber, with reach per speed;
  - a short "how NetStack sizes" note that links to the relevant ADRs.
- **`fc-hardware-catalog.md`:**
  - every Brocade model in `FC_SWITCH_CATALOG`: generation, speed, total and base ports, Ports-on-Demand increments, U height, power;
  - FC optics in `FC_OPTICS_CATALOG`.

Mode to documents:

| Mode | Documents (tab order) |
|---|---|
| ethernet (incl. 3-tier) | Ethernet hardware |
| fc | FC hardware |
| converged | Ethernet hardware, FC hardware |
| hpc | HPC/AI hardware, Connectors/optics/cables, Reference architectures (rail, core tier, Dragonfly+) |

The documents follow the active mode from the existing mode store. The `/reference` route stays as it is.

### 5.2 Catalog fields

Ethernet `SwitchSpec` and `CableSpec`, and FC `FCSwitchSpec` and `FCOpticsSpec`, gain:
- `sourceUrl: string`, a vendor datasheet when possible;
- `verified: boolean`.

The values come from the new documents. The schemas are updated where these types have Zod schemas.

### 5.3 PDF "Sources" appendix

- **Placement:** the last page of every PDF document:
  - `NetStackDocument` (Ethernet);
  - `ThreeTierNetStackDocument`;
  - `FCNetStackDocument`;
  - `ConvergedNetStackDocument`;
  - `HPCNetStackDocument`.
- **Rows:** one per distinct model **present in the quoted BOM**:
  - switches;
  - HPC NICs;
  - cable and optic types that have a catalog entry;
  - for HPC, the frontend Dell switches too.
- **Columns:** Model, Vendor, Role, Mark (✅ verified / ⚠️ unverified), Source (URL as text).
- **Footer:** a line saying that figures come from vendor datasheets as of the document date, and that ⚠️ rows must be checked before a binding quote.
- **i18n:** the heading, column labels and footer are translated in 4 locales.

### 5.4 Docs

- ADR-0026 amendment: the reference documents cover every mode, the catalogs carry `sourceUrl` and `verified`, and every PDF has a Sources appendix.
- Userguide: what the Reference tab shows per mode, and the Sources appendix.
- CHANGELOG and CLAUDE.md lines.

## 6. Calls made by the designer (check these)

1. Converged shows both the Ethernet and the FC documents. 3-tier counts as Ethernet.
2. A discrepancy between research and a catalog value is recorded and not fixed. The user decides afterwards.
3. `verified` drives only the appendix mark. It never drives an advisory outside HPC.
4. The appendix lists only the hardware in the quote, not the whole catalog.
5. CSV is left unchanged.
6. The documents stay English.
7. **Generic cables** (`CABLE_CATALOG`: DAC, AOC, fiber) are listed in the appendix as "DAC (generic)" and so on:
   - the vendor is "—";
   - the source is the governing standard (IEEE 802.3 clause) or a Dell cable spec;
   - an official standard counts as ✅ only when the clause text itself was read. As built (2026-11-30), research read only the IEEE objectives and landing pages and a Dell shop page, so DAC, AOC and fiber ship ⚠️ (`verified: false`).
   - FC optics are vendor parts (Brocade SFP and QSFP) and use their datasheet.
8. **The Ethernet document covers all 9 `SWITCH_CATALOG` models,** 3-tier ones included. The appendix takes switch models and cable types from each BOM's existing rows: the Ethernet, 3-tier and FC BOMs already carry the model ids and cable types. Converged lists the Ethernet rows, then the FC rows, with no shared rows.
9. **The Reference page gets the mode as a prop** from `AppContent`, where the mode lives in `useState`. The selected tab resets to the first document when the mode changes.
10. **A catalog value contradicted by an official source** is marked `verified: false` (⚠️), with the discrepancy written in the document. The discrepancies are also listed in the final report to the user, who decides on any catalog change.
11. **`sourceUrl` and `verified` are required** on built-in Ethernet and FC entries. A test asserts that every entry has them and that every model id appears in its reference document. JSON override entries (ADR-0012) may omit them and then count as ⚠️ with no source.

## 7. Left to the builder

- The document section layout beyond the content listed.
- The PDF table styling, which reuses the existing PDF page components.
- The i18n wording.
