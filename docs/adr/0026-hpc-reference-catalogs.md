# ADR-0026: Two Reference Catalogs as Documents, Source of the App Catalog

## Status
Accepted

## Date
2026-11-28

## Context
HPC/AI hardware is new to the user, and generations change quickly (NDR 400G → XDR 800G → 1.6T within about 3 years). Presales work needs a readable reference on hardware specs and on connector/optic/cable choice, outside the app. The app catalog (`src/domain/catalog/hpc.ts`) needs the same figures. Many public figures come from resellers and disagree with each other.

## Decision
Keep two reference catalogs as Markdown documents in `docs/reference/`:
1. `hpc-ai-hardware-catalog.md`: switches (NVIDIA InfiniBand, Spectrum-X, Dell PowerSwitch), NICs, GPU node platforms.
2. `connectors-optics-cables.md`: cage form factors and capacity (lanes × lane speed), optic types, copper/active cables, reach, and a step-by-step link selection guide.

Every figure carries a verification mark (official ✅ / reseller ⚠️ / unpublished ❌) and a source link. These documents are the source for the app catalog. A catalog entry is `verified: true` only if its reference row is ✅. Connector choice guidance stays a document; it is not an app feature in this milestone.

## Consequences
- One place to update when a new generation ships; the app catalog follows.
- Reviewers can trace every catalog value to a source.
- The documents must be refreshed with each catalog change. A stale reference is a quoting risk.

## Follow-up
JSON overrides for the HPC catalog are not wired: `HPCSwitchModelId` is a closed union, so wiring them needs dynamic model ids first. The unused `mergeHPCSwitchCatalog` was removed.
