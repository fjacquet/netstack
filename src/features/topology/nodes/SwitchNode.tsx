import { Handle, Position } from '@xyflow/react'
import type { NodeProps, Node } from '@xyflow/react'
import { Network, Share2, Monitor, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SwitchNodeData } from '../types'
import { getSaturationBorderClass } from '../utils/saturation'
import { ROLE_GRADIENT, ROLE_OF } from '@/lib/roleStyle'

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
 * Background gradient follows the role palette.
 */
export function SwitchNode({ data }: NodeProps<SwitchNodeType>) {
  const { t } = useTranslation()
  const Icon = roleIcons[data.role]

  const roleColor = ROLE_GRADIENT[ROLE_OF[data.role] ?? 'server']

  // HPC phasing (ADR-0019) replaces saturation colouring: muted / primary / dashed
  // An Ethernet switch already deployed has known ports: keep showing how full it gets
  const portsKnown = data.totalPorts > 0
  const saturation = getSaturationBorderClass(data.usedPorts, data.totalPorts)
  const borderColor = data.status
    ? data.status === 'existing' && portsKnown
      ? `${saturation} opacity-70`
      : data.status === 'existing'
      ? 'border-muted-foreground/40 opacity-70'
      : data.status === 'this-phase'
        ? 'border-primary'
        : 'border-dashed border-muted-foreground'
    : saturation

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
        <Icon size={18} className="text-white/80" />
        <span className="font-mono text-[12px] leading-tight text-white/90 text-center">
          {data.model}
          {data.count !== undefined && data.count > 1 ? ` ×${data.count}` : ''}
        </span>
        <span className="text-[12px] font-semibold leading-tight text-white capitalize text-center">
          {data.role}
        </span>
        {data.label && (
          <span className="text-[12px] leading-tight text-white text-center">{data.label}</span>
        )}
        {data.status && (
          <span className="text-[12px] leading-tight text-white/80 text-center">
            {t(`hpc.topology.status.${data.status}`)}
          </span>
        )}
        {(!data.status || portsKnown) && (
          <span className="text-[12px] leading-tight text-white/80 text-center">
            {data.usedPorts}/{data.totalPorts} ports
          </span>
        )}
      </div>
      <Handle type="source" position={Position.Top} />
    </div>
  )
}
