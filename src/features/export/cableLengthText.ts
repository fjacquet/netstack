import { MAX_SKU_M } from '@/domain/engine/cable-length'

/** Cable length for CSV and PDF; lengths beyond the stock ladder must be measured on site. */
export const cableLengthText = (m: number): string =>
  m > MAX_SKU_M ? `${m}m (over ${MAX_SKU_M} m: measure on site)` : `${m}m`
