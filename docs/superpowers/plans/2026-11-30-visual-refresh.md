# Visual Refresh (style C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle every screen of NetStack in style C, "modern / gradients", with a dark and a light "lavender" variant, through theme tokens and one shared role palette.

**Architecture:**
- The tokens go in `src/index.css`, as HSL triplets plus Tailwind v4 `@theme` and `@utility`.
- The `Card` glass and the shell are restyled once.
- A new `KpiTile` sits on every Results panel.
- The hard-coded role colours in topology, racks and BOM panels move to the tokens.
- A pure `contrastRatio` helper with a test enforces WCAG AA on the role gradients.

**Tech Stack:** React 19, Tailwind v4 (`@tailwindcss/vite`), shadcn/ui, @xyflow/react, lucide-react, react-i18next, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-visual-refresh-design.md` (approved). Branch `feat/visual-refresh`.

## Global Constraints

- **Out of scope:**
  - No new dependencies.
  - No engine, schema or BOM change.
  - No PDF or CSV layout change, except that the topology image is captured on `#ffffff`.
- **Token convention:**
  - Space-separated HSL triplets, used as `hsl(var(--x))`.
  - Alpha goes at the use site (`hsl(var(--card) / 0.05)`).
  - `--app-gradient` is a full `radial-gradient(...)` value, used only on `body`.
- **Role tokens:**
  - For each role in `leaf`, `spine`, `oob`, `fc`, `server`, `cable`, `power`:
    - `--role-<name>` is the solid colour, which is the first stop;
    - `--role-<name>-to` is the second stop.
  - They are exposed as the Tailwind colours `bg-role-<name>` / `text-role-<name>` / `border-role-<name>`, through `@theme inline` `--color-role-<name>`.
  - They are also exposed as the utility `role-gradient-<name>`, through `@utility`, which gives `linear-gradient(135deg, stop1, stop2)` with `color: white`.
- **Starting gradient values** (spec §5.1 plus §6.6). Darken them until the contrast test passes:

  | Role | From | To |
  |---|---|---|
  | leaf | `#8b5cf6` | `#6366f1` |
  | spine | `#0891b2` | `#2563eb` |
  | oob | `#059669` | `#047857` |
  | fc | `#d97706` | `#b45309` |
  | server | `#64748b` | `#475569` |
  | cable | `#64748b` | `#475569` |
  | power | `#f59e0b` | `#ef4444` |

  power carries no text, so it is exempt.
- **App gradient:**
  - dark: `radial-gradient(circle at 15% 0%, #312e81, #0f172a 55%)`;
  - light: `radial-gradient(circle at 15% 0%, #e0e7ff, #f8fafc 55%)`.
- **Base tokens:**
  - **Dark:** background `#0f172a`; card white, used at 5% alpha; border white, used at 10% alpha; muted-foreground `#94a3b8`; primary `#7c3aed`.
  - **Light:** background `#f8fafc`; card white, used at 70% alpha; border `#c7d2fe`; muted-foreground `#64748b`; primary `#7c3aed`.
  - `--radius: 0.875rem`.
- **Brand gradient text:** `#a78bfa → #22d3ee` in dark, `#7c3aed → #0891b2` in light.
- **Popovers, dropdowns, selects and tooltips stay opaque.**
- **Saturation** (`src/features/topology/utils/saturation.ts`) and the advisory severity colours keep their meaning and stay where they are.
- **HPC role mapping:**
  - leaf is `leaf`;
  - spine, aggregation, rail core and Dragonfly spine are `spine`;
  - storage uses the same roles;
  - frontend and OOB are `oob`;
  - FC is `fc`.
- **PWA:** `theme_color` and `background_color` are `#0f172a` in `vite.config.ts`, and `<meta name="theme-color">` in `index.html` is `#0f172a`.
- **i18n:** any new label is added in en, fr, de and it.
- **Tooling and commits:**
  - Use `./node_modules/.bin/{vitest,tsc,vite,biome}`; `biome check . --diagnostic-level=error` must be clean.
  - Commit with `git commit -F <file>`, never squash, with these trailers verbatim:
    - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
    - `Claude-Session: https://claude.ai/code/session_0148C11TNfqH4hKorLPvZNpV`

## Review Focus

