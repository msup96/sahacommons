import { Block, CycleEpisode, Entry, Remedy, Store } from '../components/saha-store'

export type ExportRange = 'last-cycle' | '90-days' | 'all-records'
export type CsvTable = 'check-ins' | 'cycles' | 'relief'

export type ExportDataset = {
  range: ExportRange
  generatedAt: string
  cycles: CycleEpisode[]
  entries: Entry[]
  remedies: Remedy[]
}

export type ApprovedCareCue = { blockName: string; cue: string; action: string }

const rangeLabels: Record<ExportRange, string> = {
  'last-cycle': 'Most recently logged cycle',
  '90-days': 'Rolling 90 days',
  'all-records': 'All records',
}

function dateValue(value: string) {
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : 0
}

function episodeStart(cycle: CycleEpisode) {
  return cycle.startDate || cycle.firstObservedAt
}

function episodeEnd(cycle: CycleEpisode, now: Date) {
  return cycle.endDate || (cycle.activeBleed ? now.toISOString() : cycle.lastObservedAt || now.toISOString())
}

export function mostRecentCycle(cycles: CycleEpisode[]): CycleEpisode | null {
  return [...cycles].sort((a, b) =>
    dateValue(episodeStart(b)) - dateValue(episodeStart(a))
    || dateValue(b.lastObservedAt) - dateValue(a.lastObservedAt),
  )[0] ?? null
}

export function buildExportDataset(store: Store, range: ExportRange, now = new Date()): ExportDataset {
  const nowValue = now.getTime()
  const cutoff = nowValue - 90 * 24 * 60 * 60 * 1000
  const lastCycle = range === 'last-cycle' ? mostRecentCycle(store.cycles) : null
  const inWindow = (date: string) => {
    const timestamp = dateValue(date)
    if (range === 'all-records') return true
    if (range === '90-days') return timestamp >= cutoff && timestamp <= nowValue
    if (!lastCycle) return false
    return timestamp >= dateValue(episodeStart(lastCycle)) && timestamp <= dateValue(episodeEnd(lastCycle, now))
  }
  const cycles = range === 'last-cycle'
    ? lastCycle ? [lastCycle] : []
    : range === 'all-records'
      ? [...store.cycles]
      : store.cycles.filter((cycle) =>
        dateValue(episodeEnd(cycle, now)) >= cutoff && dateValue(episodeStart(cycle)) <= nowValue,
      )
  const cycleIds = new Set(cycles.map((cycle) => cycle.id))
  const entries = store.entries.filter((entry) => range === 'all-records'
    || (range === 'last-cycle' && lastCycle && entry.cycleId === lastCycle.id)
    || inWindow(entry.date))
  const remedies = store.remedies.filter((remedy) => inWindow(remedy.date))
  return { range, generatedAt: now.toISOString(), cycles, entries, remedies }
}

export function getApprovedCareCues(store: Store): ApprovedCareCue[] {
  return store.blocks
    .filter((block) => block.visibility === 'care-cue' || block.visibility === 'shared')
    .map((block) => ({
      blockName: block.name,
      cue: block.translatedCue.trim(),
      action: block.translationRule?.actionPrompt.trim() ?? '',
    }))
    .filter((cue) => cue.cue || cue.action)
}

function csvCell(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '')
  return `"${text.replace(/"/g, '""')}"`
}

