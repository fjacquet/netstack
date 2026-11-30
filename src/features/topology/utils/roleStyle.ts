import type { Role } from '@/components/ui/kpi-tile'

// Full class names (no interpolation) so Tailwind keeps them.
export const ROLE_GRADIENT: Record<Role, string> = {
  leaf: 'role-gradient-leaf',
  spine: 'role-gradient-spine',
  oob: 'role-gradient-oob',
  fc: 'role-gradient-fc',
  fcb: 'role-gradient-fcb',
  server: 'role-gradient-server',
  cable: 'role-gradient-cable',
  power: 'role-gradient-power',
}

export const ROLE_SOLID: Record<Role, string> = {
  leaf: 'bg-role-leaf',
  spine: 'bg-role-spine',
  oob: 'bg-role-oob',
  fc: 'bg-role-fc',
  fcb: 'bg-role-fcb',
  server: 'bg-role-server',
  cable: 'bg-role-cable',
  power: 'bg-role-power',
}

/** Switch/device roles (Ethernet, three-tier, HPC, rack) mapped to the 7 palette roles. */
export const ROLE_OF: Record<string, Role> = {
  leaf: 'leaf',
  access: 'leaf',
  spine: 'spine',
  aggregation: 'spine',
  core: 'spine',
  border: 'spine',
  oob: 'oob',
  'fc-switch': 'fc',
  'fc-switch-b': 'fcb',
  server: 'server',
  ufm: 'server',
}