1. **The light theme after switching.** Every glass card, tile and nav item is legible on the lavender gradient. Muted text on white at 70% must reach AA. This is tested by the Task 1 contrast test on the light muted-foreground over `#f8fafc`.
2. **PDF export from dark mode.** The topology image has a white background and legible edges and labels. Tested in Task 3 (`TOPOLOGY_CAPTURE_BG === '#ffffff'`, used by both canvases).
3. **FC amber against the warning amber.** An FC tile next to an advisory stays distinguishable: advisories keep an icon and a border. Checked in Task 2 (the advisory still renders its icon).
4. **The HPC rail core and Dragonfly spine nodes and racks** get the `spine` role and not a fallback grey. Tested in Task 3.
5. **Dropdowns and selects over glass cards** stay opaque. Task 1 asserts that the popover token is used without alpha.

---

### Task 1: Tokens, shell and contrast guard

**Files:**
- Modify: `src/index.css`, `src/components/ui/card.tsx`, `src/components/ui/button.tsx`, `src/components/ModeSelector.tsx`, `src/components/TopBar.tsx` (brand text), `src/App.tsx` (nav active underline, transparent nav), `vite.config.ts`, `index.html`.
- Create: `src/lib/contrast.ts`, `src/lib/contrast.test.ts`, `src/index.css.test.ts`.

**Interfaces:**
- Produces:
  - `contrastRatio(a: string, b: string): number`, where the arguments are hex `#rrggbb` or an HSL triplet `"H S% L%"`;
  - the classes `bg-role-<name>`, `text-role-<name>`, `border-role-<name>` and `role-gradient-<name>`;
  - the CSS variables `--role-<name>`, `--role-<name>-to` and `--app-gradient`.

- [ ] **Step 1: Failing tests**
  - `contrast.test.ts`:
    - `contrastRatio('#ffffff', '#000000')` ≈ 21;
    - `contrastRatio('#ffffff', '#ffffff')` = 1;
    - an HSL triplet input matches its hex equivalent within 0.01.
  - `index.css.test.ts` (node env, reads `src/index.css` with `fs`):
    - both `:root` and `.dark` define `--role-<name>` and `--role-<name>-to` for all 7 roles, and `--app-gradient`;
    - for every role except `power`, white against both stops in `:root` is ≥ 4.5;
    - light `--muted-foreground` against `#f8fafc` is ≥ 4.5;
    - dark `--muted-foreground` against `#0f172a` is ≥ 4.5;
    - the `@utility role-gradient-leaf` block exists;
    - `--popover` is used in `@theme` without an alpha suffix.
  - Run `./node_modules/.bin/vitest run src/lib src/index.css.test.ts`. Expected: FAIL.
- [ ] **Step 2: Implement** the tokens, `@theme` entries, `@utility role-gradient-*`, and the `body { background: var(--app-gradient); background-attachment: fixed }` rule, per Global Constraints.
  - **Card:** glass, with `bg-card/5 dark` and `bg-card/70 light` (or the equivalent arbitrary alpha), `border`, `rounded-[var(--radius)]` and `backdrop-blur-md`.
  - **Primary button:** the violet-to-blue gradient.
  - **ModeSelector:** a pill track, with the active pill in a gradient. Keep the existing `aria-label`, role and button semantics.
  - **Nav:** the active link has a 2 px violet underline.
  - **Brand:** gradient text.
  - **PWA colours:** as specified.
- [ ] **Step 3: Run** the whole vitest suite, tsc and biome. Update only the presentation tests whose class assertions changed.
- [ ] **Step 4: Commit** `feat(ui): style C theme tokens and shell`.

### Task 2: KPI tiles and BOM role dots

**Files:**
- Create: `src/components/ui/kpi-tile.tsx` and `kpi-tile.test.tsx`.
- Modify: `src/features/sizing/BOMPanel.tsx`, `fc/FCBOMPanel.tsx`, `converged/ConvergedBOMPanel.tsx`, `hpc/HPCBOMPanel.tsx`, and the 3-tier panel wherever it lives (find it with `grep -rl ThreeTier src/features/sizing`). Also modify `src/i18n` locales (4).
- Tests: the existing `*BOMPanel.test.tsx`.

**Interfaces:**
- Consumes the `role-gradient-<name>` and `bg-role-<name>` classes from Task 1.
- Produces `KpiTile({ role, icon, value, label }: { role: Role; icon: LucideIcon; value: string | number; label: string })`, with `type Role = 'leaf' | 'spine' | 'oob' | 'fc' | 'server' | 'cable' | 'power'` exported from `kpi-tile.tsx`.

