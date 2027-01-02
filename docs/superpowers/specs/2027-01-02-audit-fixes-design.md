# Audit Fixes — Design

**Date:** 2027-01-02
**Status:** Approved by the user on 2027-01-02, with the single-rack length fix
**Branch:** `fix/audit-quantities` (first of four, see §7)

## 1. Intent

A whole-repo audit on 2027-01-02 found 19 problems. The user has time for cleanup and wants all of them fixed. There is no deadline and no incident behind it.

NetStack is a presales tool: people order from its output. The result must be that the parts list, the diagrams and the exports agree with each other and describe something that can be built.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every finding in §5 is fixed, or has a recorded reason for staying.
- Each behaviour fix has a test that failed before the fix.
- Accepted decision records (ADRs) that change are amended in the same pull request.

**Non-goals**
- Features beyond the findings. The 3D rack view is a separate project; it starts after pull request 1, whose rack data it needs.
- A shared order list for the exports (approach B, not chosen).
- Re-checking catalog figures against vendor documents.
- HPC fabric sizing. HPC changes only where it reuses the Ethernet frontend engine and exports.
- Repairing old lint warnings.

**Anti-goals**
- A quantity that changes without being listed in the changelog.
- A fix in one mode that leaves the same fault in another.
- Saved profiles or stored inputs lost by the upgrade.

## 3. Constraints

- Layers stay one-way: domain, then store, then features. Domain code has no React. Types come from Zod. No `any`.
- Ethernet and FC stay parallel (ADR-0009).
- Every new interface text exists in en, fr, de and it. CSV and PDF text stays English, as today.
- CSV columns do not change. Rows may be added or corrected.
- No new dependency.
- Pull requests are merged with merge commits, never squashed. Subagents run on sonnet.
- Run `npm ci` first: installed packages were older than the lockfile during the audit.

## 4. Approaches

The exports, the PDF and the screens each build their own parts rows, which is how findings 1, 11 and 12 arose.

- **A. Patch each place (chosen by the user).** Smallest change and lowest risk. A future part can still be forgotten in one output, so tests in §6 compare the outputs.
- **B. One shared order list for CSV and PDF.** Removes that class of bug in the exports; a larger change. Recommended by Claude, not chosen.
- **C. One list for screens too.** No duplication left, but rewrites two panels of about 850 lines each.

## 5. The fixes

Numbers are the audit's. "Decided" means the user was shown the choice and raised no objection. Everything else is Claude's call, open to correction.

### 5.1 Quantities (pull request 1)

**4. Border switches use spine ports and cables.**
- Each border leaf links once to each upper switch, limited by its own uplink ports: `min(upper switches, border model uplinkPorts)`. Upper means spine in leaf-spine, and core in three-tier, as the diagrams already draw.
- New required BOM field `borderLeafCables` in both Ethernet BOMs. It is 0 without border leafs, and shown as its own row on screen, CSV and PDF when above 0. Its speed is the border model's uplink speed and its length is that of the leaf-spine (or access-aggregation) link.
- With fibre, `qsfp28Count` grows by 2 per border cable.
- Leaf-spine: `spines = max(2, ceil((leafs + border leafs) / spine ports))`, and `SPINE_CAPACITY_EXCEEDED` uses the same sum.
- Three-tier: border links are added to the core's port demand.
- Links between border leafs, and their management ports, stay unmodelled. Amend ADR-0011 (decided).

**5. The copper warning uses each link's own length and speed.**
- The warning covers links between switches. Compare the cable length shown in the schedule (not the raw run) with the DAC limit for that link's speed, so it cannot contradict the PDF connectivity table. `computedDistanceM` carries that length.
- Server links stay inside one rack and never exceed their limit, so they raise nothing.
- Limits: 25G 3 m and 100G 5 m, as now. Add 400G 2 m, the repo's existing figure for 50G lanes (`HPC_REACH_M`). `connectivity.ts` uses the same limit per link speed, and so does the `dacLimitM` of `PATCH_PANEL_RECOMMENDED`.
- In three-tier, the access-to-aggregation run is rack pitch × rack count plus both vertical drops. With one rack it keeps today's value and never becomes 0 m. Aggregation-to-core stays at one rack pitch, because both sit in network racks.
- At most one DAC warning per BOM: the link that exceeds its limit by most.

**8. Long runs show their real length.**
- Up to 10 m, lengths still round up to 1, 3, 5 or 10 m. Above that, the value is the run plus 15% slack, rounded up to a whole metre: a 103.7 m run gives 120.
- Screen, CSV and PDF show such a length with "over 10 m: measure on site".

