/**
 * HPC cluster input accordion (spec 5.7). Controlled directly against hpcInputStore,
 * so there is no local form state to keep in sync. Model selects only list models of the
 * chosen fabric technology (normalizeFabric re-picks them when the technology changes).
 */
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { useHPCInputStore } from '@/store/hpcInputStore'
import { HPC_NIC_CATALOG, HPC_SWITCH_CATALOG, logicalPorts, nicModelsFor, normalizeFabric, speedsFor, switchModelsFor } from '@/domain/catalog/hpc'
import { CABLE_MEDIA, FABRIC_TECHS, PLANE_COUNTS, type FabricTech } from '@/domain/catalog/hpc-types'
import { RAIL_PRESETS, RAIL_PRESET_IDS, applyRailPreset, type RailPresetId } from '@/domain/catalog/hpc-rail-presets'
import { splitLeafPorts } from '@/domain/engine/hpc/fat-tree'
import { SPINE_POLICIES } from '@/domain/engine/hpc/phases'
import { SizingInputSchema } from '@/domain/schemas/input'
import type { FabricInput, HPCSizingInput } from '@/domain/schemas/hpc-input'
import { TECH_KEYS } from '@/features/sizing/hpc/hpcMessages'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'

const MEDIUM_KEYS = { dac: 'mediumDac', 'active-copper': 'mediumActiveCopper', aoc: 'mediumAoc', optics: 'mediumOptics' } as const
const POLICY_KEYS = { 'day-one': 'policyDayOne', 'pro-rata': 'policyProRata' } as const
const FRONTEND = SizingInputSchema.shape

interface NumFieldProps {
  id: string
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
}

/** Local text state lets the field be cleared; only finite, clamped (and integer when step is integral) values reach the store. */
function NumField({ id, label, value, onChange, min, max, step }: NumFieldProps) {
  const [text, setText] = useState<string | null>(null)
  const commit = (raw: string) => {
    setText(raw)
    const n = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(n)) return
    const whole = step === undefined || Number.isInteger(step) ? Math.round(n) : n
    onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, whole)))
  }
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-sm text-muted-foreground">{label}</Label>
      <Input
        id={id}
        type="number"
        value={text ?? String(value)}
        min={min}
        max={max}
        step={step}
        onChange={(e) => commit(e.target.value)}
        onBlur={() => setText(null)}
      />
    </div>
  )
}

interface SelField {
  id: string
  label: string
  value: string
  options: readonly { value: string; label: string }[]
  onChange: (v: string) => void
}

function SelField({ id, label, value, options, onChange }: SelField) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-sm text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

const VENDOR_LABEL = { nvidia: 'NVIDIA', broadcom: 'Broadcom' } as const

/** NICs offered for a technology, vendor-prefixed, flagged when the catalog entry is unverified. */
function nicOptions(tech: FabricTech, unverified: string) {
  return nicModelsFor(tech).map((id) => {
    const nic = HPC_NIC_CATALOG[id]
    const base = `${VENDOR_LABEL[nic.vendor]} ${id}`
    return { value: id, label: nic.verified ? base : `${base} (${unverified})` }
  })
}

const plain = (ids: readonly string[]) => ids.map((v) => ({ value: v, label: v }))

interface FabricFieldsProps {
  prefix: string
  /** Rail-optimized architecture is compute-only (ADR-0030) */
  showRail?: boolean
  /** Compute NIC fields live in the Node section, so only storage shows them here */
  showNic?: boolean
  fabric: FabricInput
  onChange: (f: FabricInput) => void
}

/** Shown only when the selected NIC has several cages */
function CabledField({ id, fabric, onChange }: { id: string; fabric: FabricInput; onChange: (n: number) => void }) {
  const { t } = useTranslation()
  const cages = HPC_NIC_CATALOG[fabric.nicModel].cages
  return cages > 1 ? (
    <NumField id={id} label={t('hpc.cabledPerNic')} value={fabric.cabledCagesPerNic ?? cages} min={1} max={cages} onChange={onChange} />
  ) : null
}

/** Preset whose fields all equal the fabric's current values, else 'custom' */
function matchingPreset(f: FabricInput): string {
  const same = (id: RailPresetId) => Object.entries(RAIL_PRESETS[id].fields)
    .every(([k, v]) => JSON.stringify(f[k as keyof FabricInput]) === JSON.stringify(v))
  return RAIL_PRESET_IDS.find(same) ?? 'custom'
}

