# Visual Refresh (style C) — Design

**Date:** 2026-11-30
**Status:** Draft (builder check done)
**Branch:** `feat/visual-refresh`
**Mockups:** `.superpowers/brainstorm/56108-1796067576/content/` (`visual-style.html`, `light-theme.html`, `scope.html`). They are git-ignored, so the values that matter are copied below.

## 1. Intent

The user asked to make the site "much more visual". The purpose, in their words, is to make the tool attractive: a more modern, polished look (colours, icons, layout) so the tool itself carries credibility in front of customers.

Today the app uses the stock shadcn zinc theme: grey on white, or grey on near-black. Results are tables and badges. The role colours that do exist are hard-coded as `bg-[hsl(…)]` in about a dozen files.

## 2. Goals, non-goals, anti-goals

**Goals (decided with the user)**
- **Style C, "modern / gradients":**
  - a violet-to-blue radial gradient background;
  - "glass" cards: translucent fill, thin light border, larger radius;
  - icons in coloured gradient tiles;
  - the brand name in gradient text.
- **Two variants:**
  - dark, a deep indigo to navy gradient;
  - light "lavender", a pale indigo to off-white gradient, with white translucent cards and a soft indigo shadow.
  - The light/dark toggle and system detection stay.
- **Every screen:**
  - the shell (top bar, mode selector, page nav);
  - Inputs, Results (all modes), Topology (all modes, with legends), Racks (all modes), Reference.
- **One role palette shared everywhere.** It drives the KPI tiles, the BOM row dots, the topology nodes, the rack devices and the legends.

**Non-goals**
- The PDF and CSV exports. The PDF stays white and sober.
- New features, new data, layout restructuring beyond what the style needs.
- Animations beyond the existing hover and transitions.
- New dependencies.

**Anti-goals**
- **Lost legibility.** Text and badges below WCAG AA contrast in either theme, or a topology or rack that is harder to read than today.
- **Colour that changes meaning.** Saturation borders (green / amber / red) and advisory severity keep their meaning, and role colours never collide with them.
- **Colour duplicated again.** After the change, role colours live in one place.
- **Engine or BOM changes.** Any test outside presentation that changes result is a failure.

## 3. Constraints

- Tailwind v4 with `@theme inline` in `src/index.css`, and shadcn components in `src/components/ui/`. There is no `tailwind.config.js`.
- `@custom-variant dark` uses the `.dark` class, set by `ThemeProvider`.
- The lucide icons are already installed. The nav also uses `public/icon-*.png`.
- i18n stays in 4 locales. Any new label (for example KPI tile captions) gets all four.
- Use `./node_modules/.bin/{vitest,tsc,vite,biome}`. `biome check . --diagnostic-level=error` must be clean.
- Never squash. Every subagent runs on sonnet.

## 4. Approaches

1. **Theme tokens first (chosen by the user).**
   - Redefine the CSS variables in `index.css` for both variants, and add role tokens.
   - Set the gradient once on `body`, and the glass look once in `Card`.
   - Then make targeted component edits that consume the tokens.
   - The trade-off: little code and a single source of truth, but every screen must be checked in both themes.
2. **Per-component hard-coded classes.** This is fast at first, but duplicates hundreds of colours, the light variant drifts, and one tweak means touching everything. It was rejected.
3. **A UI kit or theme library.** It is a new dependency for what Tailwind v4 already does, and risks fighting shadcn. It was rejected.

## 5. Design

### 5.1 Tokens (`src/index.css`)

**Base shadcn variables.** Keep the same names and retune them to indigo-tinted values.
- **Dark**
  - background `#0f172a`;
  - card: white at about 5% over the gradient, implemented as a translucent card colour;
  - border: white at about 10%;
  - muted foreground `#94a3b8`;
  - primary: violet `#7c3aed` to blue `#2563eb` (for gradient buttons), with a solid fallback `#7c3aed`.
- **Light**
  - background `#f8fafc`;
  - card: white at about 70%;
  - border `#c7d2fe`;
  - muted foreground `#64748b`;
  - primary `#7c3aed`.

**New tokens**, exposed through `@theme inline` so classes such as `bg-role-leaf` work:

| Token | Role | Gradient (tile and node) |
|---|---|---|
| `--role-leaf` | Ethernet leaf, HPC leaf | `#8b5cf6 → #6366f1` |
| `--role-spine` | spine, core, aggregation, HPC upper tiers | `#06b6d4 → #3b82f6` |
| `--role-oob` | OOB, frontend, management | `#10b981 → #059669` |
| `--role-fc` | FC switches and directors | `#f59e0b → #d97706` |
| `--role-server` | servers and nodes | `#64748b → #475569` |
| `--role-cable` | cables and optics | `#64748b → #475569` |
| `--role-power` | power | `#f59e0b → #ef4444` |

- `--app-gradient`:
  - dark: `radial-gradient(circle at 15% 0%, #312e81, #0f172a 55%)`;
  - light: `radial-gradient(circle at 15% 0%, #e0e7ff, #f8fafc 55%)`.
- `--radius`: `0.875rem` (14 px) for cards.

FC amber sits close to the warning amber. The builder must keep warning advisories visually distinct, for example by giving the warning an icon and border while FC is a filled tile. The contrast check settles it.