**9. Switch height comes from the catalog.**
- Server-rack overhead is 1U plus two leafs (or access switches) at their real height, in the engines, in converged mode and in the rack drawings.
- Network racks are filled in order, and a switch never spans two racks. One domain function does this, used both for the rack count and for the drawings. This also covers FC directors of 8U to 14U in converged mode.
- In converged mode the drawing follows the placement the engine already uses (marked there as the user's decision): with one server rack, FC switches are drawn in that rack; with two or more, they share the network racks, after the Ethernet switches. The separate "FC Network Rack" entry goes away.
- Choosing network rack 2 shows rack 2's switches. Today every network rack shows all of them.

**10. Storage ports are per array (decided).**
- The engine keeps multiplying ports by arrays, so sizing does not change. Labels, help texts, the FC inputs PDF page, the schema comment and the user guide say "per array".
- `minStoragePorts` stays a total, and its message says "in total, across all arrays".

**17. FC switches are all connected.**
- In a fabric of `n > 1` switches, ISLs per fabric are `max(ceil(host ports / 7), n)`. That is enough for a ring, so every switch stays connected if one link fails, and it is the layout the diagram already draws. For two switches it equals today's minimum of 2. The diagram does not change. Amend ADR-0010.

### 5.2 Exports and diagrams (pull request 2)

**1. Border switches appear in the leaf-spine CSV and PDF**, as the three-tier exports already do. HPC and converged reuse these, so they gain it too.

**7. Equipment already owned (decided).**
- BOMs keep the real spine and core counts. `resultStore` stops setting them to 0.
- Two small domain helpers return the count to order: 0 when `bom.input` says the tier is already there. Parts tables, KPI tiles, switch totals, CSV, PDF and sources use them, in Ethernet and converged modes.
- Diagrams and rack drawings show the real switches, labelled "existing", as ADR-0019 intended. Cables and ratios do not change.
- The converged panel shows the same "existing" label as the Ethernet panel.

**6. Diagrams in the PDF match the design.**
- Each canvas captures inside its own element, not the first diagram on the page.
- Pictures are stored against the BOM object they were drawn from (a `WeakMap`), per diagram: main, fabric A, fabric B. The PDF gets a picture only if it belongs to the BOM being exported.
- Converged leaf-spine and three-tier canvases are captured too.
- Consequence: after changing inputs, the PDF shows the existing "open the Topology tab before exporting" text until the diagram has been viewed again. A missing picture is better than a wrong one.

**11. Correct speeds.**
- CSV speed columns come from the catalog: downlink speed for server links and leafs, uplink speed for links between switches.
- New warning `SERVER_SPEED_MISMATCH` when the chosen server speed differs from the leaf or access model's port speed. It is part of both Ethernet violation types, so it appears on screen, in the CSV and in the PDF. It does not change quantities.

**12. FC host and storage cables are listed.** One row, `(host + storage ports per fabric) × 2`, on screen, CSV and PDF.

### 5.3 Profiles and input checks (pull request 3)

**2. Profiles cannot be wiped.**
- The name box accepts at most 100 characters. The stored schema drops its upper limit, so profiles hidden today by a long name show up again.
- Profiles are validated one by one. Unreadable ones are not listed, but every write keeps them as they were.
- If the stored text is not a list at all, it is copied to `netstack-profiles-backup` before anything is written.

**3. Loading a profile rebuilds the open form.** `App` holds a counter that goes up on each load and is used as the input form's React `key`.

**13. Impossible numbers never reach the engine.**
- Ethernet, FC and converged forms round and clamp numbers to the schema's limits before storing them, as the HPC form does. On leaving a field, it shows the stored value.
- Stored input is checked at start, after existing migrations. Out-of-range numbers are clamped, so one bad field does not cost the user their racks. Defaults are used only if the input is still invalid after that.
- If an engine still fails, the result is cleared rather than left stale.

**14. Old profiles are completed from defaults**, never from what is on screen. Ethernet, FC and converged profiles get the same clamping as stored input (finding 13). Every mode then validates the profile; one that is still invalid shows the existing `profiles.invalidProfile` message and changes nothing. The FC defaults move to `defaults.ts`.

**15. Failures are shown.**
- A failed profile save keeps the typed name and says so. A failed PDF says so. Both use `window.alert`, like the existing profile message.
- Profile ids are made with `crypto.getRandomValues`, which works without HTTPS, and remain valid UUID v4.

### 5.4 Cleanup (pull request 4)

**16.** Delete the five test files that only hold `it.todo`. Real tests arrive with each fix.

**18.** Delete `PlaceholderTab.tsx` and `ui/toggle.tsx`, and remove `@hookform/resolvers` and `@radix-ui/react-toggle`. Remove the direct `brace-expansion` dependency if the lockfile still resolves to 5.1.6 or later without it; otherwise leave it. **Keep** the catalog loader: ADR-0012 chose it (decided).

**19.** One `downloadBlob(blob, filename)` helper for all CSV and PDF downloads, and one PDF handler in `TopBar` in place of five. The converged store imports its defaults from `defaults.ts`.

## 6. Checks

- Each fix starts with a failing test that uses the audit's own case where there is one: 16 racks with 2 border leafs; 10 racks at 100G; a patch panel at 50 m; `S5296F-ON` with 39 servers in 42U; 8 servers with 128 storage ports per fabric; a 101-character profile name; loading a profile with the form open; −5 servers.
- For leaf-spine, three-tier and FC, a test checks that every switch and cable quantity in the BOM appears in both the CSV and the PDF.
- Existing tests that assert old behaviour are updated only where §5 changes it: spine count 0 in `resultStore`, and the 10 m cap in `cable-length`.
- Types, lint at error level, all tests and the build pass before each pull request.
- Diagram capture is checked once in a real browser, in converged mode with FC on, because jsdom cannot draw it.

## 7. Delivery

Four pull requests in the order of §5, each branched from `main` after the previous one is merged. Each updates `docs/CHANGELOG.md`, and the user guide and the formulas in `CLAUDE.md` where they change. Pull request 1's changelog entry lists which designs now give different numbers: those with border leafs, `S5296F-ON` or `Z9264F-ON`, runs over 10 m, and FC fabrics with many storage ports and few hosts.

## 8. Added at approval

A single-rack leaf-spine design listed its leaf-spine cables at 0 m, although the spines sit in another rack. Pull request 1 fixes it: one rack counts as one rack pitch plus both vertical drops, like any other count. Border cables inherit that length.

## 9. Left to the builder

Names of helpers, exact wording of messages, file placement inside each layer, and how "existing" is drawn.
