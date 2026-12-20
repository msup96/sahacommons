'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, ArrowRight, Check, ChevronDown, Copy, Plus, Printer, Share2, Shield, Sprout, Trash2, X } from 'lucide-react'
import { attachCycleObservation, contextRationale, contextStamps, ContextProfile, CycleCheckin, Entry, Remedy, RemedyForm, RemedyStock, Store } from './saha-store'
import {
  buildCsv,
  buildExportDataset,
  buildJsonExport,
  downloadCaregiverPdf,
  downloadClinicianPdf,
  downloadTextFile,
  ExportRange,
  filenameForRange,
  getApprovedCareCues,
  rangeLabel,
} from '../lib/saha-exports'
import medicationCatalog from '../data/saha_commons_medications_local.json'
export { CurationStage } from './saha-curation'

export type StageId = 'access' | 'onboarding' | 'curate' | 'space' | 'checkin' | 'remedies' | 'summary' | 'feedback' | 'settings'

const stageItems: { id: StageId; label: string }[] = [
  { id: 'access', label: 'Access' },
  { id: 'onboarding', label: 'Context' },
  { id: 'curate', label: 'Blocks' },
  { id: 'space', label: 'Space' },
  { id: 'checkin', label: 'Check-in' },
  { id: 'remedies', label: 'Remedies' },
  { id: 'summary', label: 'Summary' },
  { id: 'feedback', label: 'Lab feedback' },
  { id: 'settings', label: 'Settings' },
]

type StageSwitcherProps = { stage: StageId; onChange: (stage: StageId) => void }
export function StageSwitcher({ stage, onChange }: StageSwitcherProps) {
  const activeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => { activeButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [stage])
  return <nav className="stage-switcher" aria-label="Prototype stages"><span className="stage-switcher-label">REVIEW A STAGE</span><div className="stage-switcher-items">{stageItems.map((item) => <button ref={stage === item.id ? activeButton : undefined} key={item.id} type="button" aria-current={stage === item.id ? 'page' : undefined} className={stage === item.id ? 'active' : ''} onClick={() => onChange(item.id)}>{item.label}</button>)}</div></nav>
}

type SharedProps = { store: Store; update: (change: (current: Store) => Store) => void; go: (stage: StageId) => void; notice: (message: string) => void }

function CycleTrackingSwitch({ enabled, onChange, label = 'Cycle Tracking' }: { enabled: boolean; onChange: (enabled: boolean) => void; label?: string }) {
  return <div className="cycle-switch-row"><span><strong>{label}</strong><small>Optional · OFF by default · no countdowns or alerts</small></span><button type="button" role="switch" aria-checked={enabled} className={`pause-switch ${enabled ? 'is-on' : ''}`} onClick={() => onChange(!enabled)} aria-label={label}><i/></button></div>
}

export function AccessStage({ go, store, update }: Pick<SharedProps, 'go' | 'store' | 'update'>) {
  const demoEmail = store.demoProfile?.email || 'demo@saha.local'
  const demoCode = '123456'
  const [email, setEmail] = useState(demoEmail)
  const [code, setCode] = useState(demoCode)
  const [error, setError] = useState('')
  const signIn = () => {
    if (email.trim().toLowerCase() !== demoEmail || code.trim() !== demoCode) {
      setError('Use the sample email and code shown on this page to open the demo.')
      return
    }
    setError('')
    update((current) => {
      const profile = current.demoProfile
      return {
        ...current,
        demoProfile: {
          pseudonym: profile?.pseudonym.trim() ? profile.pseudonym : 'Demo guest',
          email: profile?.email || demoEmail,
        },
      }
    })
    go('space')
  }
  return <section className="stage-panel access-panel">
    <div className="stage-kicker">ACCESS · DEMO SIGN-IN</div>
    <h1 className="page-title">Enter the local demo.</h1>
    <p className="page-intro">Use these sample details to walk through the sign-in screen. This mock checks the fixed values in your browser only; it creates no account and sends or verifies no real email code.</p>
    <div className="access-card">
      <div className="access-card-head"><span className="access-lock"><Shield size={18}/></span><div><strong>Demo credentials</strong><small>Public example values · not security credentials</small></div></div>
      <div className="form-stack">
        <label htmlFor="demo-access-email">Email<input id="demo-access-email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label htmlFor="demo-access-code">One-time code<input id="demo-access-code" inputMode="numeric" autoComplete="off" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\s/g, ''))}/></label>
        <p className="access-disclosure">Sample email: <strong>{demoEmail}</strong><br/>Sample code: <strong>{demoCode}</strong></p>
        <button className="button-primary" type="button" onClick={signIn}>Sign in to local demo <ArrowRight size={16}/></button>
        {error && <p className="access-error" role="alert">{error}</p>}
      </div>
      <p className="access-disclosure">The app starts in the local demo by default. Notes stay in this browser and are not transmitted.</p>
    </div>
  </section>
}

