import { Page, View, Text, StyleSheet } from '@react-pdf/renderer'
import type { FabricBOM } from '@/domain/schemas/hpc-bom'
import { railCore } from '@/domain/engine/hpc/rail-groups'
import { buildFabricCsvRows } from '../exportHPCCsv'

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 10, backgroundColor: '#ffffff', color: '#111111' },
  heading: { fontSize: 18, fontWeight: 600, marginBottom: 6 },
  meta: { fontSize: 11, color: '#555555', marginBottom: 14 },
  headerRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: '#dddddd', backgroundColor: '#f5f5f5' },
  row: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#eeeeee' },
  colType: { width: '16%', paddingRight: 6 },
  colModel: { width: '32%', paddingRight: 6 },
  colRole: { width: '18%', paddingRight: 6 },
  colQty: { width: '10%', paddingRight: 6, textAlign: 'right' },
  colNotes: { width: '24%' },
  headerText: { fontWeight: 600, color: '#444444' },
})

interface HPCFabricPageProps {
  fabric: FabricBOM
}

/** One page per fabric: the to-order lines (same rows as the CSV export). */
export function HPCFabricPage({ fabric }: HPCFabricPageProps) {
  const rows = buildFabricCsvRows(fabric)
  const title = fabric.fabric === 'compute' ? 'Compute fabric' : 'Storage fabric'
  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.meta}>
        {fabric.tech} {fabric.speedGbps}G, {fabric.levels} levels, oversubscription {fabric.oversubscriptionRatio.toFixed(1)}:1{fabric.planes > 1 ? `, ${fabric.planes} planes` : ''}{fabric.rail ? `, rail-optimized, ${fabric.rail.targetSUs} SU${railCore(fabric) ? `, ${fabric.rail.pods} pods` : ''}` : ''}{fabric.dragonfly ? `, Dragonfly+ · ${fabric.dragonfly.groups} groups` : ''}
      </Text>
      <View style={styles.headerRow}>
        <Text style={[styles.colType, styles.headerText]}>Category</Text>
        <Text style={[styles.colModel, styles.headerText]}>Model / Type</Text>
        <Text style={[styles.colRole, styles.headerText]}>Role</Text>
        <Text style={[styles.colQty, styles.headerText]}>Qty</Text>
        <Text style={[styles.colNotes, styles.headerText]}>Notes</Text>
      </View>
      {rows.map((r, i) => (
        <View key={i} style={styles.row}>
          <Text style={styles.colType}>{r.category}</Text>
          <Text style={styles.colModel}>{r.modelOrType}</Text>
          <Text style={styles.colRole}>{r.role}</Text>
          <Text style={styles.colQty}>{r.quantity}</Text>
          <Text style={styles.colNotes}>{r.notes}</Text>
        </View>
      ))}
    </Page>
  )
}
