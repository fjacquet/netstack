import { cn } from '@/lib/utils'

interface ServerDeviceProps {
  serverNumber: number
  uHeight: number
  uSlot: number
}

export function ServerDevice({ serverNumber, uHeight, uSlot }: ServerDeviceProps) {
  return (
    <div
      style={{ height: `${uHeight * 40}px` }}
      className={cn(
        'w-full rounded select-none',
        'flex items-center px-3 gap-2 relative',
        'border-2 border-border',
        'bg-role-server text-white',
      )}
      role="img"
      aria-label={`Server ${serverNumber}, ${uHeight}U, at U${uSlot}`}
    >
      <span className="text-xs text-white/90 truncate">
        Server {serverNumber}
      </span>
      {uHeight > 1 && (
        <span className="text-[10px] absolute top-0.5 right-1 text-white/70">
          {uHeight}U
        </span>
      )}
    </div>
  )
}
