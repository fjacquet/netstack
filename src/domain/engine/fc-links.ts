import type { FCNetworkBOM } from '../schemas/fc-bom';

/** Cables from servers and storage arrays to the switches, both fabrics. */
export const hostStorageCables = (bom: FCNetworkBOM): number =>
  (bom.hostPortsPerFabric + bom.storagePortsPerFabric) * 2;
