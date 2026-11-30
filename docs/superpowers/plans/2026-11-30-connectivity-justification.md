# Connectivity Justification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- The customer PDF explains every link type in the quote: ports, speed, the optic variant with its fiber grade and connector, distance against reach, and why that choice was made.
- The Reference tab gains a transceiver guide for Ethernet and FC: SR, LR, ER, SR4, DR4, FR4, LR4, SWL, LWL, ELWL, OM3, OM4, OM5 vs OS2, LC vs MPO, DAC and AOC.
- The PDF drops the verification marks. The reference documents keep them.

**Architecture:**
- Researched guide sections go in the Dell and Brocade documents.
- A pure `connectivityRows(bom)` per mode, in `src/features/export/connectivity.ts`, takes the medium, distance and reach from the same inputs and catalogs the engines use, and picks a reason template.
- `SourcesPage` becomes "Connectivity and sources", with a connectivity table followed by the hardware table, without the Mark column.

**Tech Stack:** TypeScript strict, Zod v4, React 19, @react-pdf/renderer, react-i18next, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-connectivity-justification-design.md` (approved). It builds on `2026-11-30-reference-per-mode-design.md`. Branch `feat/reference-per-mode`, PR #35.

## Global Constraints

- **Marks**
  - Every reference document keeps its ✅/⚠️/❌ marks; support uses them.
  - The PDF shows no marks.
  - The PDF footer reads: "Some figures need confirmation before a binding quote; see the reference documents." (i18n, 4 locales).
- **Variant rules** (they describe parts only; engine counts are unchanged)
  - **Ethernet `cableType`:**
    - `DAC`: medium "Passive DAC", reach `CABLE_CATALOG.DAC.maxDistanceBySpeed[speed]`.
    - `AOC`: medium "AOC", reach 30 m.
    - `fiber`:
      - if the distance ≤ SR reach (25G SR: 100 m on OM4; 100G SR4: 100 m on OM4), use "25G SR, OM4, LC duplex" or "100G SR4, OM4, MPO-12";
      - else use "25G LR, OS2, LC duplex" or "100G LR4, OS2, LC duplex", reach 10 km.
      - The exact reach figures come from Task 1's guide; the values here are the defaults to test.
  - **VLT:** "QSFP28-DD passive DAC", 1 m. **OOB:** "1G RJ45, Cat6", 100 m.
  - **FC:**
    - SWL on OM4 when the distance ≤ the `FC_OPTICS_CATALOG` reach at that speed: "64G SWL, OM4, LC duplex";
    - else "64G LWL, OS2, LC duplex", 10 km.
  - **HPC:** use the tier's `medium` and `HPC_REACH_M[medium][lane]`, with the form factor taken from a new `cage` field.
- **Distances**
  - Ethernet server to leaf and leaf to spine: `cableSchedule.serverLeafSkuM` and `leafSpineSkuM` when present, else `recommendedCableLengthM`.
  - HPC: `nodeLeafDistanceM` for node to leaf, `switchDistanceM` for the other tiers.
  - FC: the FC input distance if it exists, else `—` with the reach only.
- **Reason templates** (i18n keys `connectivity.reason.*`), chosen by comparing distance with reach:
  - `withinCopper`: "{{distance}} m is within the {{reach}} m reach of passive copper at {{speed}}G: lowest cost and power."
  - `aocChosen`: "AOC selected: up to {{reach}} m without separate optics."
  - `opticsBeyondCopper`: "{{distance}} m exceeds copper reach ({{reach}} m): optics required."
  - `opticsChosen`: "Optics selected: {{variant}} reaches {{reach}} m."
  - `beyondReach`: "{{distance}} m exceeds the {{reach}} m reach of {{medium}}: see the reach advisory."
  - `rj45`: "Management at 1G over RJ45 copper."
  - `vlt`: "Leaf pair interconnect, adjacent switches."
  - `fcOptic`: "Fibre Channel uses {{variant}}, up to {{reach}} m."
- **HPC `cage` field:** `z.enum(['OSFP', 'OSFP224', 'QSFP112', 'QSFP56', 'QSFP28', 'QSFP-DD', 'SFP28'])` on `HPCSwitchSpecSchema` and `HPCNicSpecSchema`. The values come from `docs/reference/hpc-ai-hardware-catalog.md`. It is required, and the existing results are unchanged.
- **PDF connectivity columns:** Link, Count, Ports, Speed, Medium, Distance / max reach, Why. The hardware table columns are Model, Vendor, Role, Source.
- **Code and commits:**
  - TDD with a red step shown, i18n parity in 4 locales, PDF lazy-loaded;
  - use `./node_modules/.bin/{vitest,tsc,vite,biome}`, and `biome check . --diagnostic-level=error` must be clean;
  - commit with `git commit -F <file>`, never squash, with these trailers verbatim:
    - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
    - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **An Ethernet BOM with DAC beyond reach** (switch positioning or distance pushes the server-to-leaf run over 3 m). The Why column uses `beyondReach`, never `withinCopper`, which matches the engine's DAC distance advisory. Test in Task 3.
2. **An Ethernet fiber BOM at 100G.** The row names "100G SR4, OM4, MPO-12". At 250 m it names LR4 on OS2. Test in Task 3.
3. **An HPC fabric with storage and frontend.** It produces rows for every tier of both fabrics plus the frontend Ethernet rows. A tier with 0 links to order is omitted. Test in Task 3.
4. **The PDF has no "verified" or "check" text left.** Test in Task 3.
5. **FC at a distance beyond the SWL reach.** The row switches to LWL on OS2. Test in Task 3.

---

### Task 1: Transceiver guide research

**Files:**
- Modify `docs/reference/ethernet-hardware-catalog.md` and `docs/reference/fc-hardware-catalog.md`: add a section "Choosing the transceiver per link", keeping the marks.
- Modify `docs/reference/connectors-optics-cables.md`: a short pointer only, if a glossary item is missing.
- Create `docs/reference/hpc-cage-forms.md`. It is a working table that gives the cage form factor for each HPC switch and NIC model id, with its source, and Task 2 reads it.

**Interfaces:** Produces:
- the reach figures used by the variant rules: 25G SR, 100G SR4, LR/LR4, OM3/OM4/OM5 reach, FC SWL/LWL/ELWL per speed, DAC per speed, AOC;
- the cage per HPC model.

- [ ] **Step 1: Research.** Use Perplexity first, then vendor datasheets and standard summaries: IEEE 802.3 25GBASE-SR/LR, 100GBASE-SR4/LR4/DR/FR, FC-PI for SWL/LWL/ELWL, TIA-568 for the OM and OS grades. Every figure gets a mark and a URL.
- [ ] **Step 2: Write the guide sections.** Each one has:
  - a glossary of what each letter or suffix means;
  - a reach table per speed and fiber grade;
  - a table of connectors (LC duplex vs MPO-12/16, and when breakout applies);
  - copper vs AOC vs optics;
  - "the rule NetStack applies", mirroring the Global Constraints.
- [ ] **Step 3: Write `hpc-cage-forms.md`.**
- [ ] **Step 4: Commit** `docs(reference): transceiver guide for Ethernet and FC`.

### Task 2: HPC cage field

**Files:**
- `src/domain/schemas/catalog.ts`: add `cage` to both HPC schemas.
- `src/domain/catalog/hpc.ts`: fill the values from `hpc-cage-forms.md`.
- `src/domain/catalog/hpc.test.ts`.

**Interfaces:** Produces `HPC_SWITCH_CATALOG[id].cage` and `HPC_NIC_CATALOG[id].cage`.

- [ ] **Step 1: Failing tests.**
  - Every HPC switch and NIC has a `cage` from the enum.
  - QM9700 is `'OSFP'`.
  - CX7-QSFP112 is `'QSFP112'`.
  - Every existing HPC fixture is unchanged.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
- [ ] **Step 3: Run** vitest, tsc and biome.
- [ ] **Step 4: Commit** `feat(catalog): HPC cage form factor`.

### Task 3: Connectivity rows and PDF

**Files:**
- Create `src/features/export/connectivity.ts`, with:
  - `ethernetConnectivityRows`;
  - `threeTierConnectivityRows`;
  - `fcConnectivityRows`;
  - `convergedConnectivityRows`;
  - `hpcConnectivityRows`.

  Each returns `ConnectivityRow[]`.
- Create `connectivity.test.ts`.
- Modify `src/features/export/pdf/SourcesPage.tsx`:
  - title "Connectivity and sources";
  - connectivity table first, then the hardware table;
  - remove the Mark column and the "verified"/"check" text;
  - add the new footer.
- Modify the 5 `*NetStackDocument.tsx` files to pass the connectivity rows.
- Modify `sources.ts`: drop `verified` from the rendered columns. Keep the field.
- i18n in 4 locales: `connectivity.*`, the link names (`serverLeaf`, `leafSpine`, `vlt`, `oob`, `accessAgg`, `aggCore`, `fcHost`, `fcIsl`, `nodeLeaf`, `leafUpper`, `aggSpine`, `global`) and the reason templates.
- Docs: userguide (the PDF appendix and the Reference guide), CHANGELOG, and the spec Status set to Implemented.

**Interfaces:**
- `type ConnectivityRow = { link: string; count: number; ports: string; speedGbps: number; medium: string; distanceM: number | null; reachM: number; reason: { key: string; values: Record<string, string | number> } }`
- The link and reason are i18n keys resolved in `SourcesPage`. `ports` and `medium` are part names and are not translated.

- [ ] **Step 1: Failing tests** (`connectivity.test.ts`).
  - **Default Ethernet** (25G, DAC, ToR): the rows are server to leaf, leaf to spine, VLT and OOB.
    - Server to leaf: ports `SFP28`, medium `Passive DAC`, reason `withinCopper`.
    - Leaf to spine: ports `QSFP28`.
    - VLT: ports `QSFP28-DD`.
    - OOB: ports `RJ45`, medium `1G RJ45, Cat6`.
  - **Review Focus 1:** server-to-leaf DAC with a distance over 3 m gives reason `beyondReach`. Assert that the engine emits `DAC_DISTANCE_ADVISORY` for the same input.
  - **Review Focus 2:** `connectivityType: '100G'` with `cableType: 'fiber'`:
    - the leaf-to-spine medium is `100G SR4, OM4, MPO-12`;
    - with distances giving 250 m, the medium is `100G LR4, OS2, LC duplex`.
  - **Review Focus 5:** FC default gives `64G SWL, OM4, LC duplex`. Beyond the SWL reach it gives LWL on OS2.
  - **Review Focus 3:** the HPC default with storage and frontend gives rows for compute node to leaf and leaf to upper tier, the same for storage, then the frontend rows. A 0-link tier is omitted. The node-to-leaf ports read `OSFP` (NIC CX7-OSFP) to `OSFP` (QM9700).
  - **Review Focus 4:** a rendered `SourcesPage` (with react-pdf mocked, as in the existing tests) contains "Connectivity and sources" and has no "verified" or "check" text.

  Run them. Expected: FAIL.
- [ ] **Step 2: Implement** per Global Constraints. Use the reach figures from Task 1's guide and the existing catalogs. The variant rule goes in one function per mode.
- [ ] **Step 3: Docs.**
- [ ] **Step 4: Run** vitest, tsc, biome and `vite build`.
- [ ] **Step 5: Commit** `feat(export): connectivity justification in the PDF`.