export function buildCsv(table: CsvTable, dataset: ExportDataset): string {
  const rows: unknown[][] = []
  if (table === 'check-ins') {
    rows.push(['id', 'recorded_at', 'kind', 'cycle_id', 'block_values_json', 'cycle_observations_json', 'note'])
    for (const entry of dataset.entries) {
      rows.push([entry.id, entry.date, entry.kind, entry.cycleId ?? '', entry.values, entry.cycle ?? '', entry.note])
    }
  } else if (table === 'cycles') {
    rows.push(['id', 'start_date', 'end_date', 'active_bleed', 'first_observed_at', 'last_observed_at', 'entry_ids_json'])
    for (const cycle of dataset.cycles) {
      rows.push([cycle.id, cycle.startDate, cycle.endDate, cycle.activeBleed, cycle.firstObservedAt, cycle.lastObservedAt, cycle.entryIds])
    }
  } else {
    rows.push(['id', 'recorded_at', 'name', 'form', 'cadence', 'times_per_day', 'stock_json', 'note'])
    for (const remedy of dataset.remedies) {
      rows.push([remedy.id, remedy.date, remedy.name, remedy.form ?? '', remedy.cadence, remedy.timesPerDay ?? '', remedy.stock, remedy.note])
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

export function buildJsonExport(store: Store, dataset: ExportDataset): string {
  return JSON.stringify({
    formatVersion: 1,
    generatedAt: dataset.generatedAt,
    selectedRange: rangeLabels[dataset.range],
    profile: store.demoProfile,
    context: {
      complaints: store.complaints,
      lifecycle: store.lifecycle,
      preferences: store.contextProfile,
      emergencyPhone: store.emergencyPhone,
      cycleTrackingEnabled: store.cycleTrackingEnabled,
      dyslexia: store.dyslexia,
      caregiverView: store.caregiverView,
      sharingPaused: store.sharingPaused,
    },
    blocks: store.blocks,
    archivedBlocks: store.archivedBlocks,
    communityIdeas: store.commonsIdeas,
    cycles: dataset.cycles,
    checkIns: dataset.entries,
    reliefEntries: dataset.remedies,
    excluded: ['Lab feedback (stored separately and not included in health exports)'],
  }, null, 2)
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function safePdfText(value: unknown): string {
  return String(value ?? '')
    .replace(/[–—−]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[·•]/g, '|')
    .replace(/→/g, '->')
    .replace(/≥/g, '>=')
    .replace(/\s+/g, ' ')
}

type PdfDocument = import('jspdf').jsPDF

function makeReportDocument(doc: PdfDocument, title: string, subtitle: string) {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const margin = 17
  let y = 29

  const chrome = () => {
    doc.setFillColor(251, 248, 241)
    doc.rect(0, 0, width, height, 'F')
    doc.setFillColor(112, 132, 119)
    doc.rect(0, 0, width, 7, 'F')
    doc.setTextColor(86, 57, 77)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.text('SAHA COMMONS LAB  /  LOCAL BROWSER EXPORT', margin, 15)
    doc.setDrawColor(220, 216, 206)
    doc.line(margin, height - 15, width - margin, height - 15)
  }

  const nextPage = () => {
    doc.addPage()
    chrome()
    y = 25
  }

  const ensure = (heightNeeded: number) => {
    if (y + heightNeeded > height - 21) nextPage()
  }

  const writeParagraph = (value: unknown, size = 8.5, bold = false, color: [number, number, number] = [51, 45, 53]) => {
    const text = safePdfText(value)
    if (!text) return
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
    doc.setTextColor(...color)
    const lines = doc.splitTextToSize(text, width - margin * 2)
    const lineHeight = size * 0.43
    for (const line of lines) {
      ensure(lineHeight + 1)
      doc.text(line, margin, y)
      y += lineHeight
    }
    y += 1.5
  }

  const heading = (value: string) => {
    ensure(10)
    y += 2
    doc.setFillColor(112, 132, 119)
    doc.rect(margin, y - 4.5, 1.3, 6, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(86, 57, 77)
    doc.text(safePdfText(value), margin + 4, y)
    y += 6
  }

  const titleBlock = () => {
    chrome()
    writeParagraph(title.toUpperCase(), 7, true, [112, 132, 119])
    writeParagraph(subtitle, 19, true, [86, 57, 77])
  }

  titleBlock()
  return {
    doc,
    heading,
    writeParagraph,
    finish(filename: string) {
      const pages = doc.getNumberOfPages()
      for (let page = 1; page <= pages; page += 1) {
        doc.setPage(page)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(6.5)
        doc.setTextColor(115, 118, 111)
        doc.text('USER-REVIEWED LOCAL EXPORT | NOT A DIAGNOSIS', margin, height - 9)
        doc.text(`${page} / ${pages}`, width - margin, height - 9, { align: 'right' })
      }
      doc.save(filename)
    },
  }
}

function cycleFields(entry: Entry): string[] {
  if (!entry.cycle) return []
  const cycle = entry.cycle
  return [
    cycle.startDate && `Start date: ${cycle.startDate}`,
    cycle.endDate && `End date: ${cycle.endDate}`,
    cycle.activeBleed !== null && `Bleeding active: ${cycle.activeBleed ? 'yes' : 'no'}`,
    cycle.phase && `Cycle phase: ${cycle.phase}`,
    cycle.productType && `Product: ${cycle.productType}`,
    cycle.productCount !== null && `Product changes: ${cycle.productCount}`,
    cycle.clotSize && `Clot size: ${cycle.clotSize}`,
    cycle.saturation && `Saturation: ${cycle.saturation}`,
    cycle.fatigueDizziness && `Fatigue/dizziness: ${cycle.fatigueDizziness}`,
    cycle.bloodColour && `Blood colour: ${cycle.bloodColour}`,
    cycle.urineColour && `Urine colour: ${cycle.urineColour}`,
    cycle.dischargeColour && `Discharge colour: ${cycle.dischargeColour}`,
    cycle.dischargeConsistency && `Discharge consistency: ${cycle.dischargeConsistency}`,
    cycle.dischargeSmell && `Smell: ${cycle.dischargeSmell}`,
    cycle.painLevel !== null && `Pain: ${cycle.painLevel}/5`,
  ].filter((field): field is string => Boolean(field))
}

function blockName(store: Store, id: string): string {
  return store.blocks.find((block) => block.id === id)?.name
    ?? store.archivedBlocks.find((block) => block.id === id)?.name
    ?? 'Earlier block'
}

export async function downloadClinicianPdf(store: Store, dataset: ExportDataset, filename: string) {
  const { jsPDF } = await import('jspdf')
  const report = makeReportDocument(new jsPDF({ unit: 'mm', format: 'a4' }), 'Clinician report', `Selected period: ${rangeLabels[dataset.range]}`)
  const { doc } = report
  report.writeParagraph('Private, user-requested export of user-authored observations. This is not a diagnosis or clinical interpretation.', 8.5, false, [51, 45, 53])
  report.writeParagraph(`Pseudonym: ${store.demoProfile?.pseudonym || 'Not set'} | Generated: ${dataset.generatedAt}`, 8)

  const bleedEntries = dataset.entries.filter((entry) => entry.cycle?.activeBleed === true
    || entry.cycle?.saturation === 'Heavy'
    || entry.cycle?.saturation === 'Very heavy'
    || entry.cycle?.clotSize === 'Large')
  const painEntries = dataset.entries.filter((entry) => entry.cycle?.painLevel !== null && entry.cycle?.painLevel !== undefined)
  const painAgainstBleed = painEntries.filter((entry) => bleedEntries.some((bleed) => bleed.id === entry.id)).length
  const medicationEntries = dataset.remedies.filter((remedy) => remedy.name.trim())

  report.heading('One-page summary')
  report.writeParagraph(`Heavy-bleed observations: ${bleedEntries.length} check-in${bleedEntries.length === 1 ? '' : 's'}`, 9, true)
  report.writeParagraph(`Pain recorded: ${painEntries.length} check-in${painEntries.length === 1 ? '' : 's'}; ${painAgainstBleed} on a heavy-bleed observation`, 9)
  report.writeParagraph(`Medication or relief use recorded: ${medicationEntries.length} entry${medicationEntries.length === 1 ? '' : 'ies'}`.replace('entryies', 'entries'), 9)
  report.writeParagraph(`Cycle episodes: ${dataset.cycles.length} | Check-ins: ${dataset.entries.length} | Relief entries: ${dataset.remedies.length}`, 8.5)

  report.heading('Simple timeline')
  const timeline = [
    ...dataset.entries.map((entry) => ({ date: entry.date, label: `Check-in | ${entry.cycle?.phase ? `Phase: ${entry.cycle.phase} | ` : ''}${entry.cycle?.painLevel !== null && entry.cycle?.painLevel !== undefined ? `Pain ${entry.cycle.painLevel}/5` : 'No cycle pain recorded'}` })),
    ...dataset.remedies.map((remedy) => ({ date: remedy.date, label: `Relief | ${remedy.name}${remedy.cadence ? ` | ${remedy.cadence}` : ''}` })),
  ].sort((a, b) => dateValue(a.date) - dateValue(b.date))
  if (!timeline.length) report.writeParagraph('No timeline entries in this selection.', 8)
  for (const item of timeline) report.writeParagraph(`${item.date.slice(0, 10)} | ${item.label}`, 8)

  report.heading(`Cycle episodes (${dataset.cycles.length})`)
  if (!dataset.cycles.length) report.writeParagraph('No logged cycle episodes in this selection.', 8)
  for (const cycle of dataset.cycles) {
    report.writeParagraph(`${cycle.startDate || 'Start date not recorded'} to ${cycle.endDate || (cycle.activeBleed ? 'ongoing' : 'end date not recorded')} | ${cycle.entryIds.length} linked check-ins`, 8.2, true)
  }

  report.heading(`Check-ins (${dataset.entries.length})`)
  if (!dataset.entries.length) report.writeParagraph('No check-ins in this selection.', 8)
  for (const entry of dataset.entries) {
    report.writeParagraph(`${entry.date} | ${entry.kind}`, 8.2, true)
    for (const [id, value] of Object.entries(entry.values)) {
      if (value && value !== 'Skip') report.writeParagraph(`${blockName(store, id)}: ${value}`, 7.8)
    }
    const fields = cycleFields(entry)
    if (fields.length) report.writeParagraph(`Cycle observations: ${fields.join(' | ')}`, 7.7)
    if (entry.note.trim()) report.writeParagraph(`Note: ${entry.note}`, 7.8)
  }

  report.heading(`Relief entries (${dataset.remedies.length})`)
  if (!dataset.remedies.length) report.writeParagraph('No relief entries in this selection.', 8)
  for (const remedy of dataset.remedies) {
    report.writeParagraph(`${remedy.date} | ${remedy.name}${remedy.cadence ? ` | ${remedy.cadence}` : ''}`, 8.2, true)
    if (remedy.note.trim()) report.writeParagraph(`Note: ${remedy.note}`, 7.8)
    if (remedy.stock) report.writeParagraph(`Stock recorded: ${JSON.stringify(remedy.stock)}`, 7.4)
  }

  const clinicalNotes = [...store.blocks, ...store.archivedBlocks]
    .filter((block) => block.enrichment?.clinicalNoteForDoctor.trim())
  if (clinicalNotes.length) {
    report.heading('Clinician notes saved for review')
    for (const block of clinicalNotes) {
      report.writeParagraph(`${block.name}: ${block.enrichment?.clinicalNoteForDoctor}`, 7.8)
    }
  }
  report.writeParagraph('Lab feedback is stored separately and is not included in this health export.', 7.2, false, [115, 118, 111])
  report.finish(filename)
}

export async function downloadCaregiverPdf(store: Store, filename: string) {
  if (store.sharingPaused) throw new Error('Pause all sharing is on. Turn it off before exporting approved care cues.')
  if (!store.caregiverView) throw new Error('Turn on Caregiver abstraction in Summary before exporting care cues.')
  const cues = getApprovedCareCues(store)
  if (!cues.length) throw new Error('No approved caregiver cues are available to export.')

  const { jsPDF } = await import('jspdf')
  const report = makeReportDocument(new jsPDF({ unit: 'mm', format: 'a4' }), 'Caregiver support summary', 'Approved cues only | no health logs included')
  report.writeParagraph(`Pseudonym: ${store.demoProfile?.pseudonym || 'Not set'}`, 8.5)
  report.writeParagraph('This handoff includes only blocks explicitly marked Care Cue or Shared. It excludes check-in values, free-text notes, cycle details, remedy records, and clinician notes.', 8)
  report.heading('Approved support cues')
  for (const cue of cues) {
    report.writeParagraph(cue.blockName, 9.2, true)
    if (cue.cue) report.writeParagraph(`Translated cue: ${cue.cue}`, 8)
    if (cue.action) report.writeParagraph(`Helpful action: ${cue.action}`, 8)
  }
  report.writeParagraph('Review this file before sharing. No caregiver is notified by downloading it.', 7.5, false, [115, 118, 111])
  report.finish(filename)
}

export function filenameForRange(prefix: string, range: ExportRange, extension: string): string {
  const suffix = range === 'last-cycle' ? 'last-logged-cycle' : range
  return `saha-${prefix}-${suffix}.${extension}`
}

export function rangeLabel(range: ExportRange): string {
  return rangeLabels[range]
}