const complaintOptions = ['Dysmenorrhea', 'Heavy menstrual bleeding (HMB)', 'PCOS / irregular or absent cycles', 'PMDD / mood shifts', 'Endometriosis']
const lifecycleOptions = ['Not specified', 'Perimenopause', 'Menopause', 'Another context']
const dayShapeOptions = ['Desk/remote', 'Shift/on-feet', 'Caregiving', 'Student/variable', 'Commute-heavy']
const loadTextureOptions = ['Steady', 'Spiky/stretched', 'Sensory-thin', 'Unclear']
export function OnboardingStage({ store, update, go }: SharedProps) {
  const toggleComplaint = (complaint: string) => update((current) => ({ ...current, complaints: current.complaints.includes(complaint) ? current.complaints.filter((item) => item !== complaint) : [...current.complaints, complaint] }))
  const toggleDayShape = (value: string) => update((current) => ({
    ...current,
    contextProfile: { ...current.contextProfile, dayShapes: current.contextProfile.dayShapes.includes(value) ? current.contextProfile.dayShapes.filter((item) => item !== value) : [...current.contextProfile.dayShapes, value] },
  }))
  const toggleLoad = (value: string) => update((current) => ({
    ...current,
    contextProfile: { ...current.contextProfile, loadTexture: current.contextProfile.loadTexture.includes(value) ? current.contextProfile.loadTexture.filter((item) => item !== value) : [...current.contextProfile.loadTexture, value] },
  }))
  const setPreference = (key: 'flareLogging' | 'missingData' | 'reviewLens' | 'supportPosture', value: string) => update((current) => ({
    ...current,
    contextProfile: { ...current.contextProfile, preferences: { ...current.contextProfile.preferences, [key]: value as ContextProfile['preferences'][typeof key] } },
  }))
  return <section className="stage-panel">
    <div className="stage-kicker">STAGE 2 · YOUR CONTEXT, YOUR WORDS</div><h1 className="page-title">What would be useful to notice?</h1><p className="page-intro">Choose any context that feels relevant. These are self-described experiences, not diagnoses, and you can change them later.</p>
    <fieldset className="stage-fieldset context-section"><legend>Demo profile <span className="field-optional">Optional</span></legend><label className="emergency-number-field" htmlFor="context-pseudonym">Pseudonym only · do not use a real name<input id="context-pseudonym" type="text" autoComplete="off" maxLength={40} value={store.demoProfile?.pseudonym ?? ''} onChange={(event) => update((current) => ({ ...current, demoProfile: { pseudonym: event.target.value.slice(0, 40), email: current.demoProfile?.email ?? 'demo@saha.local' } }))} placeholder="Choose a pseudonym"/></label><p className="local-disclosure"><Shield size={14}/> Only your pseudonym and demo email ID are stored in the local demo profile.</p></fieldset>
    <fieldset className="stage-fieldset"><legend>Choose any that fit today</legend><div className="selection-list">{complaintOptions.map((option) => <button key={option} type="button" aria-pressed={store.complaints.includes(option)} className={`selection-chip ${store.complaints.includes(option) ? 'selected' : ''}`} onClick={() => toggleComplaint(option)}><span>{option}</span>{store.complaints.includes(option) && <Check size={16}/>}</button>)}</div></fieldset>
    <fieldset className="stage-fieldset"><legend>Lifecycle context <span className="field-optional">Optional</span></legend><div className="selection-list">{lifecycleOptions.map((option) => <button key={option} type="button" aria-pressed={store.lifecycle === option} className={`selection-chip ${store.lifecycle === option ? 'selected' : ''}`} onClick={() => update((current) => ({ ...current, lifecycle: current.lifecycle === option ? '' : option }))}><span>{option}</span>{store.lifecycle === option && <Check size={16}/>}</button>)}</div></fieldset>
    <fieldset className="stage-fieldset context-section"><legend>Emergency number <span className="field-optional">Optional</span></legend><label className="emergency-number-field" htmlFor="onboarding-emergency-phone">A number you choose to keep on this device<input id="onboarding-emergency-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={32} value={store.emergencyPhone} onChange={(event) => update((current) => ({ ...current, emergencyPhone: event.target.value.slice(0, 32) }))} placeholder="Phone number (optional)"/></label><button className="text-button context-skip" type="button" onClick={() => update((current) => ({ ...current, emergencyPhone: '' }))}>Not now</button><p className="local-disclosure"><Shield size={14}/> Local Demo (Browser) · saved only in this browser.</p></fieldset>
    <CycleTrackingSwitch enabled={store.cycleTrackingEnabled} onChange={(enabled) => update((current) => ({ ...current, cycleTrackingEnabled: enabled }))}/>
    <fieldset className="stage-fieldset context-section"><legend>Day shape <span className="field-optional">Optional</span></legend><div className="selection-list">{dayShapeOptions.map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.dayShapes.includes(option)} className={`selection-chip ${store.contextProfile.dayShapes.includes(option) ? 'selected' : ''}`} onClick={() => toggleDayShape(option)}><span>{option}</span>{store.contextProfile.dayShapes.includes(option) && <Check size={16}/>}</button>)}</div><button className="text-button context-skip" type="button" onClick={() => update((current) => ({ ...current, contextProfile: { ...current.contextProfile, dayShapes: [] } }))}>Not now</button></fieldset>
    <fieldset className="stage-fieldset context-section"><legend>Load & stress texture <span className="field-optional">Optional</span></legend><div className="selection-list">{loadTextureOptions.map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.loadTexture.includes(option)} className={`selection-chip ${store.contextProfile.loadTexture.includes(option) ? 'selected' : ''}`} onClick={() => toggleLoad(option)}><span>{option}</span>{store.contextProfile.loadTexture.includes(option) && <Check size={16}/>}</button>)}</div><button className="text-button context-skip" type="button" onClick={() => update((current) => ({ ...current, contextProfile: { ...current.contextProfile, loadTexture: [] } }))}>Not now</button></fieldset>
    <fieldset className="stage-fieldset context-section preference-section"><legend>Short preference check <span className="field-optional">Optional · no scores</span></legend>
      <div className="preference-row"><span>Flare logging</span><div className="selection-list">{['1-tap', 'Tags', 'Note'].map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.preferences.flareLogging === option} className={`selection-chip compact-chip ${store.contextProfile.preferences.flareLogging === option ? 'selected' : ''}`} onClick={() => setPreference('flareLogging', store.contextProfile.preferences.flareLogging === option ? '' : option)}>{option}</button>)}</div></div>
      <div className="preference-row"><span>Missing data</span><div className="selection-list">{['Dash', 'Range', 'Unsure'].map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.preferences.missingData === option} className={`selection-chip compact-chip ${store.contextProfile.preferences.missingData === option ? 'selected' : ''}`} onClick={() => setPreference('missingData', store.contextProfile.preferences.missingData === option ? '' : option)}>{option}</button>)}</div></div>
      <div className="preference-row"><span>Review lens</span><div className="selection-list">{['Quiet', 'Clinic-ready'].map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.preferences.reviewLens === option} className={`selection-chip compact-chip ${store.contextProfile.preferences.reviewLens === option ? 'selected' : ''}`} onClick={() => setPreference('reviewLens', store.contextProfile.preferences.reviewLens === option ? '' : option)}>{option}</button>)}</div></div>
      <div className="preference-row"><span>Support posture</span><div className="selection-list">{['Solo', 'Quiet backup', 'Co-pilot'].map((option) => <button key={option} type="button" aria-pressed={store.contextProfile.preferences.supportPosture === option} className={`selection-chip compact-chip ${store.contextProfile.preferences.supportPosture === option ? 'selected' : ''}`} onClick={() => setPreference('supportPosture', store.contextProfile.preferences.supportPosture === option ? '' : option)}>{option}</button>)}</div></div>
      <button className="text-button context-skip" type="button" onClick={() => update((current) => ({ ...current, contextProfile: { ...current.contextProfile, preferences: { flareLogging: '', missingData: '', reviewLens: '', supportPosture: '' } } }))}>Not now</button>
    </fieldset>
    <div className="stage-actions"><button className="button-primary" type="button" onClick={() => go('curate')}>Review suggested blocks <ArrowRight size={16}/></button><span>Suggestions are editable and never added without your choice.</span></div>
  </section>
}


function latestFor(store: Store, id: string) {
  const latest = [...store.entries].reverse().find((entry) => Object.hasOwn(entry.values, id))
  const value = latest?.values[id]
  return value && value !== 'Skip' ? value : '–'
}