function RailFields({ prefix, fabric, set, onChange }: { prefix: string; fabric: FabricInput; set: (p: Partial<FabricInput>) => void; onChange: (f: FabricInput) => void }) {
  const { t } = useTranslation()
  const rail = fabric.rail
  const df = fabric.dragonfly
  const setRail = (p: Partial<NonNullable<FabricInput['rail']>>) => rail && set({ rail: { ...rail, ...p } })
  const setDf = (p: Partial<NonNullable<FabricInput['dragonfly']>>) => df && set({ dragonfly: { ...df, ...p } })
  // Dragonfly+ caps (ADR-0032): a leaf needs one link per spine, and spines keep a global port
  const leaf = HPC_SWITCH_CATALOG[fabric.leafModel]
  const R = logicalPorts(HPC_SWITCH_CATALOG[fabric.spineModel], fabric.linkSpeedGbps)
  const { up } = splitLeafPorts(logicalPorts(leaf, fabric.linkSpeedGbps), fabric.blockingRatio, leaf.portsPerCage[fabric.linkSpeedGbps] ?? 1)
  const lps = Math.max(1, Math.floor(up / Math.max(1, df?.spinesPerGroup ?? up)))
  const arch = rail ? 'rail' : df ? 'dragonfly' : 'fat-tree'
  const options = [
    { value: 'fat-tree', label: t('hpc.archFatTree') },
    { value: 'rail', label: t('hpc.archRail') },
    ...(fabric.tech === 'infiniband' ? [{ value: 'dragonfly', label: t('hpc.archDragonfly') }] : []),
  ]
  return (
    <>
      <SelField id={`${prefix}-arch`} label={t('hpc.architecture')} value={arch} options={options}
        onChange={(v) => set({ rail: v === 'rail' ? { suNodes: 32 } : undefined, dragonfly: v === 'dragonfly' ? {} : undefined })} />
      {df && (
        <>
          {/* 0 = automatic */}
          <NumField id={`${prefix}-dfleafs`} label={t('hpc.leafsPerGroup')} value={df.leafsPerGroup ?? 0} min={0}
            max={Math.max(1, Math.floor((R - 1) / lps))}
            onChange={(n) => setDf({ leafsPerGroup: n || undefined })} />
          <NumField id={`${prefix}-dfspines`} label={t('hpc.spinesPerGroup')} value={df.spinesPerGroup ?? 0} min={0} max={up}
            onChange={(n) => setDf({ spinesPerGroup: n || undefined })} />
        </>
      )}
      {rail && (
        <>
          <SelField id={`${prefix}-preset`} label={t('hpc.railPreset')} value={matchingPreset(fabric)}
            options={[...RAIL_PRESET_IDS.map((id) => ({ value: id, label: RAIL_PRESETS[id].label })), { value: 'custom', label: t('hpc.railPresetCustom') }]}
            onChange={(v) => v !== 'custom' && onChange(normalizeFabric(applyRailPreset(fabric, v as RailPresetId)))} />
          <NumField id={`${prefix}-sunodes`} label={t('hpc.suNodes')} value={rail.suNodes} min={1}
            onChange={(n) => setRail({ suNodes: n })} />
          {/* 0 = no limit: the schema field is optional */}
          <NumField id={`${prefix}-susleaf`} label={t('hpc.susPerRailLeaf')} value={rail.susPerRailLeaf ?? 0} min={0}
            onChange={(n) => setRail({ susPerRailLeaf: n || undefined })} />
          {/* 0 = automatic; a pod cannot hold more leafs than half the spine radix (ADR-0031) */}
          <NumField id={`${prefix}-podleafs`} label={t('hpc.podLeafs')} value={rail.podLeafs ?? 0} min={0}
            max={Math.floor(logicalPorts(HPC_SWITCH_CATALOG[fabric.spineModel], fabric.linkSpeedGbps) / 2)}
            onChange={(n) => setRail({ podLeafs: n || undefined })} />
        </>
      )}
    </>
  )
}

