/**
 * Localized message bodies for HPC violations and advisories, shared by the BOM panel and the PDF export.
 */
import type { TFunction } from 'i18next'
import type { HPCAdvisory, HPCConstraintViolation } from '@/domain/schemas/hpc-bom'

const TECH_KEYS = { infiniband: 'hpc.techInfiniband', ethernet: 'hpc.techEthernet' } as const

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
  }
}