function CareMicroGlyph() {
  return <svg className="care-micro-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 3.75h7.5L19 8.3v11.95H7z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    <path d="M14 4v4.5h4.5M10 12h6M10 15.5h6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

const emptyCycleCheckin: CycleCheckin = {
  startDate: '',
  endDate: '',
  activeBleed: null,
  phase: '',
  productType: '',
  productCount: null,
  clotSize: '',
  saturation: '',
  fatigueDizziness: '',
  bloodColour: '',
  urineColour: '',
  dischargeColour: '',
  dischargeConsistency: '',
  dischargeSmell: '',
  painLevel: null,
}

const cycleSwatches = {
  blood: [
    { label: 'Light red', value: 'Light red', color: '#cf877f' },
    { label: 'Red', value: 'Red', color: '#a94e54' },
    { label: 'Deep red', value: 'Deep red', color: '#713d4d' },
    { label: 'Brown', value: 'Brown', color: '#80604f' },
    { label: 'Dark brown', value: 'Dark brown', color: '#554640' },
  ],
  urine: [
    { label: 'Clear', value: 'Clear', color: '#e8e7d9' },
    { label: 'Pale yellow', value: 'Pale yellow', color: '#e6d99b' },
    { label: 'Yellow', value: 'Yellow', color: '#d5ba68' },
    { label: 'Amber', value: 'Amber', color: '#b9844e' },
    { label: 'Brown', value: 'Brown', color: '#80604f' },
  ],
  discharge: [
    { label: 'Clear', value: 'Clear', color: '#e8e7e1' },
    { label: 'White', value: 'White', color: '#fffefa' },
    { label: 'Cream', value: 'Cream', color: '#e8ddbd' },
    { label: 'Yellow', value: 'Yellow', color: '#d5c17f' },
    { label: 'Brown', value: 'Brown', color: '#80604f' },
    { label: 'Pink', value: 'Pink', color: '#cf9b9b' },
  ],
}

function CycleColourField({ label, value, options, onChange }: { label: string; value: string; options: { label: string; value: string; color: string }[]; onChange: (value: string) => void }) {
  return <fieldset className="cycle-field"><legend>{label}</legend><div className="cycle-swatches">
    <button type="button" className={`cycle-swatch ${value === '' ? 'selected' : ''}`} aria-pressed={value === ''} onClick={() => onChange('')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="#eeeee8" stroke="#a9afa8" strokeDasharray="2 2"/></svg><span>–</span></button>
    {options.map((option) => <button key={option.value} type="button" className={`cycle-swatch ${value === option.value ? 'selected' : ''}`} aria-label={option.label} aria-pressed={value === option.value} onClick={() => onChange(value === option.value ? '' : option.value)}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill={option.color} stroke="#65736b" strokeOpacity=".35"/></svg><span>{option.label}</span></button>)}
  </div></fieldset>
}

function CollapsiblePanel({ id, label, summary, open, onToggle, children }: { id: string; label: string; summary: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const panelId = `${id}-panel`
  const titleId = `${id}-title`
  return <section id={id} className={`checkin-accordion ${open ? 'is-open' : ''}`}>
    <h2><button id={titleId} type="button" className="checkin-accordion-trigger" aria-expanded={open} aria-controls={panelId} onClick={onToggle}><span>{label}</span><small>{summary || '–'}</small><ChevronDown size={17} aria-hidden="true"/></button></h2>
    <div id={panelId} className="accordion-panel" aria-labelledby={titleId} aria-hidden={!open} inert={!open}><div className="accordion-panel-inner">{children}</div></div>
  </section>
}

function CycleTrackingFields({ value, onChange }: { value: CycleCheckin; onChange: <K extends keyof CycleCheckin>(key: K, next: CycleCheckin[K]) => void }) {
  const consistencyOptions = ['–', 'Watery', 'Creamy', 'Sticky', 'Stretchy']
  const [datesOpen, setDatesOpen] = useState(true)
  return <section id="cycle-checkin-section" className="cycle-module" aria-labelledby="cycle-checkin-heading">
    <div className="cycle-module-heading"><div><span className="eyebrow">OPTIONAL · LOCAL ONLY</span><h2 id="cycle-checkin-heading">Cycle check-in</h2></div></div>
    <details className="cycle-static-group cycle-primary-details" aria-labelledby="cycle-dates-product-heading" open={datesOpen} onToggle={(event) => setDatesOpen(event.currentTarget.open)}>
      <summary><h3 id="cycle-dates-product-heading">Dates & product</h3></summary>
      <div className="cycle-dates">
        <label>Start date<input type="date" value={value.startDate} onChange={(event) => onChange('startDate', event.target.value)}/></label>
        <label>End date<input type="date" value={value.endDate} disabled={value.activeBleed === true} onChange={(event) => onChange('endDate', event.target.value)}/></label>
      </div>
      <fieldset className="cycle-field"><legend>Where in the cycle?</legend><div className="choice-list">{['Menstrual', 'Follicular', 'Ovulatory', 'Luteal', 'Unsure'].map((option) => <button key={option} type="button" aria-pressed={value.phase === option} className={`choice ${value.phase === option ? 'selected' : ''}`} onClick={() => onChange('phase', value.phase === option ? '' : option as CycleCheckin['phase'])}>{option}</button>)}</div></fieldset>
      <label className="cycle-active-toggle"><input type="checkbox" checked={value.activeBleed === true} onChange={(event) => { onChange('activeBleed', event.target.checked ? true : null); if (event.target.checked) onChange('endDate', '') }}/><span>Still in progress <small>Leave the end date open</small></span></label>
      <div className="cycle-product-row"><label>Product type<select value={value.productType} onChange={(event) => onChange('productType', event.target.value)}><option value="">–</option>{['Pad', 'Tampon', 'Cup', 'Disc', 'Liner', 'Period underwear', 'Other'].map((option) => <option key={option}>{option}</option>)}</select></label><div className="cycle-count"><span>Changes</span><div><button type="button" aria-label="Decrease product changes" disabled={value.productCount === null || value.productCount <= 0} onClick={() => onChange('productCount', value.productCount === null ? null : Math.max(0, value.productCount - 1))}>−</button><output>{value.productCount ?? '–'}</output><button type="button" aria-label="Increase product changes" onClick={() => onChange('productCount', (value.productCount ?? 0) + 1)}>+</button></div></div></div>
    </details>
    <details className="cycle-static-group" aria-labelledby="cycle-bleeding-details-heading">
      <summary><h3 id="cycle-bleeding-details-heading">Bleeding & symptoms</h3></summary>
      <fieldset className="cycle-field"><legend>Clot size</legend><div className="choice-list">{['None observed', 'Small', 'Large', 'Unsure'].map((option) => <button key={option} type="button" aria-pressed={value.clotSize === option} className={`choice ${value.clotSize === option ? 'selected' : ''}`} onClick={() => onChange('clotSize', value.clotSize === option ? '' : option as CycleCheckin['clotSize'])}>{option}</button>)}</div></fieldset>
      <fieldset className="cycle-field"><legend>Heaviest saturation today</legend><div className="choice-list">{['Light', 'Moderate', 'Heavy', 'Very heavy', 'Unsure'].map((option) => <button key={option} type="button" aria-pressed={value.saturation === option} className={`choice ${value.saturation === option ? 'selected' : ''}`} onClick={() => onChange('saturation', value.saturation === option ? '' : option as CycleCheckin['saturation'])}>{option}</button>)}</div></fieldset>
      <fieldset className="cycle-field"><legend>Fatigue or dizziness</legend><div className="choice-list">{['None', 'Mild', 'Moderate', 'Severe', 'Unsure'].map((option) => <button key={option} type="button" aria-pressed={value.fatigueDizziness === option} className={`choice ${value.fatigueDizziness === option ? 'selected' : ''}`} onClick={() => onChange('fatigueDizziness', value.fatigueDizziness === option ? '' : option as CycleCheckin['fatigueDizziness'])}>{option}</button>)}</div></fieldset>
      <fieldset className="cycle-field"><legend>Pain level</legend><div className="cycle-likert" role="group" aria-label="Pain level from 1 to 5"><button type="button" className={!value.painLevel ? 'selected' : ''} aria-pressed={!value.painLevel} onClick={() => onChange('painLevel', null)}>–</button>{[1, 2, 3, 4, 5].map((level) => <button key={level} type="button" className={value.painLevel === level ? 'selected' : ''} aria-pressed={value.painLevel === level} onClick={() => onChange('painLevel', value.painLevel === level ? null : level)}>{level}</button>)}</div></fieldset>
    </details>
    <details className="cycle-static-group" aria-labelledby="cycle-colour-swatches-heading">
      <summary><h3 id="cycle-colour-swatches-heading">Colour & discharge</h3></summary>
      <div className="cycle-colour-strip">
        <CycleColourField label="Blood colour" value={value.bloodColour} options={cycleSwatches.blood} onChange={(next) => onChange('bloodColour', next)}/>
        <CycleColourField label="Urine colour" value={value.urineColour} options={cycleSwatches.urine} onChange={(next) => onChange('urineColour', next)}/>
        <CycleColourField label="Discharge colour" value={value.dischargeColour} options={cycleSwatches.discharge} onChange={(next) => onChange('dischargeColour', next)}/>
      </div>

      <h4 id="cycle-discharge-details-heading">Discharge details</h4>
      <fieldset className="cycle-field"><legend>Discharge consistency</legend><div className="choice-list">{consistencyOptions.map((option) => <button key={option} type="button" aria-pressed={(value.dischargeConsistency || '–') === option} className={`choice ${((value.dischargeConsistency || '–') === option) ? 'selected' : ''}`} onClick={() => onChange('dischargeConsistency', option === '–' || value.dischargeConsistency === option ? '' : option)}>{option}</button>)}</div></fieldset>
      <fieldset className="cycle-field"><legend>Smell</legend><div className="choice-list">{['–', 'Yes', 'No'].map((option) => <button key={option} type="button" aria-pressed={(value.dischargeSmell || '–') === option} className={`choice ${((value.dischargeSmell || '–') === option) ? 'selected' : ''}`} onClick={() => onChange('dischargeSmell', option === '–' || value.dischargeSmell === option ? '' : option)}>{option}</button>)}</div></fieldset>
    </details>
    <aside className="urgent-care-note" role="note"><strong>Seek urgent care</strong><p>Get urgent help for bleeding that feels dangerous, fainting or severe dizziness, chest pain, trouble breathing, or another urgent concern. This note does not assess or diagnose.</p></aside>
  </section>
}

export function WorkspaceStage({ store, update, go }: Pick<SharedProps, 'store' | 'update' | 'go'>) {
  const [rationaleId, setRationaleId] = useState<string | null>(null)
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set())
  const [gridView, setGridView] = useState(false)
  const [careRequest, setCareRequest] = useState('')
  const [careAck, setCareAck] = useState('')
  const todayCount = store.entries.filter((entry) => new Date(entry.date).toDateString() === new Date().toDateString()).length
  const visibleBlocks = store.blocks.filter((block) => block.spaceVisible)
  const hiddenBlocks = store.blocks.filter((block) => !block.spaceVisible)
  const toggleBlock = (id: string, field: 'collapsed' | 'spaceVisible') => update((current) => ({ ...current, blocks: current.blocks.map((block) => block.id === id ? { ...block, [field]: !block[field] } : block) }))
  const toggleCardDetails = (id: string) => setExpandedCards((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const collapseCardDetails = (id: string) => {
    setExpandedCards((current) => {
      const next = new Set(current)
      next.delete(id)
      return next
    })
    requestAnimationFrame(() => document.getElementById(`space-card-expand-${id}`)?.focus())
  }
  return <section className="workspace-stage">
    <div className="welcome"><div className="eyebrow">A NOTEBOOK FOR YOUR OWN RHYTHM</div><h1>Your care, on<br className="mobile-break"/> your terms.</h1><p>No predictions. No perfect logging. Just a little space to notice what matters to you.</p></div>
    {store.blocks.some((block) => block.enrichment?.isBaselineVerified === false) && <section className="baseline-banner" role="status" aria-label="Baseline confirmation"><div><strong>Confirm baseline</strong><p>Some block context is not yet verified against your current needs.</p></div><div className="baseline-actions"><button className="button-primary" type="button" onClick={() => update((current) => ({ ...current, blocks: current.blocks.map((block) => ({ ...block, enrichment: { ...block.enrichment!, isBaselineVerified: true } })) }))}>Confirm Baseline</button><button className="button-outline" type="button" onClick={() => go('curate')}>Adjust Blocks</button></div></section>}
    <section className="snapshot" aria-labelledby="snapshot-heading"><div className="snapshot-head"><div><div className="eyebrow">TODAY · {new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()}</div><h2 id="snapshot-heading">Snapshot for right now</h2></div><div className="snapshot-count"><strong>{todayCount.toString().padStart(2, '0')}</strong><span>{todayCount === 1 ? 'check-in' : 'check-ins'} today</span></div></div><div className="snapshot-bottom"><button className="button-primary" type="button" onClick={() => go('checkin')}><Plus size={17}/> Log check-in</button><button className="snapshot-link" type="button" onClick={() => go('summary')}>Care Summary <ArrowRight size={15}/></button></div></section>
    <section className="care-playbook" aria-label="Care Playbook"><div className="section-heading"><div><span className="eyebrow">CARE PLAYBOOK</span><h2>A quick request</h2></div></div><div className="care-request-chips">{['Need meds', 'Need space', 'Need company'].map((request) => <button key={request} type="button" aria-pressed={careRequest === request} className={careRequest === request ? 'selected' : ''} onClick={() => { setCareRequest(request); setCareAck('') }}>{request}</button>)}</div>{careRequest && <button className="text-button simulated-request" type="button" onClick={() => setCareAck(careRequest === 'Need meds' ? 'On it · Picking up supplies' : careRequest === 'Need space' ? 'On it · Giving quiet space' : 'On it · Ready to stay nearby')}>Send locally <ArrowRight size={14}/></button>}{careAck && <p className="care-ack" role="status"><strong>{careAck}</strong><span>Local demo · simulated</span></p>}    <div className="offline-touches"><span>Offline prompts</span><button type="button" onClick={() => setCareAck('Restock check noted locally')}>Restock</button><button type="button" onClick={() => setCareAck('Heat pack reminder noted locally')}>Heat pack</button><button type="button" onClick={() => setCareAck('Clinic folder reminder noted locally')}>Clinic folder</button></div></section>
    <div className="section-heading block-section-heading"><div><span className="eyebrow">YOUR NOTEBOOK</span><h2>Approved Care Blocks</h2></div><div className="block-heading-actions"><button className={`grid-toggle ${gridView ? 'active' : ''}`} type="button" aria-pressed={gridView} onClick={() => setGridView((current) => !current)}>Grid</button><button className="text-button" type="button" onClick={() => go('curate')}>Adjust blocks <ArrowRight size={15}/></button></div></div>
    <div className={`block-grid ${gridView ? 'grid-view' : 'card-rail'}`}>{visibleBlocks.map((block, index) => {
      const stamps = contextStamps(store.contextProfile, block)
      const expanded = expandedCards.has(block.id)
      const latestValue = store.caregiverView && !store.sharingPaused && block.translatedCue ? block.translatedCue : latestFor(store, block.id)
      return <article className={`care-block space-care-card tone-${index % 4} ${expanded ? 'is-expanded' : ''}`} key={block.id}>
        <div className="block-top"><span className="block-index">{String(index + 1).padStart(2, '0')}</span><span className="block-visibility">{block.visibility === 'care-cue' ? 'CARE CUE' : block.visibility === 'shared' ? 'SHARE PAUSED' : 'PRIVATE'}</span></div>
        <h3>{block.name}</h3>
        <div className="latest-snapshot"><span className="latest-label">LATEST SNAPSHOT</span><div className="block-value-row"><CareMicroGlyph/><div className="block-value">{latestValue === '–' ? '-' : latestValue}</div></div></div>
        <div className="space-block-actions"><button className="text-button" type="button" aria-expanded={rationaleId === block.id} onClick={() => setRationaleId(rationaleId === block.id ? null : block.id)}>Why this block</button><button id={`space-card-expand-${block.id}`} className="text-button card-expand-action" type="button" aria-expanded={expanded} aria-controls={`space-card-details-${block.id}`} onClick={() => toggleCardDetails(block.id)}>Expand / edit</button></div>
        {rationaleId === block.id && <div className="context-rationale" role="tooltip">{contextRationale(store.contextProfile, block)}</div>}
        <div id={`space-card-details-${block.id}`} className="space-card-details" aria-hidden={!expanded} inert={!expanded}><div className="space-card-details-inner"><p>{block.prompt}</p>{stamps.length > 0 && <div className="context-stamps" aria-label="Block context">{stamps.map((stamp) => <span className="context-chip" key={stamp}>{stamp}</span>)}</div>}<div className="space-card-secondary-actions"><button className="text-button" type="button" onClick={() => collapseCardDetails(block.id)}>Collapse</button><button className="text-button" type="button" onClick={() => go('curate')}>Edit block</button><button className="text-button" type="button" onClick={() => toggleBlock(block.id, 'spaceVisible')}>Hide in Space</button></div></div></div>
      </article>
    })}</div>
    {hiddenBlocks.length > 0 && <details className="hidden-space-blocks"><summary>Hidden from Space <span>{hiddenBlocks.length}</span></summary><div>{hiddenBlocks.map((block) => <button className="text-button" type="button" key={block.id} onClick={() => toggleBlock(block.id, 'spaceVisible')}>Show {block.name}</button>)}</div></details>}
    <aside className="care-boundary" aria-label="Care sharing boundary"><span className="boundary-icon"><Shield size={16}/></span><span className="boundary-text"><strong>Care boundary</strong><small>Caregiver view {store.caregiverView ? 'on' : 'off'}</small></span><span className="boundary-state"><i/>{store.sharingPaused ? 'Sharing paused' : 'Local view only'}</span><button type="button" onClick={() => go('summary')}>Review</button></aside>
    <p className="quiet-boundary"><Shield size={15}/> Local Demo (Browser) · No data leaves this device</p>
  </section>
}

export function CheckinStage({ store, update, go, notice }: SharedProps) {
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  const [cycleDraft, setCycleDraft] = useState<CycleCheckin>(emptyCycleCheckin)
  const [openBlocks, setOpenBlocks] = useState<Set<string>>(new Set())
  const setValue = (id: string, value: string) => setDraft((current) => ({ ...current, [id]: value }))
  const setCycleValue = <K extends keyof CycleCheckin>(key: K, value: CycleCheckin[K]) => setCycleDraft((current) => ({ ...current, [key]: value }))
  const toggleBlock = (id: string) => setOpenBlocks((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })
  const openBlock = (id: string) => setOpenBlocks((current) => new Set(current).add(id))
  const jumpTo = (id: string, prepare?: () => void) => {
    prepare?.()
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' }))
  }
  const blockSummary = (id: string) => {
    const value = draft[id]?.trim()
    if (!value) return '–'
    return value.length > 28 ? `${value.slice(0, 27)}…` : value
  }
  const cycleHasValues = Object.entries(cycleDraft).some(([key, value]) => key === 'activeBleed' ? value === true : value !== '' && value !== null)
  const save = () => {
    if (!Object.values(draft).some(Boolean) && !note.trim() && !(store.cycleTrackingEnabled && cycleHasValues)) { notice('Choose a check-in or add a note, or leave without saving.'); return }
    const entry: Entry = { id: crypto.randomUUID(), date: new Date().toISOString(), values: draft, note: note.trim(), kind: 'Check-in', ...(store.cycleTrackingEnabled && cycleHasValues ? { cycle: cycleDraft } : {}) }
    update((current) => {
      const linked = attachCycleObservation(current.cycles, entry)
      return { ...current, cycles: linked.cycles, entries: [...current.entries, linked.entry] }
    })
    setDraft({}); setNote(''); setCycleDraft(emptyCycleCheckin); go('space'); notice('Check-in saved only in this browser.')
  }
  return <section className="page-content checkin-page">
    <button className="back-link" type="button" onClick={() => go('space')}><ArrowLeft size={16}/> Back to Space</button>
    <div className="eyebrow">A NOTE TO YOURSELF</div><h1 className="page-title">What feels present?</h1><p className="page-intro">Answer any item, or skip them all. Your notes stay on this device.</p>
    <nav className="checkin-jump-rail" aria-label="Check-in sections">
      <button type="button" onClick={() => jumpTo('cycle-tracking-section')}>Cycle Tracking</button>
      {store.blocks.map((block) => <button key={block.id} type="button" onClick={() => jumpTo(`checkin-block-${block.id}`, () => openBlock(block.id))}>{block.name}</button>)}
      <button type="button" onClick={() => jumpTo('checkin-free-note-section')}>Free note</button>
    </nav>
    <div id="cycle-tracking-section"><CycleTrackingSwitch enabled={store.cycleTrackingEnabled} onChange={(enabled) => update((current) => ({ ...current, cycleTrackingEnabled: enabled }))}/></div>
    {store.cycleTrackingEnabled && <CycleTrackingFields value={cycleDraft} onChange={setCycleValue}/>}
    <div className="checkin-list">{store.blocks.map((block) => {
      return <CollapsiblePanel key={block.id} id={`checkin-block-${block.id}`} label={block.name} summary={blockSummary(block.id)} open={openBlocks.has(block.id)} onToggle={() => toggleBlock(block.id)}>
        <fieldset className="checkin-field" aria-labelledby={`checkin-block-${block.id}-title`}><p>{block.prompt}</p>{block.input === 'scale_1_5' ? <div className="choice-list" role="group" aria-label={`${block.name} scale`}><span className="input-hint">Choose a number, or skip.</span>{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" aria-pressed={draft[block.id] === String(value)} className={`choice number-choice ${draft[block.id] === String(value) ? 'selected' : ''}`} onClick={() => setValue(block.id, draft[block.id] === String(value) ? '' : String(value))}>{value}</button>)}</div> : block.input === 'toggle' ? <div className="choice-list"><button type="button" aria-pressed={draft[block.id] === 'Noted'} className={`choice ${draft[block.id] === 'Noted' ? 'selected' : ''}`} onClick={() => setValue(block.id, draft[block.id] === 'Noted' ? '' : 'Noted')}>Noted {draft[block.id] === 'Noted' && <Check size={16}/>}</button></div> : block.input === 'counter' ? <div className="counter-control"><button className="quiet-icon" type="button" aria-label={`Decrease ${block.name}`} disabled={!draft[block.id] || draft[block.id] === '0'} onClick={() => setValue(block.id, String(Math.max(0, Number(draft[block.id] || 0) - 1)))}>−</button><output className="counter-value" aria-live="polite">{draft[block.id] || '0'}</output><button className="quiet-icon" type="button" aria-label={`Increase ${block.name}`} onClick={() => setValue(block.id, String(Number(draft[block.id] || 0) + 1))}>+</button></div> : block.input === 'short_note' ? <label className="block-note-label" htmlFor={`entry-${block.id}`}>Short note <span className="field-optional">Optional</span><textarea id={`entry-${block.id}`} value={draft[block.id] ?? ''} maxLength={180} onChange={(event) => setValue(block.id, event.target.value)} placeholder="A few words, in your own terms"/></label> : <div className="choice-list">{block.answers.map((answer) => <button key={answer} type="button" aria-pressed={draft[block.id] === answer} className={`choice ${draft[block.id] === answer ? 'selected' : ''}`} onClick={() => setValue(block.id, draft[block.id] === answer ? '' : answer)}>{answer}{draft[block.id] === answer && <Check size={16}/>}</button>)}</div>}</fieldset>
      </CollapsiblePanel>
    })}</div>
    <div id="checkin-free-note-section"><label className="note-label" htmlFor="free-note">Anything else you want to remember? <span>Optional</span></label><textarea id="free-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="A word, a detail, or nothing at all…"/></div>
    <div className="checkin-footer"><button className="text-button" type="button" onClick={() => go('space')}>Leave without saving</button><button className="button-primary" type="button" onClick={save}>Save this note <ArrowRight size={16}/></button></div>
  </section>
}

function RemedyNumberStepper({ label, value, onChange }: { label: string; value: number | null; onChange: (value: number | null) => void }) {
  return <div className="remedy-stepper"><span>{label}</span><div><button type="button" aria-label={`Decrease ${label}`} disabled={value === null || value <= 0} onClick={() => onChange(value === null ? null : Math.max(0, value - 1))}>−</button><output>{value ?? '–'}</output><button type="button" aria-label={`Increase ${label}`} onClick={() => onChange((value ?? 0) + 1)}>+</button></div></div>
}

function RemedyFormIcon({ form }: { form: RemedyForm | null }) {
  return <svg className={`remedy-form-icon form-${form ?? 'unknown'}`} viewBox="0 0 32 32" aria-hidden="true">
    {form === 'tablet_capsule' ? <><rect x="7" y="11" width="18" height="10" rx="5" transform="rotate(-35 16 16)" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m13 19 6-7" stroke="currentColor" strokeWidth="1.5"/></>
      : form === 'syrup_liquid' ? <><path d="M12 5h8v4l3 3v14H9V12l3-3V5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M12 9h8M11 18h10" stroke="currentColor" strokeWidth="1.5"/></>
        : form === 'patch_topical' ? <><rect x="6" y="7" width="20" height="18" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M11 12h10M11 16h10M11 20h6" stroke="currentColor" strokeWidth="1.5"/></>
          : <><path d="M7 22c5-1 6-7 8-12 2 5 5 9 10 10-4 5-12 6-18 2Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/><path d="M9 23 22 12" stroke="currentColor" strokeWidth="1.5"/></>}
  </svg>
}

function emptyRemedyStock(form: RemedyForm): RemedyStock {
  if (form === 'tablet_capsule') return { form, packages: null, unitsRemaining: null }
  if (form === 'syrup_liquid') return { form, bottles: null, remainingLevel: '' }
  if (form === 'patch_topical') return { form, packages: null, unitsRemaining: null }
  return { form, readiness: '' }
}

function decrementRemedyStock(stock: RemedyStock): RemedyStock {
  if (!stock) return null
  if (stock.form === 'tablet_capsule' || stock.form === 'patch_topical') {
    if (stock.unitsRemaining !== null) return { ...stock, unitsRemaining: Math.max(0, stock.unitsRemaining - 1) }
    if (stock.packages !== null) return { ...stock, packages: Math.max(0, stock.packages - 1) }
  }
  if (stock.form === 'syrup_liquid') {
    const levels = ['', 'Low', 'Half', '3/4', 'Full'] as const
    const index = levels.indexOf(stock.remainingLevel)
    if (index > 1) return { ...stock, remainingLevel: levels[index - 1] }
    if (index === 1) return stock
    if (stock.bottles !== null) return { ...stock, bottles: Math.max(0, stock.bottles - 1) }
  }
  return stock
}

function remedyStockSummary(item: Remedy) {
  const stock = item.stock
  if (!stock) return ''
  if (stock.form === 'tablet_capsule') return [stock.packages !== null && `${stock.packages} packages`, stock.unitsRemaining !== null && `${stock.unitsRemaining} units`].filter(Boolean).join(' · ')
  if (stock.form === 'patch_topical') return [stock.packages !== null && `${stock.packages} packs/boxes`, stock.unitsRemaining !== null && `${stock.unitsRemaining} patches/tubes`].filter(Boolean).join(' · ')
  if (stock.form === 'syrup_liquid') return [stock.bottles !== null && `${stock.bottles} bottles`, stock.remainingLevel || ''].filter(Boolean).join(' · ')
  return stock.readiness
}

function localRemedyId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `remedy-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function RemediesStage({ store, update, notice }: Pick<SharedProps, 'store' | 'update' | 'notice'>) {
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const [catalogId, setCatalogId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [form, setForm] = useState<RemedyForm | ''>('')
  const [cadence, setCadence] = useState<Remedy['cadence']>('')
  const [timesPerDay, setTimesPerDay] = useState<number | null>(null)
  const [stock, setStock] = useState<RemedyStock>(null)
  const queryText = query.trim().toLowerCase()
  const matches = useMemo(() => queryText.length < 2 ? [] : medicationCatalog.items.filter((item) =>
    `${item.name} ${item.category} ${item.context_tags.join(' ')}`.toLowerCase().includes(queryText),
  ).slice(0, 6), [queryText])
  const exactMatch = medicationCatalog.items.some((item) => item.name.toLowerCase() === queryText)

  const selectItem = (item: typeof medicationCatalog.items[number]) => {
    setName(item.name)
    setCatalogId(item.id)
    setQuery('')
    setForm('')
    setStock(null)
  }
  const useCustomName = () => {
    setName(query.trim())
    setCatalogId(null)
    setQuery('')
    setForm('')
    setStock(null)
  }
  const clearSelection = () => {
    setName('')
    setCatalogId(null)
    setForm('')
    setStock(null)
  }
  const chooseForm = (next: RemedyForm | '') => {
    setForm(next)
    setStock(next ? emptyRemedyStock(next) : null)
  }
  const setPackages = (value: number | null) => setStock((current) => current && (current.form === 'tablet_capsule' || current.form === 'patch_topical') ? { ...current, packages: value } : current)
  const setUnits = (value: number | null) => setStock((current) => current && (current.form === 'tablet_capsule' || current.form === 'patch_topical') ? { ...current, unitsRemaining: value } : current)
  const setBottles = (value: number | null) => setStock((current) => current?.form === 'syrup_liquid' ? { ...current, bottles: value } : current)
  const setLevel = (value: '' | 'Full' | '3/4' | 'Half' | 'Low') => setStock((current) => current?.form === 'syrup_liquid' ? { ...current, remainingLevel: value } : current)
  const setReadiness = (value: '' | 'Ready' | 'Needs prep') => setStock((current) => current?.form === 'non_stock' ? { ...current, readiness: value } : current)

  const add = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim() || !form || !stock || stock.form !== form) {
      notice('Choose a remedy name and form before saving.')
      return
    }
    const item: Remedy = { id: localRemedyId(), date: new Date().toISOString(), name: name.trim(), note: note.trim(), catalogId, form, cadence, timesPerDay, stock }
    update((current) => ({ ...current, remedies: [...current.remedies, item] }))
    setQuery(''); setName(''); setCatalogId(null); setNote(''); setForm(''); setCadence(''); setTimesPerDay(null); setStock(null)
    notice('Relief entry saved only in this browser.')
  }

  const logUse = (id: string) => {
    update((current) => ({ ...current, remedies: current.remedies.map((item) => item.id === id ? { ...item, lastUseUndo: item.stock, stock: decrementRemedyStock(item.stock) } : item) }))
    notice('Use logged locally. Tracked stock updated.')
  }
  const undoUse = (id: string) => {
    update((current) => ({ ...current, remedies: current.remedies.map((item) => {
      if (item.id !== id || item.lastUseUndo === undefined) return item
      const { lastUseUndo, ...rest } = item
      return { ...rest, stock: lastUseUndo }
    }) }))
    notice('Last stock change undone.')
  }
  const remove = (id: string) => update((current) => ({ ...current, remedies: current.remedies.filter((item) => item.id !== id) }))

  return <section className="stage-panel">
    <div className="stage-kicker">STAGE 5 · YOUR WORDS</div><h1 className="page-title">Remedies & relief tracker</h1><p className="page-intro">Note what you tried or took. No effectiveness scores or treatment recommendations.</p>
    <form className="custom-block-form remedy-form" onSubmit={add}>
      <h2>Quick log</h2>
      <label htmlFor="remedy-search">Search local catalog<input id="remedy-search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={80} placeholder="Search or enter a custom name"/></label>
      {queryText.length > 0 && <div className="catalog-results" role="group" aria-label="Local catalog matches">
        {matches.map((item) => <button key={item.id} type="button" onClick={() => selectItem(item)}><span>{item.name}</span><Plus size={15}/></button>)}
        {!exactMatch && <button className="custom-name-option" type="button" onClick={useCustomName}>Use custom name: {query.trim()}</button>}
      </div>}
      <p className="remedy-save-hint" aria-live="polite">{!name.trim() ? 'Choose a catalog result or use the custom-name option.' : !form ? 'Choose a form to enable saving.' : 'Ready to save this entry.'}</p>
      {name && <div className="selected-remedy"><strong>{name}</strong><button type="button" aria-label="Clear selected remedy" onClick={clearSelection}><X size={15}/></button></div>}
      {name && <>
        <label htmlFor="remedy-form-select">Form<select id="remedy-form-select" value={form} onChange={(event) => chooseForm(event.target.value as RemedyForm | '')}><option value="">–</option><option value="tablet_capsule">tablet_capsule</option><option value="syrup_liquid">syrup_liquid</option><option value="patch_topical">patch_topical</option><option value="non_stock">non_stock (heat/rest/practice)</option></select></label>
        <fieldset className="remedy-cadence"><legend>Cadence</legend><div className="selection-list">{(['', 'Daily', 'As needed'] as const).map((option) => <button key={option || 'skip'} type="button" aria-pressed={cadence === option} className={`selection-chip compact-chip ${cadence === option ? 'selected' : ''}`} onClick={() => setCadence(option)}>{option || '–'}</button>)}</div></fieldset>
        <RemedyNumberStepper label="Times per day" value={timesPerDay} onChange={setTimesPerDay}/>
        {stock?.form === 'tablet_capsule' && <div className="stock-controls"><RemedyNumberStepper label="Strips/packages" value={stock.packages} onChange={setPackages}/><RemedyNumberStepper label="Units remaining now" value={stock.unitsRemaining} onChange={setUnits}/></div>}
        {stock?.form === 'syrup_liquid' && <div className="stock-controls"><RemedyNumberStepper label="Bottles" value={stock.bottles} onChange={setBottles}/><fieldset className="remedy-cadence"><legend>Remaining level</legend><div className="selection-list">{(['', 'Full', '3/4', 'Half', 'Low'] as const).map((level) => <button key={level || 'skip'} type="button" aria-pressed={stock.remainingLevel === level} className={`selection-chip compact-chip ${stock.remainingLevel === level ? 'selected' : ''}`} onClick={() => setLevel(level)}>{level || '–'}</button>)}</div></fieldset></div>}
        {stock?.form === 'patch_topical' && <div className="stock-controls"><RemedyNumberStepper label="Packs/boxes" value={stock.packages} onChange={setPackages}/><RemedyNumberStepper label="Patches or tubes left now" value={stock.unitsRemaining} onChange={setUnits}/></div>}
        {stock?.form === 'non_stock' && <fieldset className="remedy-cadence"><legend>Readiness</legend><div className="selection-list">{(['', 'Ready', 'Needs prep'] as const).map((status) => <button key={status || 'skip'} type="button" aria-pressed={stock.readiness === status} className={`selection-chip compact-chip ${stock.readiness === status ? 'selected' : ''}`} onClick={() => setReadiness(status)}>{status || '–'}</button>)}</div></fieldset>}
      </>}
      <label htmlFor="remedy-note">Context or details <span className="field-optional">Optional</span><textarea id="remedy-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} placeholder="Optional details, in your own words"/></label>
      <p className="local-disclosure"><Shield size={14}/> No dose is required. Your entry does not imply advice or an outcome.</p>
      <button className="button-primary" type="submit" disabled={!name.trim() || !form || !stock || stock.form !== form}>Save relief entry <Plus size={16}/></button>
    </form>
    <div className="remedy-history"><h2>Your local entries <span>{store.remedies.length}</span></h2>{store.remedies.length ? [...store.remedies].reverse().map((item) => {
      const cadenceSummary = [item.cadence, item.timesPerDay !== null && `${item.timesPerDay}/day`, remedyStockSummary(item)].filter(Boolean).join(' · ')
      return <article key={item.id}>
        <div className="remedy-entry-copy"><div className="remedy-entry-title"><RemedyFormIcon form={item.form}/><strong>{item.name}</strong></div><time>{new Date(item.date).toLocaleString()}</time><span className="remedy-stock-pill">{cadenceSummary || '–'}</span>{item.note && <p>{item.note}</p>}</div>
        <div className="remedy-entry-actions"><button className="text-button" type="button" onClick={() => logUse(item.id)}>Log use</button>{item.lastUseUndo !== undefined && <button className="text-button" type="button" onClick={() => undoUse(item.id)}>Undo</button>}<button className="quiet-icon" aria-label={`Remove ${item.name}`} onClick={() => remove(item.id)}><Trash2 size={15}/></button></div>
      </article>
    }) : <p className="empty-copy">No entries. Add one only when it is useful to you.</p>}</div>
  </section>
}

function downloadText(text: string, filename = 'saha-commons-90-day-summary.txt') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename; anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function cycleSummary(cycle: CycleCheckin) {
  const fields = [
    cycle.startDate && `Start date: ${cycle.startDate}`,
    cycle.activeBleed ? 'Bleeding: in progress' : cycle.endDate && `End date: ${cycle.endDate}`,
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
    cycle.painLevel !== null && `Pain level: ${cycle.painLevel}/5`,
  ].filter((field): field is string => Boolean(field))
  return fields.length ? `  Cycle observations · ${fields.join(' · ')}` : ''
}

export function SummaryStage({ store, update, notice }: Pick<SharedProps, 'store' | 'update' | 'notice'>) {
  const [message, setMessage] = useState('')
  const since = new Date(); since.setDate(since.getDate() - 90)
  const events = useMemo(() => [
    ...store.entries.filter((entry) => new Date(entry.date) >= since).map((entry) => ({ id: entry.id, date: entry.date, label: entry.kind, detail: entry, type: 'check-in' as const })),
    ...store.remedies.filter((item) => new Date(item.date) >= since).map((item) => ({ id: item.id, date: item.date, label: 'Relief entry', detail: item, type: 'remedy' as const })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [store.entries, store.remedies])
  const labelFor = (id: string) => store.blocks.find((block) => block.id === id)?.name ?? store.archivedBlocks.find((block) => block.id === id)?.name ?? 'Earlier block'
  const plainText = events.map((event) => {
    if (store.caregiverView) return `${new Date(event.date).toLocaleString()} · ${event.type === 'check-in' ? 'Check-in recorded' : 'Relief entry recorded'}${event.type === 'check-in' ? ` · ${Object.keys((event.detail as Entry).values).length} topics` : ''}`
    if (event.type === 'remedy') { const item = event.detail as Remedy; return `${new Date(item.date).toLocaleString()} · Relief entry · ${item.name}${item.note ? `\n  ${item.note}` : ''}` }
    const entry = event.detail as Entry
    const values = Object.entries(entry.values).filter(([, value]) => Boolean(value) && value !== 'Skip').map(([id, value]) => `  ${labelFor(id)}: ${value}`).join('\n')
    return `${new Date(entry.date).toLocaleString()} · ${entry.kind}\n${values}${entry.cycle ? `\n${cycleSummary(entry.cycle)}` : ''}${entry.note ? `\n  Note: ${entry.note}` : ''}`
  }).join('\n\n')
  const clinicalNotes = store.caregiverView ? '' : store.blocks.map((block) => block.enrichment?.clinicalNoteForDoctor ? `${block.name}: ${block.enrichment.clinicalNoteForDoctor}` : '').filter(Boolean).join('\n')
  const exportText = `SAHA COMMONS LAB — 90-DAY CARE SUMMARY\nLocal browser demo · user-authored notes · not a diagnosis\nCaregiver abstraction: ${store.caregiverView ? 'on' : 'off'}\n\n${plainText || 'No entries in the last 90 days.'}${clinicalNotes ? `\n\nCLINICAL NOTES FOR REVIEW\n${clinicalNotes}` : ''}`
  const shareOrCopy = async () => {
    if (store.caregiverView && store.sharingPaused) {
      setMessage('Sharing is paused. Review the sharing boundary before preparing a caregiver copy.')
      return
    }
    try {
      if (navigator.share) { await navigator.share({ title: 'Saha Commons · 90-day summary', text: exportText }); setMessage('Opened your device share sheet.') }
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(exportText); setMessage('Summary copied. Paste it wherever you choose.') }
      else { downloadText(exportText); setMessage('Share is not available here; downloaded a text copy instead.') }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
      downloadText(exportText); setMessage('Share was unavailable; downloaded a text copy instead.')
    }
  }
  return <section className="page-content summary-stage">
    <div className="summary-title-row"><div><div className="eyebrow">YOUR NOTES · YOUR WORDS</div><h1 className="page-title">Care summary</h1></div><button className="button-outline" onClick={() => {
      if (store.caregiverView && store.sharingPaused) { setMessage('Sharing is paused. Review the sharing boundary before preparing a caregiver copy.'); return }
      downloadText(exportText)
    }}><ArrowDownToLine size={16}/> Export text</button></div>
    <p className="page-intro">Review this 90-day timeline before sharing. Sharing is always your choice.</p>
    <div className="summary-tools"><label className="toggle-row"><span><strong>Caregiver abstraction</strong><small>Hide raw details in this preview and export</small></span><input type="checkbox" checked={store.caregiverView} onChange={(event) => update((current) => ({ ...current, caregiverView: event.target.checked }))} aria-label="Caregiver abstraction"/></label><div className="summary-actions"><button className="button-outline" onClick={() => window.print()}><Printer size={16}/> Print / save as PDF</button><button className="button-primary" onClick={shareOrCopy}><Share2 size={16}/> Share or copy</button></div><div className="summary-sample-reports" aria-label="Sample report downloads"><a className="report-download-link" href="/demo-exports/demo-caregiver-summary.pdf" download="saha-commons-demo-caregiver-summary.pdf"><span><strong>Caregiver summary</strong><small>Sample PDF · fictional, abstracted support notes</small></span><ArrowDownToLine size={17} aria-hidden="true"/></a><a className="report-download-link" href="/demo-exports/demo-clinician-report.pdf" download="saha-commons-demo-clinician-report.pdf"><span><strong>Clinician report</strong><small>Sample PDF · fictional observations for discussion</small></span><ArrowDownToLine size={17} aria-hidden="true"/></a></div></div>
    <h2 className="timeline-heading">Last 90 days <span>{events.length} {events.length === 1 ? 'entry' : 'entries'}</span></h2>
    {message && <p className="inline-notice" role="status">{message}</p>}
    {events.length ? <div className="timeline">{events.map((event) => <article className="timeline-entry" key={`${event.type}-${event.id}`}><div className="timeline-date"><strong>{new Date(event.date).toLocaleDateString('en', { month: 'short', day: 'numeric' })}</strong><span>{new Date(event.date).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</span></div><div className="timeline-body"><span className="entry-kind">{event.label}</span>{store.caregiverView ? <p>{event.type === 'check-in' ? 'A personal check-in was recorded.' : 'A relief entry was recorded.'}</p> : event.type === 'remedy' ? <><p><strong>{(event.detail as Remedy).name}</strong></p>{(event.detail as Remedy).note && <p>{(event.detail as Remedy).note}</p>}</> : <>{Object.entries((event.detail as Entry).values).filter(([, value]) => Boolean(value) && value !== 'Skip').map(([id, value]) => <p key={id}><strong>{labelFor(id)}</strong> · {value}</p>)}{(event.detail as Entry).cycle && <p>{cycleSummary((event.detail as Entry).cycle!)}</p>}{(event.detail as Entry).note && <p className="entry-note">“{(event.detail as Entry).note}”</p>}</>}</div></article>)}</div> : <div className="empty-state"><h3>No entries in this 90-day window.</h3><p>You can start a check-in or leave this empty.</p></div>}
    <DataExportPanel store={store}/>
    <p className="local-disclosure"><Shield size={14}/> Nothing is sent to a service by this prototype. Export downloads are user-initiated and lab feedback is excluded.</p>
  </section>
}

function DataExportPanel({ store }: { store: Store }) {
  const [range, setRange] = useState<ExportRange>('90-days')
  const [reviewed, setReviewed] = useState(false)
  const [message, setMessage] = useState('')
  const dataset = useMemo(() => buildExportDataset(store, range), [store, range])
  const approvedCues = getApprovedCareCues(store)
  const caregiverEnabled = !store.sharingPaused && store.caregiverView && approvedCues.length > 0
  useEffect(() => { setReviewed(false); setMessage('') }, [store, range])
  const runExport = (action: () => void | Promise<void>) => {
    setMessage('')
    void (async () => {
      try {
        await action()
        setMessage('Export prepared. It was downloaded to this device; nothing was sent.')
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'The export could not be prepared.')
      }
    })()
  }
  const downloadJson = () => downloadTextFile(
    filenameForRange('full-export', range, 'json'),
    buildJsonExport(store, dataset),
    'application/json',
  )
  const downloadCsv = (table: 'check-ins' | 'cycles' | 'relief') => downloadTextFile(
    filenameForRange(table, range, 'csv'),
    buildCsv(table, dataset),
    'text/csv',
  )
  const caregiverStatus = store.sharingPaused
    ? 'Pause all sharing is on. Turn it off before exporting caregiver cues.'
    : !store.caregiverView
      ? 'Turn on Caregiver abstraction above before exporting caregiver cues.'
      : !approvedCues.length
        ? 'No blocks are explicitly marked Care Cue or Shared with a translated cue or action prompt.'
        : 'Only explicitly approved care cues will be included; no logs or clinician notes.'

  return <section className="data-export-panel" aria-labelledby="data-export-heading">
    <div className="eyebrow">LOCAL EXPORTS · REVIEW BEFORE DOWNLOADING</div>
    <h2 id="data-export-heading">Prepare a data export</h2>
    <p className="export-intro">Choose the record window, inspect the included items, then download a local copy. Lab feedback is kept separate and excluded.</p>
    <label className="export-range-label" htmlFor="export-range">Records to include
      <select id="export-range" value={range} onChange={(event) => { setRange(event.target.value as ExportRange); setReviewed(false); setMessage('') }}>
        <option value="last-cycle">Last logged cycle</option>
        <option value="90-days">Rolling 90 days</option>
        <option value="all-records">All records</option>
      </select>
    </label>
    <div className="export-preview" aria-live="polite">
      <strong>Selected: {rangeLabel(range)}</strong>
      <p>{dataset.cycles.length} cycle episodes · {dataset.entries.length} check-ins · {dataset.remedies.length} relief entries</p>
      {range === 'last-cycle' && !dataset.cycles.length && <p>No cycle episode has been logged yet; this selection has no cycle-linked records.</p>}
      <details className="export-review-details">
        <summary>Review records included before export</summary>
        <div className="export-review-list">
          {dataset.cycles.map((cycle) => <article key={cycle.id}><strong>Cycle · {cycle.startDate || 'Start date not recorded'}</strong><p>{cycle.endDate ? `End ${cycle.endDate}` : cycle.activeBleed ? 'Bleeding active' : 'End date not recorded'}</p></article>)}
          {dataset.entries.map((entry) => <article key={entry.id}><strong>{new Date(entry.date).toLocaleString()} · {entry.kind}</strong><p>{Object.entries(entry.values).filter(([, value]) => Boolean(value) && value !== 'Skip').map(([id, value]) => `${store.blocks.find((block) => block.id === id)?.name ?? store.archivedBlocks.find((block) => block.id === id)?.name ?? 'Earlier block'}: ${value}`).join(' · ') || 'No block values'}</p>{entry.cycle && <p>{cycleSummary(entry.cycle).trim()}</p>}{entry.note && <p>Note: {entry.note}</p>}</article>)}
          {dataset.remedies.map((remedy) => <article key={remedy.id}><strong>{new Date(remedy.date).toLocaleString()} · Relief · {remedy.name}</strong>{remedy.note && <p>Note: {remedy.note}</p>}{remedy.stock && <p>Stock: {JSON.stringify(remedy.stock)}</p>}</article>)}
          {!dataset.cycles.length && !dataset.entries.length && !dataset.remedies.length && <p>No records in this selection.</p>}
        </div>
      </details>
      <details className="export-review-details">
        <summary>Review profile and block settings in full JSON</summary>
        <div className="export-review-list">
          <article><strong>Profile</strong><p>{store.demoProfile ? `${store.demoProfile.pseudonym || 'No pseudonym'} · ${store.demoProfile.email || 'No demo email ID'}` : 'No demo profile'}</p></article>
          <article><strong>Context and preferences</strong><p>{JSON.stringify({ complaints: store.complaints, lifecycle: store.lifecycle, contextProfile: store.contextProfile, emergencyPhone: store.emergencyPhone, cycleTrackingEnabled: store.cycleTrackingEnabled })}</p></article>
          {[...store.blocks, ...store.archivedBlocks].map((block) => <article key={block.id}><strong>{block.name} · {block.visibility}</strong><p>{block.enrichment?.onboardingRationale || 'No onboarding rationale'}</p>{block.enrichment?.clinicalNoteForDoctor && <p>Clinician note: {block.enrichment.clinicalNoteForDoctor}</p>}</article>)}
          <p>Lab feedback is excluded from this export and remains separate in Lab feedback.</p>
        </div>
      </details>
      <details className="export-review-details">
        <summary>Review clinician notes in the clinician PDF</summary>
        <div className="export-review-list">
          {[...store.blocks, ...store.archivedBlocks].filter((block) => block.enrichment?.clinicalNoteForDoctor.trim()).map((block) => <article key={block.id}><strong>{block.name}</strong><p>{block.enrichment?.clinicalNoteForDoctor}</p></article>)}
          {![...store.blocks, ...store.archivedBlocks].some((block) => block.enrichment?.clinicalNoteForDoctor.trim()) && <p>No clinician notes are saved.</p>}
        </div>
      </details>
      <details className="export-review-details">
        <summary>Review approved cues in the caregiver PDF</summary>
        <div className="export-review-list">
          {approvedCues.map((cue) => <article key={cue.blockName}><strong>{cue.blockName}</strong>{cue.cue && <p>Translated cue: {cue.cue}</p>}{cue.action && <p>Helpful action: {cue.action}</p>}</article>)}
          {!approvedCues.length && <p>No approved caregiver cues are available.</p>}
        </div>
      </details>
    </div>
    <label className="export-review-confirm"><input type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)}/> I reviewed the selected records and want to download them.</label>
    <div className="export-action-group"><strong>Health data</strong><div className="export-action-buttons">
      <button className="button-outline" type="button" disabled={!reviewed} onClick={() => runExport(downloadJson)}>Full JSON</button>
      <button className="button-outline" type="button" disabled={!reviewed} onClick={() => runExport(() => downloadCsv('check-ins'))}>Check-ins CSV</button>
      <button className="button-outline" type="button" disabled={!reviewed} onClick={() => runExport(() => downloadCsv('cycles'))}>Cycles CSV</button>
      <button className="button-outline" type="button" disabled={!reviewed} onClick={() => runExport(() => downloadCsv('relief'))}>Relief CSV</button>
      <button className="button-primary" type="button" disabled={!reviewed} onClick={() => runExport(() => downloadClinicianPdf(store, dataset, filenameForRange('clinician-report', range, 'pdf')))}>Clinician PDF</button>
    </div></div>
    <div className="export-action-group"><strong>Caregiver PDF</strong><p>{caregiverStatus} This report is not filtered by date; it contains approved support cues only.</p><button className="button-outline" type="button" disabled={!reviewed || !caregiverEnabled} onClick={() => runExport(() => downloadCaregiverPdf(store, 'saha-caregiver-support-cues.pdf'))}>Caregiver PDF · approved cues only</button></div>
    {message && <p className="inline-notice" role="status">{message}</p>}
    <p className="local-disclosure"><Shield size={14}/> Dexie stores these records in this browser only. Downloads are not encrypted; use a device you control.</p>
  </section>
}

export function FeedbackStage({ store, update }: Pick<SharedProps, 'store' | 'update'>) {
  const [message, setMessage] = useState('')
  const exportFeedback = `SAHA COMMONS LAB — TEST FEEDBACK\nDate: ${new Date().toLocaleString()}\n\n${store.labFeedback.trim()}\n`
  const copyFeedback = async () => {
    try {
      await navigator.clipboard.writeText(exportFeedback)
      setMessage('Feedback copied. Share it with the lab team when ready.')
    } catch {
      setMessage('Clipboard unavailable. Download the feedback file instead.')
    }
  }
  return <section className="stage-panel"><div className="stage-kicker">STAGE 8 · OPTIONAL · OFF BY DEFAULT</div><h1 className="page-title">Lab feedback</h1><p className="page-intro">Feedback is separate from care logs. It stays in this browser until you choose to copy or download it; nothing is automatically transmitted.</p><label className="toggle-row feedback-toggle"><span><strong>Opt in to local feedback notes</strong><small>No analytics, automatic reporting, or health-log attachment</small></span><input type="checkbox" checked={store.labFeedbackEnabled} onChange={(event) => update((current) => ({ ...current, labFeedbackEnabled: event.target.checked, labFeedback: event.target.checked ? current.labFeedback : '' }))} aria-label="Opt in to local lab feedback"/></label>{store.labFeedbackEnabled ? <><label className="feedback-field" htmlFor="lab-feedback">What would you like the lab team to know?<textarea id="lab-feedback" value={store.labFeedback} onChange={(event) => { setMessage(''); update((current) => ({ ...current, labFeedback: event.target.value.slice(0, 1000) })) }} maxLength={1000} placeholder="Avoid adding personal health information. This note stays on this device."/><small>{store.labFeedback.length}/1000 · saved locally</small></label><div className="feedback-export-actions"><button className="button-outline" type="button" disabled={!store.labFeedback.trim()} onClick={copyFeedback}><Copy size={15}/> Copy feedback</button><button className="button-outline" type="button" disabled={!store.labFeedback.trim()} onClick={() => { downloadText(exportFeedback, 'saha-commons-lab-feedback.txt'); setMessage('Feedback file downloaded. Share it with the lab team when ready.') }}><ArrowDownToLine size={15}/> Download feedback</button></div>{message && <p className="inline-notice" role="status">{message}</p>}<p className="local-disclosure"><Shield size={14}/> The export contains only this feedback note, not your care logs. You choose how to send it.</p></> : <div className="feedback-off"><Shield size={17}/><span>Feedback capture is off. Nothing is collected.</span></div>}</section>
}

export function SettingsStage({ store, update, reset }: { store: Store; update: SharedProps['update']; reset: () => void }) {
  const exportDemoData = () => {
    const files = [
      ['/demo-exports/demo-data-export.pdf', 'saha-commons-demo-data-export.pdf'],
      ['/demo-exports/demo-dexie-v2.json', 'saha-commons-demo-dexie-v2.json'],
    ]
    for (const [href, filename] of files) {
      const link = document.createElement('a')
      link.href = href
      link.download = filename
      document.body.append(link)
      link.click()
      link.remove()
    }
  }
  return <section className="page-content"><div className="eyebrow">YOUR SPACE, YOUR CHOICES</div><h1 className="page-title">Privacy & settings</h1><p className="page-intro">A local-only browser prototype, not an account or secure vault.</p><div className="privacy-card"><div className="privacy-icon"><Shield size={20}/></div><div><h2>Local Demo (Browser)</h2><p>Your notes stay in this browser. There is no account, sync, encryption, or backend. Anyone using this profile may see them.</p><details className="settings-info-details"><summary>About migration and deletion</summary><p>The previous localStorage copy is left unchanged during migration. “Delete local prototype data” clears IndexedDB and removes that copy when browser permissions allow.</p></details></div></div>
    <label className="toggle-row"><span><strong>Reading comfort</strong><small>More letter spacing and line height</small></span><input type="checkbox" checked={store.dyslexia} onChange={(event) => update((current) => ({ ...current, dyslexia: !current.dyslexia }))} aria-label="Reading comfort"/></label>
    <label className="toggle-row"><span><strong>Dark theme</strong><small>Lower brightness for night-time or flare-state logging</small></span><input type="checkbox" checked={store.theme === 'dark'} onChange={(event) => update((current) => ({ ...current, theme: event.target.checked ? 'dark' : 'light' }))} aria-label="Dark theme"/></label>
    <CycleTrackingSwitch enabled={store.cycleTrackingEnabled} onChange={(enabled) => update((current) => ({ ...current, cycleTrackingEnabled: enabled }))}/>
    <section className="settings-section emergency-settings"><h2>Emergency number <span className="field-optional">Optional</span></h2><label className="emergency-number-field" htmlFor="settings-emergency-phone">Saved only in this browser<input id="settings-emergency-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={32} value={store.emergencyPhone} onChange={(event) => update((current) => ({ ...current, emergencyPhone: event.target.value.slice(0, 32) }))} placeholder="Phone number (optional)"/></label><p className="local-disclosure"><Shield size={14}/> Local Demo (Browser) · the SOS button opens your device dialer; no call is placed automatically.</p></section>
    <section className="settings-section report-downloads" aria-labelledby="export-data-heading"><h2 id="export-data-heading">Export Data</h2><p className="report-download-note">Download the fictional demo report PDF and a JSON snapshot structured for the app’s Dexie schema (version 2). These files are separate from your local records.</p><button className="button-outline" type="button" onClick={exportDemoData}><ArrowDownToLine size={16}/> Export demo data</button></section>
    <button className="button-danger data-reset" onClick={reset}><Trash2 size={16}/> Delete local prototype data</button></section>
}
