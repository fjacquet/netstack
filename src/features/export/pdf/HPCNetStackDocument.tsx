import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer'
import i18n from 'i18next'
import type { HPCBOM } from '@/domain/schemas/hpc-bom'
import type { ConstraintViolation } from '@/domain/schemas/bom'
import { advisoryBody, isHPCAdvisory, isHPCViolation, violationBody } from '@/features/sizing/hpc/hpcMessages'
import { CoverPage } from './CoverPage'
import { BOMPage } from './BOMPage'
import { HPCFabricPage } from './HPCFabricPage'
import { ViolationsPage } from './ViolationsPage'
import { SourcesPage } from './SourcesPage'
import { hpcSourceRows } from '../sources'
import { hpcConnectivityRows } from '../connectivity'

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 11, backgroundColor: '#ffffff', color: '#111111' },
  heading: { fontSize: 18, fontWeight: 600, marginBottom: 16 },
  block: { padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#f59e0b', backgroundColor: '#fffbeb' },
  title: { fontWeight: 600, marginBottom: 4 },
})

interface HPCNetStackDocumentProps {
  bom: HPCBOM
}

export function HPCNetStackDocument({ bom }: HPCNetStackDocumentProps) {
  const t = i18n.t.bind(i18n)
  const generatedDate = new Date().toLocaleString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  })
  const violations = bom.violations.filter(isHPCViolation)
  const advisories = bom.advisories.filter(isHPCAdvisory)
  const ethViolations = bom.violations.filter((v): v is ConstraintViolation => !isHPCViolation(v))
  const messages = [
    ...violations.map((v) => ({ title: t(`hpc.bom.violationTitle.${v.code}`), body: violationBody(t, v) })),
    ...advisories.map((a) => ({ title: t(`hpc.bom.advisoryTitle.${a.code}`), body: advisoryBody(t, a) })),
  ]

  return (
    <Document title="NetStack -- HPC Cluster Sizing Report" author="NetStack" subject="HPC cluster fabric BOM Report">
      <CoverPage generatedDate={generatedDate} />
      {bom.compute && <HPCFabricPage fabric={bom.compute} />}
      {bom.storage && <HPCFabricPage fabric={bom.storage} />}
      {bom.frontendBom && <BOMPage bom={bom.frontendBom} />}
      {ethViolations.length > 0 && <ViolationsPage violations={ethViolations} />}
      {messages.length > 0 && (
        <Page size="A4" style={styles.page}>
          <Text style={styles.heading}>Alerts</Text>
          {messages.map((m, i) => (
            <View key={i} style={styles.block}>
              <Text style={styles.title}>{m.title}</Text>
              <Text>{m.body}</Text>
            </View>
          ))}
        </Page>
      )}
      <SourcesPage rows={hpcSourceRows(bom)} connectivity={hpcConnectivityRows(bom)} />
    </Document>
  )
}
