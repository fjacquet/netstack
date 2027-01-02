import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/shallow'
import { FileSpreadsheet, FileText, Printer, Loader2, FolderOpen } from 'lucide-react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { ModeSelector } from '@/components/ModeSelector'
import type { AppMode } from '@/domain/schemas/mode'
import { ProfileManager } from '@/components/ProfileManager'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useResultStore } from '@/store/resultStore'
import { useInputStore } from '@/store/inputStore'
import { useFCResultStore } from '@/store/fcResultStore'
import { useConvergedResultStore } from '@/store/convergedResultStore'
import { useHPCResultStore } from '@/store/hpcResultStore'
import { downloadBomCsv } from '@/features/export/exportCsv'
import { downloadFCBomCsv } from '@/features/export/exportFCCsv'
import { downloadConvergedBomCsv } from '@/features/export/exportConvergedCsv'
import { downloadHPCBomCsv, hasHPCExportContent } from '@/features/export/exportHPCCsv'
import { downloadThreeTierBomCsv } from '@/features/export/exportThreeTierCsv'
import { generatePdfBlob } from '@/features/export/exportPdf'
import { generateFCPdfBlob } from '@/features/export/exportFCPdf'
import { generateConvergedPdfBlob } from '@/features/export/exportConvergedPdf'
import { generateHPCPdfBlob } from '@/features/export/exportHPCPdf'
import { generateThreeTierPdfBlob } from '@/features/export/exportThreeTierPdf'
import { downloadBlob } from '@/lib/downloadBlob'
import { getTopologyPng } from '@/features/topology'

interface TopBarProps {
  mode: AppMode
  onModeChange: (m: AppMode) => void
  profilesOpen: boolean
  onToggleProfiles: () => void
  onProfileLoaded: () => void
}

export function TopBar({ mode, onModeChange, profilesOpen, onToggleProfiles, onProfileLoaded }: TopBarProps) {
  const { t } = useTranslation()
  const { bom, threeTierBom } = useResultStore(
    useShallow((s) => ({ bom: s.bom, threeTierBom: s.threeTierBom }))
  )
  const topology = useInputStore(useShallow((s) => s.input.topology))
  const fcBom = useFCResultStore(useShallow((s) => s.bom))
  const convergedBom = useConvergedResultStore(useShallow((s) => s.bom))
  const hpcBom = useHPCResultStore(useShallow((s) => s.bom))

  const activeBom = mode === 'fc'
    ? fcBom
    : mode === 'hpc'
      ? (hpcBom && hasHPCExportContent(hpcBom) ? hpcBom : null)
      : mode === 'converged'
      ? convergedBom
      : topology === 'three-tier'
        ? threeTierBom
        : bom

  const [pdfGenerating, setPdfGenerating] = useState(false)

  const handleCsv = () => {
    if (mode === 'hpc') {
      if (hpcBom) downloadHPCBomCsv(hpcBom)
      return
    }
    if (mode === 'ethernet' && topology === 'three-tier' && threeTierBom) {
      downloadThreeTierBomCsv(threeTierBom)
    } else if (mode === 'converged' && convergedBom) {
      downloadConvergedBomCsv(convergedBom)
    } else if (mode === 'fc' && fcBom) {
      downloadFCBomCsv(fcBom)
    } else if (bom) {
      downloadBomCsv(bom)
    }
  }

  /** The PDF of the current design and its file name, or null without a design. */
  const buildPdf = (): [Promise<Blob>, string] | null => {
    if (mode === 'hpc') return hpcBom && [generateHPCPdfBlob(hpcBom), 'netstack-hpc-report.pdf']
    if (mode === 'fc') {
      return fcBom && [generateFCPdfBlob(fcBom, getTopologyPng(fcBom, 'A'), getTopologyPng(fcBom, 'B')), 'netstack-fc-report.pdf']
    }
    if (mode === 'converged') {
      return convergedBom && [
        generateConvergedPdfBlob(
          convergedBom,
          getTopologyPng(convergedBom.ethernetBom ?? convergedBom.threeTierBom),
          getTopologyPng(convergedBom.fcBom, 'A'),
          getTopologyPng(convergedBom.fcBom, 'B'),
        ),
        'netstack-converged-report.pdf',
      ]
    }
    if (topology === 'three-tier') {
      return threeTierBom && [generateThreeTierPdfBlob(threeTierBom, getTopologyPng(threeTierBom)), 'netstack-three-tier-report.pdf']
    }
    return bom && [generatePdfBlob(bom, getTopologyPng(bom)), 'netstack-report.pdf']
  }

  const handlePdf = async () => {
    const pdf = buildPdf()
    if (!pdf) return
    setPdfGenerating(true)
    try {
      downloadBlob(await pdf[0], pdf[1])
    } catch {
      window.alert(t('export.pdfFailed'))
    } finally {
      setPdfGenerating(false)
    }
  }

  const handlePrint = () => window.print()

  return (
    <>
    <header className="flex h-11 items-center border-b bg-secondary/50 px-4">
      <img src={`${import.meta.env.BASE_URL}favicon-32x32.png`} alt="NetStack" className="mr-2 h-7 w-7" />
      <span className="text-[28px] font-semibold leading-none tracking-tight brand-text">
        {t('app.title')}
      </span>

      <ModeSelector mode={mode} onModeChange={onModeChange} />

      <div className="ml-auto flex items-center gap-1">
        {/* Profile manager toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={profilesOpen ? 'secondary' : 'ghost'}
              size="icon"
              className="h-9 w-9"
              onClick={onToggleProfiles}
            >
              <FolderOpen className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('profiles.heading')}</TooltipContent>
        </Tooltip>

        <div className="mx-1 h-5 w-px bg-border" />

        {/* Export buttons */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={handleCsv}
              disabled={!activeBom}
            >
              <FileSpreadsheet className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('export.csvButton')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={handlePdf}
              disabled={!activeBom || pdfGenerating}
            >
              {pdfGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('export.pdfButton')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={handlePrint}
            >
              <Printer className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t('export.printButton')}</TooltipContent>
        </Tooltip>

        <div className="mx-1 h-5 w-px bg-border" />

        <ThemeToggle />
        <LanguageSwitcher />
      </div>
    </header>
    <ProfileManager
      mode={mode}
      open={profilesOpen}
      onClose={onToggleProfiles}
      onModeChange={onModeChange}
      onLoaded={onProfileLoaded}
    />
    </>
  )
}
