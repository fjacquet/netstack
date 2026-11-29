import { Handle, Position } from '@xyflow/react'
import type { NodeProps, Node } from '@xyflow/react'
import { Network, Share2, Monitor, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SwitchNodeData } from '../types'
import { getSaturationBorderClass } from '../utils/saturation'

type SwitchNodeType = Node<SwitchNodeData, 'switchNode'>

const roleIcons = {
  leaf: Network,
  spine: Share2,
  oob: Monitor,
  border: Globe,
  access: Network,
  aggregation: Share2,
  core: Share2,
} as const

/**
 * Custom ReactFlow node for spine/leaf/OOB switches.
 * Renders role icon, model name, role label, and port utilization.
 * Border color reflects port saturation (green < 80%, amber >= 80%, red >= 100%).
 * Background fill varies by role (blue/purple/gray).
 */
export function SwitchNode({ data }: NodeProps<SwitchNodeType>) {
  const { t } = useTranslation()
  const Icon = roleIcons[data.role]

  const roleColor =
    data.role === 'leaf' || data.role === 'access'
      ? 'bg-[hsl(213_94%_92%)] dark:bg-[hsl(213_94%_20%)]'
      : data.role === 'spine'
        ? 'bg-[hsl(270_91%_92%)] dark:bg-[hsl(270_91%_20%)]'
        : data.role === 'border'
          ? 'bg-[hsl(142_76%_92%)] dark:bg-[hsl(142_76%_20%)]'
          : data.role === 'aggregation'
            ? 'bg-[hsl(38_92%_92%)] dark:bg-[hsl(38_92%_20%)]'
            : data.role === 'core'
              ? 'bg-[hsl(270_91%_92%)] dark:bg-[hsl(270_91%_20%)]'
              : 'bg-muted'

  // HPC phasing (ADR-0019) replaces saturation colouring: muted / primary / dashed
  const borderColor = data.status
    ? data.status === 'existing'
      ? 'border-muted-foreground/40 opacity-70'
      : data.status === 'this-phase'
        ? 'border-primary'
        : 'border-dashed border-muted-foreground'
    : getSaturationBorderClass(data.usedPorts, data.totalPorts)

  return (
    <div
      role="button"
      aria-label={t('topology.nodeAriaLabel', { model: data.model, role: data.role }) + (data.label ? ` ${data.label}` : '')}
      className={[
        'rounded-lg p-2 min-w-[120px] min-h-[64px] shadow-sm hover:shadow-md transition-shadow',
        'border-2 hover:border-[3px] cursor-pointer select-none',
        roleColor,
        borderColor,
      ].join(' ')}
    >
      <Handle type="target" position={Position.Bottom} />
      <div className="flex flex-col items-center gap-0.5">
        <Icon size={18} className="text-foreground/70" />
        <span className="font-mono text-[12px] leading-tight text-foreground/90 text-center">
          {data.model}
          {data.count !== undefined && data.count > 1 ? ` ×${data.count}` : ''}
        </span>
        <span className="text-[12px] font-semibold leading-tight text-foreground capitalize text-center">
          {data.role}
        </span>
        {data.label && (
          <span className="text-[12px] leading-tight text-foreground text-center">{data.label}</span>
        )}
        {data.status && (
          <span className="text-[12px] leading-tight text-muted-foreground text-center">
            {t(`hpc.topology.status.${data.status}`)}
          </span>
        )}
        {!data.status && (
          <span className="text-[12px] leading-tight text-muted-foreground text-center">
            {data.usedPorts}/{data.totalPorts} ports
          </span>
        )}
      </div>
      <Handle type="source" position={Position.Top} />
    </div>
  )
}
