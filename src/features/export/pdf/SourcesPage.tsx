import { Page, View, Text, StyleSheet } from '@react-pdf/renderer'
import i18n from 'i18next'
import type { SourceRow } from '../sources'
import type { ConnectivityRow } from '../connectivity'

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 9, backgroundColor: '#ffffff', color: '#111111' },
  heading: { fontSize: 18, fontWeight: 600, marginBottom: 12 },
  headerRow: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 2, borderBottomColor: '#dddddd', backgroundColor: '#f5f5f5' },
  row: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#eeeeee' },
  sub: { fontSize: 12, fontWeight: 600, marginTop: 14, marginBottom: 6 },
  cLink: { width: '14%', paddingRight: 4 },
  cCount: { width: '7%', paddingRight: 4 },
  cPorts: { width: '13%', paddingRight: 4 },
  cSpeed: { width: '7%', paddingRight: 4 },
  cMedium: { width: '19%', paddingRight: 4 },
  cDist: { width: '12%', paddingRight: 4 },
  cWhy: { width: '28%' },
  colModel: { width: '20%', paddingRight: 6 },
  colVendor: { width: '20%', paddingRight: 6 },
  colRole: { width: '20%', paddingRight: 6 },
  colSource: { width: '40%' },
  headerText: { fontWeight: 600, color: '#444444' },
  footer: { marginTop: 14, fontSize: 8, color: '#555555' },
})

interface SourcesPageProps {
  rows: SourceRow[]
  connectivity: ConnectivityRow[]
}

const metres = (m: number) => (m >= 1000 ? `${m / 1000} km` : `${m} m`)

/** Last page of every PDF: which port, optic and fiber each link uses and why, then where each model's figures come from. */
export function SourcesPage({ rows, connectivity }: SourcesPageProps) {
  const t = i18n.t.bind(i18n)
  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.heading}>{t('sources.title')}</Text>
      <View style={styles.headerRow}>
        <Text style={[styles.cLink, styles.headerText]}>{t('connectivity.link')}</Text>
        <Text style={[styles.cCount, styles.headerText]}>{t('connectivity.count')}</Text>
        <Text style={[styles.cPorts, styles.headerText]}>{t('connectivity.ports')}</Text>
        <Text style={[styles.cSpeed, styles.headerText]}>{t('connectivity.speed')}</Text>
        <Text style={[styles.cMedium, styles.headerText]}>{t('connectivity.medium')}</Text>
        <Text style={[styles.cDist, styles.headerText]}>{t('connectivity.distance')}</Text>
        <Text style={[styles.cWhy, styles.headerText]}>{t('connectivity.why')}</Text>
      </View>
      {connectivity.map((r) => (
        <View key={`${r.fabric ?? ''}-${r.link}`} style={styles.row} wrap={false}>
          <Text style={styles.cLink}>
            {r.fabric ? `${t(`connectivity.fabric.${r.fabric}`)}: ` : ''}{t(`connectivity.links.${r.link}`)}
          </Text>
          <Text style={styles.cCount}>{r.count}</Text>
          <Text style={styles.cPorts}>{r.ports}</Text>
          <Text style={styles.cSpeed}>{r.speedGbps}G</Text>
          <Text style={styles.cMedium}>{r.medium}</Text>
          <Text style={styles.cDist}>{r.distanceM === null ? '—' : metres(r.distanceM)} / {metres(r.reachM)}</Text>
          <Text style={styles.cWhy}>{t(`connectivity.reason.${r.reason.key}`, r.reason.values)}</Text>
        </View>
      ))}
      <Text style={styles.sub}>{t('connectivity.hardware')}</Text>
      <View style={styles.headerRow}>
        <Text style={[styles.colModel, styles.headerText]}>{t('sources.model')}</Text>
        <Text style={[styles.colVendor, styles.headerText]}>{t('sources.vendor')}</Text>
        <Text style={[styles.colRole, styles.headerText]}>{t('sources.role')}</Text>
        <Text style={[styles.colSource, styles.headerText]}>{t('sources.source')}</Text>
      </View>
      {rows.map((r) => (
        <View key={`${r.model}-${r.role}`} style={styles.row} wrap={false}>
          <Text style={styles.colModel}>{r.model}</Text>
          <Text style={styles.colVendor}>{r.vendor}</Text>
          <Text style={styles.colRole}>{r.role}</Text>
          <Text style={styles.colSource}>{r.sourceUrl ?? '—'}</Text>
        </View>
      ))}
      <Text style={styles.footer}>{t('sources.footer')}</Text>
    </Page>
  )
}