- [ ] **Step 1: Failing tests**
  - `kpi-tile.test.tsx`: it renders the value and label, and the icon wrapper has the class `role-gradient-spine` for `role="spine"`.
  - Ethernet `BOMPanel.test.tsx`: with the default input it renders tiles labelled leafs, spines, OOB, cables and power, whose values equal the BOM's existing numbers (read them from `calculateBOM(DEFAULT_ETH_INPUT)` in the test, not hard-coded). Each switch row has a dot with `bg-role-leaf` / `bg-role-spine` / `bg-role-oob`.
  - `FCBOMPanel.test.tsx`: tiles for switches, ports, optics and power. Any existing advisory still renders its icon.
  - `HPCBOMPanel.test.tsx`: tiles for leaf switches, upper-tier switches, NICs, links and power, all from the BOM.
  - Run them. Expected: FAIL.
- [ ] **Step 2: Implement.** Use a tile row (`grid` with 4–5 columns, wrapping on narrow screens) at the top of each panel. Use the figures the BOM already exposes, with no new computation. Add the role dot before each model name. Convert the role `bg-[hsl(…)]` in these panels to tokens. Leave the semantic ones (saturation, severity) as they are.
- [ ] **Step 3: Run** vitest, tsc and biome. Check i18n parity in the 4 locales.
- [ ] **Step 4: Commit** `feat(ui): KPI tiles and role dots on results`.

### Task 3: Topology, racks and the PDF capture

**Files:**
- Modify:
  - `src/features/topology/nodes/SwitchNode.tsx`, `TopologyLegend.tsx`, `TopologyCanvas.tsx`;
  - `fc/FCTopologyLegend.tsx`, `fc/FCTopologyCanvas.tsx`, `fc/FCTopologyTab.tsx`;
  - `converged/ConvergedTopologyTab.tsx`;
  - `src/features/rack-elevation/RackDevice.tsx`, `ServerDevice.tsx`;
  - `src/features/topology/utils/captureTopologyPng.ts`.
- Tests: `SwitchNode.test.tsx`, `HPCRackElevationTab.test.tsx`, and a new `RackDevice.test.tsx` if none covers role colour.

**Interfaces:**
- Consumes the Task 1 classes.
- Produces `export const TOPOLOGY_CAPTURE_BG = '#ffffff'` in `captureTopologyPng.ts`. Both canvases pass it in place of the theme-based `bgColor`.

- [ ] **Step 1: Failing tests**
  - `SwitchNode`:
    - the leaf node has `role-gradient-leaf`;
    - the spine node has `role-gradient-spine`;
    - an HPC rail core and a Dragonfly spine node (built through `buildHPCTopologyGraph` with the rail-core and Dragonfly fixtures that already exist in its test) render `role-gradient-spine`;
    - the saturation border class is still applied.
  - `RackDevice`: leaf renders `bg-role-leaf`, FC renders `bg-role-fc`, and the server device renders `bg-role-server`.
  - `TopologyCanvas`: the capture is called with `TOPOLOGY_CAPTURE_BG`. Mock `captureTopologyPng` as in any existing canvas test, or assert the constant import.
  - Run them. Expected: FAIL.
- [ ] **Step 2: Implement.**
  - Replace the role colour maps with tokens. Node text is white on the gradient.
  - Legends use the same classes.
  - The React Flow background is transparent, and edges use `#64748b`.
  - Keep saturation untouched.
- [ ] **Step 3: Run** vitest, tsc and biome. `grep -rE "hsl\([0-9]+_" src` must list only `saturation.ts`, `alert.tsx` and severity usages.
- [ ] **Step 4: Commit** `feat(ui): role palette in topology and racks; white PDF topology capture`.

### Task 4: Inputs, Reference, alerts and docs

**Files:**
- Modify:
  - `src/components/ui/accordion.tsx`, `input.tsx`, `select.tsx` (the trigger only; the content stays opaque), `alert.tsx` (glass shape, severity colours kept);
  - `src/features/reference/ReferencePage.tsx` (tables in glass cards, violet links);
  - `docs/userguide*` (a short "Appearance" note);
  - `CHANGELOG.md` (an `[Unreleased]` entry);
  - the spec Status, set to "Implemented 2026-11-30".

- [ ] **Step 1:** Check the existing tests for the Reference page and inputs. Update only class-name assertions if needed. Add one assertion: the Reference table wrapper has the glass card class.
- [ ] **Step 2:** Implement per spec §5.5–5.6: a violet focus ring (`--ring`), translucent inputs, and accordions as glass cards.
- [ ] **Step 3:** Run vitest, tsc, biome and `./node_modules/.bin/vite build`.
- [ ] **Step 4:** Commit `feat(ui): style C on inputs, reference and alerts`.
