import { describe, it, expect } from 'vitest';
import ethDoc from '../../../docs/reference/ethernet-hardware-catalog.md?raw';
import fcDoc from '../../../docs/reference/fc-hardware-catalog.md?raw';
import { SWITCH_CATALOG } from './hardware';
import { CABLE_CATALOG } from './cables';
import { FC_SWITCH_CATALOG, FC_OPTICS_CATALOG } from './brocade';
import { mergeCatalog } from './loader';

const entries: [string, Record<string, object>][] = [
  ['SWITCH_CATALOG', SWITCH_CATALOG],
  ['CABLE_CATALOG', CABLE_CATALOG],
  ['FC_SWITCH_CATALOG', FC_SWITCH_CATALOG],
  ['FC_OPTICS_CATALOG', FC_OPTICS_CATALOG],
];

describe('catalog source fields', () => {
  it.each(entries)('%s: every entry has a URL sourceUrl and boolean verified', (_n, cat) => {
    for (const [id, spec] of Object.entries(cat)) {
      const s = spec as { sourceUrl?: unknown; verified?: unknown };
      expect(() => new URL(String(s.sourceUrl)), id).not.toThrow();
      expect(typeof s.verified, id).toBe('boolean');
    }
  });

  it('only the four fully confirmed entries are verified', () => {
    const ok = entries.flatMap(([, c]) => Object.entries(c).filter(([, s]) => (s as { verified: boolean }).verified).map(([k]) => k));
    expect(ok.sort()).toEqual(['FC-64G-SW-SFP+', 'S5212F-ON', 'S5224F-ON', 'Z9264F-ON']);
  });

  it('an override without the fields still loads', () => {
    const o = JSON.stringify({ X: { modelId: 'X', role: 'leaf', downlinkPorts: 1, downlinkSpeedGbE: 1, uplinkPorts: 0, maxPowerW: 1 } });
    const merged = mergeCatalog({ ...SWITCH_CATALOG }, o);
    expect(merged.X.verified).toBe(false);
    expect(merged.X.sourceUrl).toBe('');
  });
});

describe('reference documents cover the catalogs', () => {
  it.each(Object.keys(SWITCH_CATALOG))('ethernet doc names %s', (id) => { expect(ethDoc).toContain(id); });
  it.each(Object.keys(FC_SWITCH_CATALOG))('fc doc names %s', (id) => { expect(fcDoc).toContain(id); });
  it.each(Object.keys(FC_OPTICS_CATALOG))('fc doc names optics %s', (id) => { expect(fcDoc).toContain(id); });
});
