import type { TFunction } from 'i18next'
import type { Rack } from './three/rackRow'

const KEY = { server: 'rack.serverRack', network: 'rack.networkRack', fabric: 'hpc.fabricRack' } as const

export const rackTitle = (rack: Rack, t: TFunction): string => t(KEY[rack.kind], { n: rack.number })
