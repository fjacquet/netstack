/**
 * Localized message bodies for HPC violations and advisories, shared by the BOM panel and the PDF export.
 */
import type { TFunction } from 'i18next'
import { HPCAdvisorySchema, HPCConstraintViolationSchema } from '@/domain/schemas/hpc-bom'
import type { HPCAdvisory, HPCBOM, HPCConstraintViolation } from '@/domain/schemas/hpc-bom'

type AnyViolation = HPCBOM['violations'][number]
type AnyAdvisory = HPCBOM['advisories'][number]

const optionCodes = (options: readonly { shape: { code: { value: string } } }[]) =>
  new Set(options.map((o) => o.shape.code.value))
const HPC_VIOLATION_CODES = optionCodes(HPCConstraintViolationSchema.options)
const HPC_ADVISORY_CODES = optionCodes(HPCAdvisorySchema.options)

export const isHPCViolation = (v: AnyViolation): v is HPCConstraintViolation => HPC_VIOLATION_CODES.has(v.code)
export const isHPCAdvisory = (a: AnyAdvisory): a is HPCAdvisory => HPC_ADVISORY_CODES.has(a.code)

export const TECH_KEYS = { infiniband: 'hpc.techInfiniband', ethernet: 'hpc.techEthernet' } as const

export function violationBody(t: TFunction, v: HPCConstraintViolation): string {
  switch (v.code) {
    case 'HPC_NODE_COUNT_EXCEEDS_TARGET':
      return t('hpc.bom.violationNodeCount', { targetNodes: v.targetNodes, deployedNodes: v.deployedNodes, quoteNodes: v.quoteNodes })
    case 'HPC_SWITCH_TECH_MISMATCH':
      return t('hpc.bom.violationTechMismatch', { fabric: t(`hpc.bom.fabric.${v.fabric}`), modelId: v.modelId, tech: t(TECH_KEYS[v.tech]) })
    case 'HPC_SPEED_UNSUPPORTED':
      return t('hpc.bom.violationSpeed', { fabric: t(`hpc.bom.fabric.${v.fabric}`), modelId: v.modelId, speedGbps: v.speedGbps })
    case 'HPC_FABRIC_CAPACITY_EXCEEDED':
      return t('hpc.bom.violationCapacity', { fabric: t(`hpc.bom.fabric.${v.fabric}`), endpoints: v.endpoints, maxEndpoints: v.maxEndpoints })
    case 'HPC_PLANE_SPLIT_UNEVEN':
      return t('hpc.bom.violationPlaneSplit', { fabric: t(`hpc.bom.fabric.${v.fabric}`), linksPerNode: v.linksPerNode, planes: v.planes })
    case 'HPC_RAIL_POD_LIMIT':
      return t('hpc.bom.violationRailPodLimit', { fabric: t(`hpc.bom.fabric.${v.fabric}`), pods: v.pods, maxPods: v.maxPods })
    case 'HPC_DRAGONFLY_GROUP_LIMIT':
      return t('hpc.bom.violationDragonflyGroupLimit', { fabric: t(`hpc.bom.fabric.${v.fabric}`), groups: v.groups, maxGroups: v.maxGroups })
  }
}

export function advisoryBody(t: TFunction, a: HPCAdvisory): string {
  switch (a.code) {
    case 'HPC_RECABLING_REQUIRED':
      return t('hpc.bom.advisoryRecabling', { fabric: t(`hpc.bom.fabric.${a.fabric}`), spinesThisPhase: a.spinesThisPhase, targetSpines: a.targetSpines })
    case 'HPC_REACH_EXCEEDED':
      return t('hpc.bom.advisoryReach', {
        fabric: t(`hpc.bom.fabric.${a.fabric}`), tier: t(`hpc.bom.tier.${a.tier}`),
        medium: t(`hpc.bom.medium.${a.medium}`), distanceM: a.distanceM, maxReachM: a.maxReachM,
      })
    case 'HPC_UNVERIFIED_CATALOG':
      return t('hpc.bom.advisoryUnverified', { modelId: a.modelId })
    case 'HPC_SPINE_ROUNDING':
      return t('hpc.bom.advisorySpineRounding', {
        fabric: t(`hpc.bom.fabric.${a.fabric}`), requiredSpines: a.requiredSpines,
        roundedSpines: a.roundedSpines, uplinksPerLeaf: a.uplinksPerLeaf,
      })
    case 'HPC_RAIL_PARTIAL_SU':
      return t('hpc.bom.advisoryRailPartialSU', { fabric: t(`hpc.bom.fabric.${a.fabric}`), nodes: a.nodes, suNodes: a.suNodes, freeSlots: a.freeSlots })
    case 'HPC_DRAGONFLY_SINGLE_GROUP':
      return t('hpc.bom.advisoryDragonflySingleGroup', { fabric: t(`hpc.bom.fabric.${a.fabric}`) })
  }
}
