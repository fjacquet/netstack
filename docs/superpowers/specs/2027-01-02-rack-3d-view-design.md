# 3D Rack View — Design

**Date:** 2027-01-02
**Status:** Go-ahead given by the user ("lance les deux projets"); the choices marked *(call)* are Claude's.

## Intent
Show customers their future racks, live on screen during a meeting. It is a showpiece first and a technical tool second. Off by default; each user turns it on in their own browser.

## What it does
- A 2D / 3D switch on the Rack Elevation page, in Ethernet, three-tier, converged and HPC modes. 2D stays the default, and the choice is remembered in the browser.
- 3D shows every rack of the design side by side, to scale: cabinet size, switches and servers at their real height and slot *(call: one row up to 12 racks; larger designs get several rows with aisles)*.
- Drag to turn, scroll or pinch to zoom. Clicking a rack, or choosing it in the existing rack list, brings it to the front. "All racks" goes back to the overview.
- Pointing at a device shows its name, model and position.
- View only: moving devices stays in 2D, and manual moves there do not appear in 3D.

## Constraints
- Same device lists as the 2D view (`build…Devices`), so the picture never contradicts the parts list.
- One new dependency, `three` *(call: no React wrapper library)*, loaded only when 3D is turned on. It is part of the offline cache.
- Generic equipment faces, in the role colours of the app. No vendor logos or product photos *(call)*.
- Smooth with 200 racks of 40 devices: repeated parts are instanced, and frames are drawn only when something changes.
- Light and dark themes, reduced-motion preference, four languages. Without WebGL, a message explains it and 2D stays available.

## Not included
No 3D in the PDF (the user chose live only), no room layout, no import of 3D models.

## Back of the racks and cables
Added on 2027-01-02, after the user pointed out that the closed back hid where the cables go.
- The back of every cabinet is open. A "Back and cables" button turns the view around; "Front" returns.
- Every cable of the parts list is drawn, coloured by use, with a legend: servers, management, switch pair, uplinks, Fibre Channel, HPC fabric. Links between racks show both ends, going up to an overhead tray; cables of equipment that is in no drawn rack (storage arrays, HPC frontend spines, HPC switches already deployed) only show one end. HPC links are drawn one by one, even when one copper cable carries two.
- `three/rackCables.ts` derives the cables from the BOM, and its tests compare them with the BOM quantities in every mode.
- Cable paths are illustrative: tidy bundles, not a cabling plan. Switches hang on the back rails, ports towards the back, and each cable ends on a drawn port (changed on 2027-01-02 after the user pointed out that ports in front and cables at the back did not match). Bundles climb along the cabinet sides. `three/rackLayout.ts` holds this geometry.

## Parts
- `src/store/rackViewStore.ts` — the persisted 2D/3D choice
- `src/features/rack-elevation/three/rackRow.ts` — racks of a design as data, and their floor positions (pure, tested)
- `src/features/rack-elevation/three/deviceFace.ts` — front panel drawings
- `src/features/rack-elevation/three/rackScene.ts` — the Three.js scene
- `src/features/rack-elevation/three/Rack3DView.tsx` — React wrapper, lazy-loaded
