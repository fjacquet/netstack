import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVERGED_INPUT, DEFAULT_ETH_INPUT, DEFAULT_FC_INPUT } from './defaults';
import { clampConvergedInput, clampEthInput, clampFCInput, parseConvergedInput, parseEthInput, parseFCInput, recoverConvergedInput, recoverEthInput, recoverFCInput } from './parse-input';

describe('clamping to the schema limits', () => {
  it('keeps every number in range and whole', () => {
    const out = clampEthInput({ ...DEFAULT_ETH_INPUT, racks: [{ serverCount: -5 }, { serverCount: 9999 }, { serverCount: 3.6 }], rackPitchMm: 5, patchPanelDistanceM: 2.5 });
    expect(out.racks.map((r) => r.serverCount)).toEqual([0, 500, 4]);
    expect(out.rackPitchMm).toBe(100);
    expect(out.patchPanelDistanceM).toBe(2.5); // not an integer field
    expect(clampFCInput({ ...DEFAULT_FC_INPUT, hbaPortsPerServer: 0 }).hbaPortsPerServer).toBe(1);
    expect(clampConvergedInput({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 0 }).hbaPortsPerServer).toBe(0);
  });

  it('caps the number of racks and leaves valid input alone', () => {
    expect(clampEthInput({ ...DEFAULT_ETH_INPUT, racks: Array.from({ length: 300 }, () => ({ serverCount: 1 })) }).racks).toHaveLength(200);
    expect(clampEthInput(DEFAULT_ETH_INPUT)).toEqual(DEFAULT_ETH_INPUT);
  });
});

describe('reading saved input', () => {
  it('fills missing fields from the defaults', () => {
    expect(parseEthInput({ racks: [{ serverCount: 9 }] })).toEqual({ ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 9 }] });
    expect(parseFCInput({})).toEqual(DEFAULT_FC_INPUT);
    expect(parseConvergedInput({ hbaPortsPerServer: 2 })).toEqual({ ...DEFAULT_CONVERGED_INPUT, hbaPortsPerServer: 2 });
  });

  it('corrects one bad number without losing the rest', () => {
    expect(parseEthInput({ racks: [{ serverCount: 501 }, { serverCount: 7 }], leafModel: 'S5224F-ON' })).toMatchObject({
      racks: [{ serverCount: 500 }, { serverCount: 7 }], leafModel: 'S5224F-ON',
    });
  });

  it('refuses what cannot be corrected', () => {
    expect(parseEthInput({ leafModel: 'S9999' })).toBeNull();
    expect(parseFCInput({ racks: 'many' })).toBeNull();
    expect(parseConvergedInput(null)).toBeNull();
  });
});

describe('recovering stored input', () => {
  it('an emptied number, as older forms stored it, does not cost the design', () => {
    const saved = { racks: [{ serverCount: 40 }, { serverCount: '' }, { serverCount: null }], leafModel: 'S5224F-ON', rackPitchMm: '', portsPerServerBackend: '2' };
    const expected = { ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 40 }, { serverCount: 0 }, { serverCount: 0 }], leafModel: 'S5224F-ON', portsPerServerBackend: 2 };
    expect(recoverEthInput(saved)).toEqual(expected);
    expect(parseEthInput(saved)).toEqual(expected);
  });

  it('only the field that cannot be read falls back', () => {
    expect(recoverEthInput({ racks: [{ serverCount: 9 }], leafModel: 'S9999', rackSize: '24U' })).toEqual({
      ...DEFAULT_ETH_INPUT, racks: [{ serverCount: 9 }], rackSize: '24U',
    });
    expect(recoverFCInput({ fcSwitchModel: 'G820', racks: [] })).toEqual({ ...DEFAULT_FC_INPUT, fcSwitchModel: 'G820' });
    expect(recoverConvergedInput('garbage')).toEqual(DEFAULT_CONVERGED_INPUT);
  });
});
