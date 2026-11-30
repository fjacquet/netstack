# Connectivity Justification and Lighter Reference — Design

**Date:** 2026-11-30
**Status:** Implemented 2026-11-30
**Builds on:** `2026-11-30-reference-per-mode-design.md`, which is implemented on branch `feat/reference-per-mode`, PR #35. This change lands on the same branch.

## 1. Intent

The user reviewed PR #35 and gave two pieces of feedback:
1. **The verification marks (✅/⚠️/❌) make reading harder.** They add clutter for the customer in both the documents and the PDF.
2. **The most useful thing is missing: why each SFP or transceiver type.** A customer asks "why SFP28 DAC here and QSFP28 optics there?", and today neither the BOM nor the PDF answers.
   - The Ethernet BOM shows only "DAC — Direct Attach, 3 m".
   - FC counts SFP optics without naming their form factor.
   - HPC picks a medium per tier, but nothing says why.

## 2. Goals, non-goals, anti-goals

**Goals (decided with the user)**
- **Marks stay for support, leave the customer PDF.** The ✅/⚠️/❌ marks stay in every reference document and in the Reference tab, because support relies on them (user, 2026-11-30). The PDF shows sources without marks. One footer line says that some values need confirmation before a binding quote. The `verified` flags stay in code.
- **Connectivity in the PDF.** The appendix becomes "Connectivity and sources", with one row per **link type in the quote**. Each row gives:
  - the link (for example server to leaf), with its count;
  - the port or cage form factor at each end;
  - the speed;
  - the medium and part (passive DAC, AOC, SR optic and so on);
  - the project distance against the maximum reach of that medium;
  - a one-line reason;
  - the source.
