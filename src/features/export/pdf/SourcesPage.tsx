import { Page, View, Text, StyleSheet } from '@react-pdf/renderer'
import i18n from 'i18next'
import type { SourceRow } from '../sources'

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 9, backgroundColor: '#ffffff', color: '#111111' },
  heading: { fontSize: 18, fontWeight: 600, marginBottom: 12 },
  headerRow: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 2, borderBottomColor: '#dddddd', backgroundColor: '#f5f5f5' },
  row: { flexDirection: 'row', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: '#eeeeee' },
  colModel: { width: '17%', paddingRight: 6 },
  colVendor: { width: '15%', paddingRight: 6 },
  colRole: { width: '18%', paddingRight: 6 },
  colMark: { width: '10%', paddingRight: 6 },
  colSource: { width: '40%' },
  headerText: { fontWeight: 600, color: '#444444' },
  footer: { marginTop: 14, fontSize: 8, color: '#555555' },
})

interface SourcesPageProps {
  rows: SourceRow[]
  date: string
}

/** Last page of every PDF: where each quoted model's figures come from. */
export function SourcesPage({ rows, date }: SourcesPageProps) {
  const t = i18n.t.bind(i18n)
  return (
    <Page size="A4" style={styles.page}>
      <Text style={styles.heading}>{t('sources.title')}</Text>
      <View style={styles.headerRow}>
        <Text style={[styles.colModel, styles.headerText]}>{t('sources.model')}</Text>
        <Text style={[styles.colVendor, styles.headerText]}>{t('sources.vendor')}</Text>
        <Text style={[styles.colRole, styles.headerText]}>{t('sources.role')}</Text>
        <Text style={[styles.colMark, styles.headerText]}>{t('sources.mark')}</Text>
        <Text style={[styles.colSource, styles.headerText]}>{t('sources.source')}</Text>
      </View>
      {rows.map((r) => (
        <View key={`${r.model}-${r.role}`} style={styles.row} wrap={false}>
          <Text style={styles.colModel}>{r.model}</Text>
          <Text style={styles.colVendor}>{r.vendor}</Text>
          <Text style={styles.colRole}>{r.role}</Text>
          <Text style={styles.colMark}>{r.verified ? t('sources.verified') : t('sources.check')}</Text>
          <Text style={styles.colSource}>{r.sourceUrl ?? '—'}</Text>
        </View>
      ))}
      <Text style={styles.footer}>{t('sources.footer', { date })}</Text>
      <Text style={styles.footer}>{t('sources.legend')}</Text>
    </Page>
  )
}
