import type { LucideIcon } from 'lucide-react'

export type Role = 'leaf' | 'spine' | 'oob' | 'fc' | 'fcb' | 'server' | 'cable' | 'power'

// Literal class names so Tailwind can see them.
const GRADIENT: Record<Role, string> = {
  leaf: 'role-gradient-leaf',
  spine: 'role-gradient-spine',
  oob: 'role-gradient-oob',
  fc: 'role-gradient-fc',
  fcb: 'role-gradient-fcb',
  server: 'role-gradient-server',
  cable: 'role-gradient-cable',
  power: 'role-gradient-power',
}
const DOT: Record<Role, string> = {
  leaf: 'bg-role-leaf',
  spine: 'bg-role-spine',
  oob: 'bg-role-oob',
  fc: 'bg-role-fc',
  fcb: 'bg-role-fcb',
  server: 'bg-role-server',
  cable: 'bg-role-cable',
  power: 'bg-role-power',
}

export function KpiTile({ tone, icon: Icon, value, label }: { tone: Role; icon: LucideIcon; value: string | number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius)] border bg-card/70 p-3 dark:bg-card/5" data-testid="kpi-tile">
      <span data-testid="kpi-icon" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${GRADIENT[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div className="text-xl font-semibold leading-tight">{value}</div>
        <div className="truncate text-xs text-muted-foreground">{label}</div>
      </div>
    </div>
  )
}

export function KpiRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{children}</div>
}

export function RoleDot({ tone }: { tone: Role }) {
  return <span data-testid={`role-dot-${tone}`} aria-hidden="true" className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${DOT[tone]}`} />
}