- **A connectivity guide in the Reference tab** that explains the optic vocabulary the customer meets (the user's examples: SR / LW, FR / ELW, LR, OM, MPO):
  - **Ethernet variants:** SR, LR, ER (single-lane); SR4, DR4, FR4, LR4 (4-lane); what each letter means (short reach on multimode, 500 m / 2 km / 10 km / 40 km on single-mode), wavelength and reach per speed (25G, 100G).
  - **FC variants:** SWL, LWL, ELWL (short, long, extended-long wavelength), with reach per speed (32G, 64G, 128G).
  - **Fiber grades:** OM3, OM4, OM5 multimode (850 nm) against OS2 single-mode, with reach per grade.
  - **Connectors:** LC duplex (serial optics) against MPO-12 and MPO-16 (parallel optics such as SR4, DR4); breakout cables.
  - **Copper:** passive DAC, active copper and AOC, and when each applies.
  - **The rule NetStack applies** for each link type.
  - Every figure carries a mark and a source, like the existing docs.
  - The guide is placed as follows:
  - a new section in `ethernet-hardware-catalog.md`;
  - a new section in `fc-hardware-catalog.md`;
  - HPC's `connectors-optics-cables.md` already has its selection guide, so it stays as is.

**Non-goals**
- Changing any medium choice the engines make.
- New cable SKUs.
- CSV changes.

**Anti-goals**
- **A reason that contradicts the engine.** The reason is computed from the same inputs and limits the engine uses (`CABLE_CATALOG` reach, `HPC_REACH_M`, distance inputs), never written by hand per BOM.
- **Changing BOM counts or advisories.**

## 3. Constraints

- Same layers as before: the row builders live in `src/features/export/sources.ts`, a feature that reads domain data.
- i18n: the link names, column labels and reason templates are translated in 4 locales. Part names (SFP28, QSFP28, DAC) are not translated.
- PDF stays lazy-loaded. TDD.

## 4. Approaches

The user picked "both", meaning the PDF table and the Reference guide. The alternatives were the PDF only or the Reference only. Removing marks from display was the user's choice over keeping them in the PDF or dropping the flag everywhere.

## 5. Design

### 5.1 Link rows per mode

**Ethernet** (from `NetworkBOM` and its `input`)

| Link | Form factor | Speed | Medium | Reach used |
|---|---|---|---|---|
| Server to leaf | SFP28 (25G) or QSFP28 (100G), per `connectivityType` | 25 or 100 G | `input.cableType`: DAC, AOC or fiber (SR optic) | DAC `maxDistanceBySpeed`; AOC 30 m; fiber 10 km |
| Leaf to spine | QSFP28 | 100 G | the same `cableType` rule, at 100G | as above |
| VLT | QSFP28-DD | 2×100 G | DAC (1 m) | 5 m |
| OOB | RJ45 | 1 G | Cat6 copper | 100 m |

- The distance column uses `cableSchedule` lengths when present, else `recommendedCableLengthM`.
- **3-tier** rows: access to aggregation, and aggregation to core, from the 3-tier BOM's port speeds, with the same rule.

**FC** (from `FCBOM`)
- Rows: host or storage to switch, and ISL.
- Form factor: SFP+ for 64G and lower; SFP-DD where the model has SFP-DD ports and they are used for ISL, if the BOM models it, otherwise SFP+.
- Medium: SWL optic over OM4, with reach from `FC_OPTICS_CATALOG`.

**HPC** (from `FabricBOM.toOrder.cabling` per tier)
- Rows: node to leaf, leaf to upper tier, aggregation to spine, and global.
- Form factor: from a new `cage` field on HPC switch and NIC catalog entries (OSFP, QSFP112, QSFP56, QSFP28, OSFP224), filled from `hpc-ai-hardware-catalog.md`.
- Medium: the tier's `medium`.
- Reach: `HPC_REACH_M[medium][lane]` against `nodeLeafDistanceM` or `switchDistanceM`.

**Frontend** (HPC): the Ethernet rows above, for the frontend BOM.

### 5.2 Reason templates (i18n, en)

- `withinCopper`: "{{distance}} m is within the {{reach}} m reach of passive copper at {{speed}}G: lowest cost and power."
- `aocChosen`: "AOC selected: up to {{reach}} m without separate optics."
- `opticsBeyondCopper`: "{{distance}} m exceeds copper reach ({{reach}} m): optics required."
- `opticsChosen`: "Optics selected: reach up to {{reach}} m."
- `rj45`: "Management at 1G over RJ45 copper."
- `vlt`: "Leaf pair interconnect, adjacent switches."
- `fcOptic`: "Fibre Channel links use {{speed}}G SWL optics over OM4, up to {{reach}} m."

The template is picked by comparing the distance with the medium's reach. When the distance is beyond reach, the row reuses the engine's existing advisory meaning ("exceeds"). It never claims "within".

### 5.3 Columns (PDF)

The columns are: Link, Count, Ports (both ends), Speed, Medium, Distance / max reach, Why, Source.
- The Mark column is removed.
- The hardware rows from PR #35 (switches and NICs with their datasheet links) stay, as a second table under "Hardware sources", without marks.

### 5.4 Documents

- **Marks stay** in all reference documents (support use).
- **New guide section** "Choosing the transceiver per link" in `ethernet-hardware-catalog.md` and `fc-hardware-catalog.md`, covering the glossary in section 2. Research uses Perplexity first, then vendor datasheets and standards.
- **HPC:** `connectors-optics-cables.md` already covers SR4/DR4/FR4, MPO and OM4 for 400G and up. It gets only a short pointer to the glossary if one is missing.

## 6. Calls made by the designer (check these)

1. Marks are removed from the PDF only; every reference document keeps them.
6. **Ethernet fiber links name a variant from the distance:**
   - SR on OM4 when the distance ≤ SR reach (25G SR 100 m, 100G SR4 100 m);
   - LR on OS2 otherwise (10 km).
   - FC uses SWL within OM4 reach, else LWL (10 km).
   - The PDF Medium column shows the variant, the fiber grade and the connector, for example "25G SR, OM4, LC duplex".
   - These rules only describe the parts. They do not change engine counts.
2. The HPC cage form factor becomes a new catalog field, sourced from the existing HPC hardware document.
3. Reasons come from templates computed from the engine inputs, never written by hand.
4. FC uses SFP+ unless SFP-DD ISL usage is modelled. If it is not, SFP+ is stated.
5. The hardware sources table stays in the PDF, without marks.