function FabricFields({ prefix, showNic = false, showRail = false, fabric, onChange }: FabricFieldsProps) {
  const { t } = useTranslation()
  const set = (p: Partial<FabricInput>) => onChange(normalizeFabric({ ...fabric, ...p }))
  const models = switchModelsFor(fabric.tech).map((id) => ({
    value: id,
    label: HPC_SWITCH_CATALOG[id].verified ? id : `${id} (${t('hpc.unverified')})`,
  }))
  const media = CABLE_MEDIA.map((m) => ({ value: m, label: t(`hpc.${MEDIUM_KEYS[m]}`) }))
  return (
    <div className="space-y-4">
      <SelField id={`${prefix}-tech`} label={t('hpc.tech')} value={fabric.tech}
        options={FABRIC_TECHS.map((x) => ({ value: x, label: t(TECH_KEYS[x]) }))}
        onChange={(v) => set({ tech: v as FabricTech })} />
      {showNic && (
        <>
      <SelField id={`${prefix}-nic`} label={t('hpc.nicModel')} value={fabric.nicModel}
        options={nicOptions(fabric.tech, t('hpc.unverified'))} onChange={(v) => set({ nicModel: v as FabricInput['nicModel'] })} />
      <NumField id={`${prefix}-nics`} label={t('hpc.nicsPerNode')} value={fabric.nicsPerNode} min={1} max={16}
        onChange={(n) => set({ nicsPerNode: n })} />
      <CabledField id={`${prefix}-cabled`} fabric={fabric} onChange={(n) => set({ cabledCagesPerNic: n })} />
        </>
      )}
      <SelField id={`${prefix}-speed`} label={t('hpc.linkSpeed')} value={String(fabric.linkSpeedGbps)}
        options={speedsFor(fabric).map((v) => ({ value: String(v), label: `${v}G` }))}
        onChange={(v) => set({ linkSpeedGbps: Number(v) as FabricInput['linkSpeedGbps'] })} />
      <SelField id={`${prefix}-planes`} label={t('hpc.planes')} value={String(fabric.planes ?? 1)}
        options={PLANE_COUNTS.map((v) => ({ value: String(v), label: String(v) }))}
        onChange={(v) => set({ planes: Number(v) as FabricInput['planes'] })} />
      {showRail && <RailFields prefix={prefix} fabric={fabric} set={set} onChange={onChange} />}
      <SelField id={`${prefix}-leaf`} label={t('hpc.leafModel')} value={fabric.leafModel} options={models}
        onChange={(v) => set({ leafModel: v as FabricInput['leafModel'] })} />
      <SelField id={`${prefix}-spine`} label={t('hpc.spineModel')} value={fabric.spineModel} options={models}
        onChange={(v) => set({ spineModel: v as FabricInput['spineModel'] })} />
      <NumField id={`${prefix}-blocking`} label={t('hpc.blockingRatio')} value={fabric.blockingRatio} min={1} max={4} step={0.5}
        onChange={(n) => set({ blockingRatio: n })} />
      <SelField id={`${prefix}-nodemedium`} label={t('hpc.nodeLeafMedium')} value={fabric.nodeLeafMedium} options={media}
        onChange={(v) => set({ nodeLeafMedium: v as FabricInput['nodeLeafMedium'] })} />
      <SelField id={`${prefix}-switchmedium`} label={t('hpc.switchMedium')} value={fabric.switchMedium} options={media}
        onChange={(v) => set({ switchMedium: v as FabricInput['switchMedium'] })} />
      <div className="flex items-center gap-2">
        <input id={`${prefix}-ufm`} type="checkbox" checked={fabric.forceUfm}
          onChange={(e) => set({ forceUfm: e.target.checked })} />
        <Label htmlFor={`${prefix}-ufm`} className="text-sm">{t('hpc.forceUfm')}</Label>
      </div>
    </div>
  )
}