### 5.2 Shell

- **Body:** `background: var(--app-gradient)`, fixed to the viewport. The top bar and nav are transparent, with a hairline border.
- **Brand:** "NetStack" in gradient text (`#a78bfa → #22d3ee` dark; `#7c3aed → #0891b2` light).
- **ModeSelector:** a pill group. The track is translucent and the active mode is a gradient pill. The inactive modes use muted text.
- **Page nav:**
  - the active tab gets a 2 px violet underline;
  - the PNG icons stay, lucide fills the gaps.

### 5.3 Shared components

- **`Card`:** glass (translucent card colour, `border`, radius 14 px, `backdrop-blur` where supported). This one edit restyles every panel.
- **New `KpiTile`** (`src/components/ui/kpi-tile.tsx`): an icon in a 22 px gradient tile for one role token, a big number, and a caption. It is used on top of every Results panel.
  - **Ethernet:** leafs, spines, OOB, cables, power.
  - **3-tier:** access, aggregation, core, cables, power.
  - **FC:** switches, ports, optics, power.
  - **Converged:** both of the above, condensed.
  - **HPC:** leaf and upper-tier switches, NICs, links, power.
  - The builder picks the exact tiles from what each BOM already exposes. No new computation.
- **BOM rows:** a role-coloured dot before each model name.
- **Alerts:** keep the severity colours, use the glass card shape, and keep the icon.
- **Buttons:**
  - primary is a gradient;
  - secondary and ghost are translucent.

### 5.4 Topology and racks

- **Nodes and rack devices:** replace the hard-coded `bg-[hsl(…)]` maps in `SwitchNode.tsx`, `RackDevice.tsx`, `ServerDevice.tsx` and the FC/converged equivalents with the role tokens. Nodes get the role gradient and white text. Rack devices get the solid role colour.
- **Saturation borders** (`saturation.ts`) keep green / amber / red.
- **Legends** (`TopologyLegend.tsx`, `FCTopologyLegend.tsx`) read the same tokens.
- **Canvas:** the canvas background is transparent so the page gradient shows. Edges use the muted colour.

### 5.5 Reference

- Markdown tables sit in glass cards.
- Headings use the foreground colour, links use violet.
- The ✅/⚠️/❌ marks are unchanged.

### 5.6 Inputs

- The accordions become glass cards.
- Inputs get a translucent fill.
- The focus ring is violet.

## 6. Calls made by the designer (check these)

1. **The PDF topology image is always captured on white** (`#ffffff`), whatever the theme, so the PDF stays white and sober (the user's choice). This replaces the theme-following `bgColor` in `TopologyCanvas.tsx:87` and the FC equivalent. Edges and node text must stay legible on white: role-gradient nodes have white text, and edges use a mid slate (`#64748b`) that reads on both.
2. Role colours for HPC: leaf is violet; all upper tiers (spine, aggregation, rail core, Dragonfly spine) are cyan; storage reuses the same roles; frontend is green.
3. The KPI tiles show only figures the BOMs already compute.
4. The PNG nav icons stay. They are not replaced by lucide.
5. `backdrop-blur` is progressive: without support, cards are simply translucent.
6. **AA applies to node and tile labels too.** White text sits on role gradients whose stops are darkened enough for AA at 12 px; the values in §5.1 are starting points. Expected fixes: FC `#d97706 → #b45309`, spine `#0891b2 → #2563eb`, OOB `#059669 → #047857`. Power tiles carry no text on the gradient.
7. **Token storage:**
   - The existing convention stays: space-separated HSL triplets used as `hsl(var(--x))`.
   - Translucency uses alpha at the use site (`hsl(var(--card) / 0.05)`) or a dedicated triplet.
   - Each role has two triplets, `--role-<name>` (solid, the first stop) and `--role-<name>-to` (the second stop).
   - Racks use the solid colour; tiles and nodes use the gradient between the two.
   - `--app-gradient` is a full `radial-gradient(...)` value, used only on `body`.
8. **Migration scope:**
   - Every hard-coded `bg-[hsl(…)]` that encodes a **role** moves to the tokens. That covers the topology nodes, legends, rack and server devices, and the role colours in `BOMPanel`, `FCBOMPanel`, `ConvergedBOMPanel`, `FCTopologyTab` and `ConvergedTopologyTab`.
   - **Saturation** (`saturation.ts`) and **advisory severity** colours stay semantic and stay where they are, as their single home.
   - Each hard-coded colour is classified as role or semantic during the work.
9. **Popovers, dropdowns, selects and tooltips stay opaque**, on the solid card colour of the theme, for legibility.
10. **PWA `theme_color` and `background_color`** become `#0f172a`, along with the `<meta name="theme-color">`.

## 7. Left to the builder

- Exact HSL values after the contrast checks, for small text on glass in light mode especially.
- The tile selection per mode, within §5.3.
- Spacing and hover states.

## 8. Verification

- All existing tests pass. Presentation tests that assert class names are updated, and no engine test changes.
- `tsc`, `biome` and `vite build` are clean.
- **Chrome check, both themes:**
  - every mode × every page (Inputs, Results, Topology, Racks, Reference);
  - PDF export still produced;
  - contrast spot-checks on muted text, badges and alerts.
