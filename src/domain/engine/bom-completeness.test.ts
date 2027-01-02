/**
 * What is asked for must be cabled and listed. Expected values are computed by hand from the
 * port counts in the catalog (Dell and Broadcom data sheets).
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ETH_INPUT } from '@/domain/schemas/defaults';
import { buildFCCsvRows } from '@/features/export/exportFCCsv';
import { calculateFCBOM } from './fc-sizing';
import { calculateBOM } from './sizing';
import type { FCSizingInput } from '../schemas/fc-input';

const racks = (n: number, serverCount: number) => Array.from({ length: n }, () => ({ serverCount }));

describe('active uplinks per leaf', () => {
  it('cables every requested uplink, several links per spine', () => {
    // 4 racks = 8 leafs, 4 uplinks, 2 spines: 2 links per leaf-spine pair = 32 cables.
    // 20 servers x 4 ports / 2 leafs = 40 x 25G = 1000G over 4 x 100G = 2.5:1
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, racks: racks(4, 20), portsPerServerFrontend: 4, activeUplinksPerLeaf: 4 });
    expect(bom.spineSwitches).toBe(2);
    expect(bom.leafSpineCables).toBe(32);
    expect(bom.oversubscriptionRatio).toBe(2.5);
  });

  it('adds spines when two cannot take the links', () => {
    // 10 racks = 20 leafs x 4 uplinks = 80 links; 2 x 32 ports = 64. 4 spines, 1 link each.
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, racks: racks(10, 10), activeUplinksPerLeaf: 4 });
    expect(bom.spineSwitches).toBe(4);
    expect(bom.leafSpineCables).toBe(80);
  });

  it('adds a spine when the uplinks do not split evenly over two', () => {
    const bom = calculateBOM({ ...DEFAULT_ETH_INPUT, racks: racks(2, 10), activeUplinksPerLeaf: 3 });
    expect(bom.spineSwitches).toBe(3);
    expect(bom.leafSpineCables).toBe(12);
  });
});

describe('VLT ports', () => {
  const codes = (leafModel: 'S5212F-ON' | 'S5224F-ON' | 'S5248F-ON', activeUplinksPerLeaf: number) =>
    calculateBOM({ ...DEFAULT_ETH_INPUT, leafModel, activeUplinksPerLeaf }).violations.map((v) => v.code);

  it('flags uplinks plus 2 VLT links that exceed the 100G ports', () => {
    expect(codes('S5212F-ON', 2)).toContain('UPLINK_PORT_SATURATION'); // 4 > 3
    expect(codes('S5224F-ON', 4)).toContain('UPLINK_PORT_SATURATION'); // 6 > 4
    expect(codes('S5224F-ON', 2)).not.toContain('UPLINK_PORT_SATURATION');
    expect(codes('S5248F-ON', 4)).not.toContain('UPLINK_PORT_SATURATION'); // 4 + 2 QSFP28-DD
  });
});

const fc: FCSizingInput = {
  racks: racks(2, 10),
  hbaPortsPerServer: 2,
  storageTargetPorts: 4,
  storageArrayCount: 1,
  fcSwitchModel: 'G730',
  islPortsPerSwitch: 4,
  rackSize: '42U',
  serverUHeight: '1U',
  preferredGeneration: 'any',
  directorPorts: 'rear',
};

describe('FC licences and blades', () => {
  // Broadcom G730 brief: 48 base ports, then two 24-port SFP+ PODs and one 32-port SFP-DD POD
  it('G730 needs 3 PODs per switch to reach 128 ports', () => {
    // 124 servers (1 port per fabric) + 2 storage = 126 ports on one switch
    const bom = calculateFCBOM({ ...fc, racks: racks(4, 31) });
    expect(bom.fabricASwitches).toBe(1);
    expect(bom.switchPortsPerFabric).toBe(128);
    expect(bom.podLicensesRequired).toBe(6);
  });

  it('G730 licences step in PODs of 24', () => {
    const bom = calculateFCBOM({ ...fc, racks: racks(5, 10) }); // 52 ports
    expect(bom.switchPortsPerFabric).toBe(72);
    expect(bom.podLicensesRequired).toBe(2);
  });

  it('lists director port blades', () => {
    // 20 servers + 2 storage = 22 ports per fabric: one 64-port blade per X7-4
    const bom = calculateFCBOM({ ...fc, fcSwitchModel: 'X7-4' });
    expect(bom.portBladesRequired).toBe(2);
    // 140 + 2 = 142 ports: 3 blades of 64 per chassis
    expect(calculateFCBOM({ ...fc, fcSwitchModel: 'X7-4', racks: racks(7, 20) }).portBladesRequired).toBe(6);
    expect(buildFCCsvRows(bom).find((r) => r[0] === 'Blade')?.[3]).toBe('2');
    expect(calculateFCBOM(fc).portBladesRequired).toBe(0);
  });
});