export function HPCInputAccordion() {
  const { t } = useTranslation()
  const { input, setInput } = useHPCInputStore(useShallow((s) => ({ input: s.input, setInput: s.setInput })))
  const setFrontend = (p: Partial<HPCSizingInput['frontend']>) => setInput({ frontend: { ...input.frontend, ...p } })
  const section = (value: string, titleKey: string, body: React.ReactNode) => (
    <AccordionItem value={value}>
      <AccordionTrigger className="text-base font-semibold px-6 py-4">{t(titleKey)}</AccordionTrigger>
      <AccordionContent className="px-6 pb-6"><div className="space-y-4">{body}</div></AccordionContent>
    </AccordionItem>
  )

  return (
    <Accordion type="multiple" defaultValue={['size', 'node', 'compute', 'storage']} className="w-full">
      {section('size', 'hpc.sizePhases', <>
        <NumField id="hpc-target" label={t('hpc.targetNodes')} value={input.targetNodes} min={1} max={100000}
          onChange={(n) => setInput({ targetNodes: n })} />
        <NumField id="hpc-quote" label={t('hpc.quoteNodes')} value={input.quoteNodes} min={0}
          onChange={(n) => setInput({ quoteNodes: n })} />
        <NumField id="hpc-deployed" label={t('hpc.deployedNodes')} value={input.deployedNodes} min={0}
          onChange={(n) => setInput({ deployedNodes: n })} />
        <SelField id="hpc-policy" label={t('hpc.spinePolicy')} value={input.spinePolicy}
          options={SPINE_POLICIES.map((p) => ({ value: p, label: t(`hpc.${POLICY_KEYS[p]}`) }))}
          onChange={(v) => setInput({ spinePolicy: v as HPCSizingInput['spinePolicy'] })} />
      </>)}
      {section('node', 'hpc.node', <>
        <SelField id="hpc-node-nic" label={t('hpc.nicModel')} value={input.compute.nicModel}
          options={nicOptions(input.compute.tech, t('hpc.unverified'))}
          onChange={(v) => setInput({ compute: normalizeFabric({ ...input.compute, nicModel: v as FabricInput['nicModel'] }) })} />
        <NumField id="hpc-node-nics" label={t('hpc.nicsPerNode')} value={input.compute.nicsPerNode} min={1} max={16}
          onChange={(n) => setInput({ compute: { ...input.compute, nicsPerNode: n } })} />
        <CabledField id="hpc-node-cabled" fabric={input.compute}
          onChange={(n) => setInput({ compute: normalizeFabric({ ...input.compute, cabledCagesPerNic: n }) })} />
      </>)}
      {section('compute', 'hpc.computeFabric',
        <FabricFields prefix="hpc-c" showRail fabric={input.compute} onChange={(compute) => setInput({ compute })} />)}
      {section('storage', 'hpc.storageFabric', <>
        <div className="flex items-center gap-2">
          <input id="hpc-storage-on" type="checkbox" checked={input.storage !== null}
            onChange={(e) => setInput({ storage: e.target.checked ? { ...input.compute } : null })} />
          <Label htmlFor="hpc-storage-on" className="text-sm">{t('hpc.storageEnable')}</Label>
        </div>
        {input.storage && (
          <FabricFields prefix="hpc-s" showNic fabric={input.storage} onChange={(storage) => setInput({ storage })} />
        )}
      </>)}
      {section('frontend', 'hpc.frontend', <>
        <NumField id="hpc-fe-ports" label={t('hpc.portsPerNode')} value={input.frontend.portsPerNode} min={0}
          onChange={(n) => setFrontend({ portsPerNode: n })} />
        <NumField id="hpc-fe-oob" label={t('hpc.oobPortsPerNode')} value={input.frontend.oobPortsPerNode} min={0}
          onChange={(n) => setFrontend({ oobPortsPerNode: n })} />
        <SelField id="hpc-fe-conn" label={t('hpc.connectivity')} value={input.frontend.connectivityType}
          options={plain(FRONTEND.connectivityType.options)}
          onChange={(v) => setFrontend({ connectivityType: v as HPCSizingInput['frontend']['connectivityType'] })} />
        <SelField id="hpc-fe-cable" label={t('hpc.cableType')} value={input.frontend.cableType}
          options={plain(FRONTEND.cableType.options)}
          onChange={(v) => setFrontend({ cableType: v as HPCSizingInput['frontend']['cableType'] })} />
        <SelField id="hpc-fe-leaf" label={t('hpc.frontendLeaf')} value={input.frontend.leafModel}
          options={plain(FRONTEND.leafModel.options)}
          onChange={(v) => setFrontend({ leafModel: v as HPCSizingInput['frontend']['leafModel'] })} />
      </>)}
      {section('racks', 'hpc.racks', <>
        <NumField id="hpc-npr" label={t('hpc.nodesPerRack')} value={input.nodesPerRack} min={1} max={500}
          onChange={(n) => setInput({ nodesPerRack: n })} />
        <SelField id="hpc-rack-size" label={t('hpc.rackSize')} value={input.rackSize}
          options={plain(FRONTEND.rackSize.options)}
          onChange={(v) => setInput({ rackSize: v as HPCSizingInput['rackSize'] })} />
        <SelField id="hpc-node-u" label={t('hpc.nodeUHeight')} value={input.nodeUHeight}
          options={plain(FRONTEND.serverUHeight.unwrap().options)}
          onChange={(v) => setInput({ nodeUHeight: v as HPCSizingInput['nodeUHeight'] })} />
        <NumField id="hpc-d-node" label={t('hpc.nodeLeafDistanceM')} value={input.nodeLeafDistanceM} min={0} step={0.5}
          onChange={(n) => setInput({ nodeLeafDistanceM: n })} />
        <NumField id="hpc-d-switch" label={t('hpc.switchDistanceM')} value={input.switchDistanceM} min={0} step={0.5}
          onChange={(n) => setInput({ switchDistanceM: n })} />
      </>)}
    </Accordion>
  )
}
