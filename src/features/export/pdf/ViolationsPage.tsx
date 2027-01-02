import { Page, View, Text, StyleSheet } from '@react-pdf/renderer'
import type { ConstraintViolation } from '@/domain/schemas/bom'

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 12,
    backgroundColor: '#ffffff',
    color: '#111111',
  },
  heading: {
    fontSize: 18,
    fontWeight: 600,
    marginBottom: 16,
    color: '#111111',
  },
  violationBlock: {
    padding: 12,
    marginBottom: 12,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#f59e0b',
    backgroundColor: '#fffbeb',
  },
  violationTitle: {
    fontWeight: 600,
    fontSize: 13,
    color: '#92400e',
    marginBottom: 6,
  },
  violationBody: {
    fontSize: 11,
    color: '#78350f',
    lineHeight: 1.4,
  },
})

interface ViolationsPageProps {
  violations: ConstraintViolation[]
}

function violationTitle(v: ConstraintViolation): string {
  switch (v.code) {
    case 'LEAF_PORT_SATURATION':
      return 'Leaf Port Saturation'
    case 'UPLINK_PORT_SATURATION':
      return 'Uplink Port Saturation'
    case 'OOB_PORT_SATURATION':
      return 'OOB Port Saturation'
    case 'SPINE_CAPACITY_EXCEEDED':
      return 'Spine Capacity Exceeded'
    case 'DAC_DISTANCE_ADVISORY':
      return 'DAC Distance Advisory'
    case 'AOC_DISTANCE_ADVISORY':
      return 'AOC Distance Advisory'
    case 'SERVER_SPEED_MISMATCH':
      return 'Server Speed Mismatch'
    case 'RACK_CAPACITY_EXCEEDED':
      return 'Rack Capacity Exceeded'
    default:
      return 'Constraint Violation'
  }
}

function violationBody(v: ConstraintViolation): string {
  switch (v.code) {
    case 'LEAF_PORT_SATURATION':
      return `${v.required} server-facing ports required per leaf switch but only ${v.available} downlink ports available. Use a larger leaf model or reduce servers per rack.`
    case 'UPLINK_PORT_SATURATION':
      return `${v.required} 100G ports needed (uplinks plus 2 VLT links) but only ${v.available} available. Reduce active uplinks or use a larger switch.`
    case 'OOB_PORT_SATURATION':
      return `${v.required} ports required but only ${v.available} available on one S3248T-ON. Add a second OOB switch or reduce servers per rack.`
    case 'SPINE_CAPACITY_EXCEEDED':
      return `${v.leafCount} leaf and border leaf switches exceed the ${v.maxLeafs}-port capacity of the spine tier. Scale out spine switches or segment into multiple pods.`
    case 'DAC_DISTANCE_ADVISORY':
      return `DAC Distance Advisory: computed run ${v.computedDistanceM.toFixed(1)}m exceeds ${v.dacLimitM}m limit. Consider AOC or fiber.`
    case 'AOC_DISTANCE_ADVISORY':
      return `${v.computedDistanceM}m cable exceeds the ${v.aocLimitM}m AOC reach. Use fiber for this distance.`
    case 'SERVER_SPEED_MISMATCH':
      return `${v.selectedGbE}G servers selected, but ${v.model} ports run at ${v.actualGbE}G. Quantities use the port speed. Change the switch model or the server speed.`
    case 'RACK_CAPACITY_EXCEEDED':
      return `Rack ${v.rackNumber} uses ${v.usedU}U of ${v.totalU}U capacity. Reduce servers per rack or use a taller rack.`
    default:
      return ''
  }
}

export function ViolationsPage({ violations }: ViolationsPageProps) {
  if (violations.length === 0) return null

  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.heading}>Alerts</Text>
      {violations.map((v, i) => (
        <View key={i} style={styles.violationBlock}>
          <Text style={styles.violationTitle}>{violationTitle(v)}</Text>
          <Text style={styles.violationBody}>{violationBody(v)}</Text>
        </View>
      ))}
    </Page>
  )
}
