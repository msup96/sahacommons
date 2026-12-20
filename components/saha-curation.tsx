'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronDown, Plus, RotateCcw, Shield, Trash2, X } from 'lucide-react'
import { Block, BlockTemplate, CommonsIdea, contextStamps, InputPrimitive, Store, Visibility, coreBlocks, starterCatalog, suggestedBlocks, templateFor } from './saha-store'

type CurationProps = { store: Store; update: (change: (current: Store) => Store) => void; notice: (message: string) => void }
type Draft = { name: string; prompt: string; input: InputPrimitive; answers: string; translatedCue: string; respectPauseSharing: boolean; visibility: Visibility; onboardingRationale: string; actionPrompt: string; educationalNote: string; clinicalNoteForDoctor: string }

const complaintOptions = [
  'Dysmenorrhea',
  'Heavy menstrual bleeding (HMB)',
  'PCOS / irregular or absent cycles',
  'PMDD / mood shifts',
  'Endometriosis',
]
const lifecycleOptions = ['Not specified', 'Perimenopause', 'Menopause', 'Another context']
const visibilityOptions: { value: Visibility; label: string; detail: string }[] = [
  { value: 'private', label: 'Private', detail: 'Keep the block for you' },
  { value: 'care-cue', label: 'Translated cue', detail: 'Use an abstract cue in caregiver view' },
  { value: 'shared', label: 'Shared intent', detail: 'Intent only · sharing stays paused' },
]
const inputOptions: { value: InputPrimitive; label: string; detail: string }[] = [
  { value: 'scale_1_5', label: 'Scale · 1–5', detail: 'A neutral numbered scale' },
  { value: 'toggle', label: 'Toggle', detail: 'Noted or not noted' },
  { value: 'counter', label: 'Counter', detail: 'A simple count' },
  { value: 'tags', label: 'Tags', detail: 'Choose any words that fit' },
  { value: 'short_note', label: 'Short note', detail: 'A brief note in your words' },
]
const demoQueue: CommonsIdea[] = [
  { id: 'demo-rest', title: 'Rest & pacing notes', votes: 18, createdAt: 'Local demo' },
  { id: 'demo-appointment', title: 'Appointment questions', votes: 27, createdAt: 'Local demo' },
  { id: 'demo-sensory', title: 'Sensory needs & surroundings', votes: 12, createdAt: 'Local demo' },
]

function emptyDraft(): Draft {
  return { name: '', prompt: '', input: 'tags', answers: 'Present, A little, A lot, Skip', translatedCue: '', respectPauseSharing: true, visibility: 'private', onboardingRationale: '', actionPrompt: '', educationalNote: '', clinicalNoteForDoctor: '' }
}

function titleOnlyScrub(value: string) {
  return value
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ' ')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, ' ')
    .replace(/\b(?:i|me|my|mine|we|our|medication|medications|meds?|pill|pills|dose|dosage|supplement|prescription|prescribed|taking|took|notes?|note|diagnosed|diagnosis)\b/gi, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 56)
}

function seededVotes(title: string) {
  let seed = 2166136261
  for (const char of title.toLowerCase()) {
    seed ^= char.charCodeAt(0)
    seed = Math.imul(seed, 16777619)
  }
  return 4 + (seed >>> 0) % 29
}

function blockTemplateFromDraft(draft: Draft): BlockTemplate {
  return {
    name: draft.name.trim(),
    prompt: draft.prompt.trim() || `What would you like to notice about ${draft.name.trim().toLowerCase()}?`,
    input: draft.input,
    answers: draft.input === 'tags' ? draft.answers.split(',').map((answer) => answer.trim()).filter(Boolean).slice(0, 12) : [],
    translatedCue: draft.translatedCue.trim(),
    respectPauseSharing: draft.respectPauseSharing,
  }
}

export function CurationStage({ store, update, notice }: CurationProps) {
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [ideaTitle, setIdeaTitle] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const proposals = suggestedBlocks(store.complaints, store.lifecycle)
  const customIdeas = store.commonsIdeas
  const queue = [...demoQueue, ...customIdeas]
  const changeDraft = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }))

  const toggleComplaint = (complaint: string) => update((current) => ({
    ...current,
    complaints: current.complaints.includes(complaint) ? current.complaints.filter((item) => item !== complaint) : [...current.complaints, complaint],
  }))

  const reorder = (id: string, direction: -1 | 1) => update((current) => {
    const blocks = [...current.blocks]
    const from = blocks.findIndex((block) => block.id === id)
    const to = from + direction
    if (from < 0 || to < 0 || to >= blocks.length) return current
    ;[blocks[from], blocks[to]] = [blocks[to], blocks[from]]
    return { ...current, blocks }
  })

  const beginEdit = (block: Block) => {
    setEditingId(block.id)
    setDraft({
      name: block.name,
      prompt: block.prompt,
      input: block.input,
      answers: block.answers.join(', '),
      translatedCue: block.translatedCue,
      respectPauseSharing: block.respectPauseSharing,
      visibility: block.visibility,
      onboardingRationale: block.enrichment?.onboardingRationale ?? '',
      actionPrompt: block.translationRule?.actionPrompt ?? '',
      educationalNote: block.translationRule?.educationalNote ?? '',
      clinicalNoteForDoctor: block.enrichment?.clinicalNoteForDoctor ?? '',
    })
  }

  const cancelEdit = () => { setEditingId(null); setDraft(emptyDraft()) }

  const saveBlock = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const template = blockTemplateFromDraft(draft)
    if (!template.name) return
    if (editingId) {
      update((current) => ({ ...current, blocks: current.blocks.map((block) => block.id === editingId ? { ...block, ...template, visibility: draft.visibility, enrichment: { ...block.enrichment!, onboardingRationale: draft.onboardingRationale, recommendedTags: block.enrichment?.recommendedTags ?? [], clinicalNoteForDoctor: draft.clinicalNoteForDoctor, isBaselineVerified: false }, translationRule: { actionPrompt: draft.actionPrompt, educationalNote: draft.educationalNote } } : block) }))
      notice('Block updated. Earlier check-ins remain attached to it.')
    } else {
      const block: Block = { ...template, id: `custom-${crypto.randomUUID()}`, origin: 'custom', visibility: draft.visibility, spaceVisible: true, collapsed: false, template: null }
      update((current) => ({ ...current, blocks: [...current.blocks, block] }))
      notice('Your block was added to this local prototype.')
    }
    cancelEdit()
  }

  const archiveBlock = (block: Block) => {
    if (block.origin === 'core') return
    update((current) => ({ ...current, blocks: current.blocks.filter((item) => item.id !== block.id), archivedBlocks: [block, ...current.archivedBlocks.filter((item) => item.id !== block.id)] }))
    notice('Block archived. Its earlier check-ins are preserved.')
  }

  const restoreBlock = (block: Block) => update((current) => ({
    ...current,
    archivedBlocks: current.archivedBlocks.filter((item) => item.id !== block.id),
    blocks: [...current.blocks, { ...block, spaceVisible: true }],
  }))

  const permanentlyDelete = (block: Block) => {
    update((current) => ({
      ...current,
      archivedBlocks: current.archivedBlocks.filter((item) => item.id !== block.id),
      entries: current.entries.map((entry) => {
        const values = { ...entry.values }
        delete values[block.id]
        return { ...entry, values }
      }),
    }))
    setDeleteId(null)
    notice('Archived block and its recorded values were permanently deleted from this browser.')
  }

  const toggleSuggestion = (proposal: Block) => {
    const active = store.blocks.find((block) => block.id === proposal.id)
    if (active) { archiveBlock(active); return }
    const archived = store.archivedBlocks.find((block) => block.id === proposal.id)
    update((current) => ({
      ...current,
      archivedBlocks: current.archivedBlocks.filter((block) => block.id !== proposal.id),
      blocks: [...current.blocks, archived ? { ...archived, spaceVisible: true } : { ...proposal, template: templateFor(proposal) }],
    }))
  }

  const resetSuggested = () => update((current) => {
    const removed = current.blocks.filter((block) => block.origin === 'suggested')
    return { ...current, blocks: current.blocks.filter((block) => block.origin !== 'suggested'), archivedBlocks: [...removed, ...current.archivedBlocks] }
  })

  const revertToTemplate = (block: Block) => {
    const base = block.template ?? (block.origin === 'core' ? coreBlocks.find((item) => item.id === block.id) : undefined)
    if (!base) return
    update((current) => ({ ...current, blocks: current.blocks.map((item) => item.id === block.id ? { ...item, ...base, template: block.template } : item) }))
    setEditingId(null)
    setDraft(emptyDraft())
    notice('Block restored to its template. Earlier check-ins remain intact.')
  }

  const submitIdea = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = titleOnlyScrub(ideaTitle)
    if (title.length < 3) { notice('Add a general block title only. Personal details and medication terms are removed.'); return }
    const idea: CommonsIdea = { id: `idea-${crypto.randomUUID()}`, title, votes: seededVotes(title), createdAt: 'Local demo' }
    update((current) => ({ ...current, commonsIdeas: [...current.commonsIdeas, idea] }))
    setIdeaTitle('')
    notice('Idea added to the simulated local queue. Nothing was sent.')
  }

  const forkIdea = (idea: CommonsIdea) => {
    const title = titleOnlyScrub(idea.title) || 'Untitled block idea'
    const block: Block = {
      id: `custom-${crypto.randomUUID()}`,
      name: title,
      prompt: `What would you like to notice about ${title.toLowerCase()}?`,
      input: 'tags',
      answers: ['Noted', 'A change', 'Skip'],
      translatedCue: '',
      respectPauseSharing: true,
      origin: 'custom',
      visibility: 'private',
      spaceVisible: true,
      collapsed: false,
      template: null,
    }
    update((current) => ({ ...current, blocks: [...current.blocks, block] }))
    notice('An editable local copy was added to My Blocks.')
  }

  return <section className="stage-panel curation-stage">
    <div className="stage-kicker">STAGE 3 · LOCAL BLOCK CURATION</div>
    <h1 className="page-title">Choose your care blocks.</h1>
    <p className="page-intro">Keep the universal core, opt into only the prompts that help, and repair any block without losing its history.</p>

    <section className="curation-group" aria-labelledby="universal-heading">
      <h2 id="universal-heading">Universal core <span>Always in your model · 4 blocks</span></h2>
      <p className="empty-copy">Core blocks cannot be archived. You can rename, reorder, or hide them from Space while their history stays available.</p>
    </section>

    <section className="curation-group" aria-labelledby="recommend-heading">
      <h2 id="recommend-heading">Context for recommendations <span>Optional · self-described</span></h2>
      <p className="empty-copy">Choosing a chip only highlights starter blocks below. Nothing is added automatically.</p>
      <div className="selection-list">{complaintOptions.map((option) => <button key={option} type="button" aria-pressed={store.complaints.includes(option)} className={`selection-chip ${store.complaints.includes(option) ? 'selected' : ''}`} onClick={() => toggleComplaint(option)}><span>{option}</span>{store.complaints.includes(option) && <Check size={16}/>}</button>)}</div>
      <fieldset className="stage-fieldset lifecycle-fieldset"><legend>Lifecycle context <span className="field-optional">Optional</span></legend><div className="selection-list">{lifecycleOptions.map((option) => <button key={option} type="button" aria-pressed={store.lifecycle === option} className={`selection-chip ${store.lifecycle === option ? 'selected' : ''}`} onClick={() => update((current) => ({ ...current, lifecycle: current.lifecycle === option ? '' : option }))}><span>{option}</span>{store.lifecycle === option && <Check size={16}/>}</button>)}</div></fieldset>
      <div className="context-profile-summary" aria-label="Optional context profile">
        {[...store.contextProfile.dayShapes, ...store.contextProfile.loadTexture, store.contextProfile.preferences.flareLogging, store.contextProfile.preferences.reviewLens].filter(Boolean).slice(0, 4).map((stamp) => <span className="context-chip" key={stamp}>{stamp}</span>)}
        {!store.contextProfile.dayShapes.length && !store.contextProfile.loadTexture.length && !store.contextProfile.preferences.flareLogging && !store.contextProfile.preferences.reviewLens && <span className="empty-copy">No optional context selected.</span>}
      </div>
    </section>

    <section className="curation-group" aria-labelledby="suggestions-heading">
      <div className="curation-heading-row"><h2 id="suggestions-heading">Suggested starter blocks <span>{proposals.filter((block) => store.blocks.some((item) => item.id === block.id)).length} of {proposals.length} added</span></h2>{store.blocks.some((block) => block.origin === 'suggested') && <button className="text-button" type="button" onClick={resetSuggested}>Reset suggested</button>}</div>
      {proposals.length ? <div className="suggestion-list">{proposals.map((block) => {
        const added = store.blocks.some((item) => item.id === block.id)
        const reason = block.id === 'suggested-transition' ? store.lifecycle : store.complaints.join(' · ')
        return <button key={block.id} type="button" className="curation-row suggestion-row" aria-pressed={added} onClick={() => toggleSuggestion(block)}><span className="suggestion-check">{added && <Check size={15}/>}</span><span className="suggestion-copy"><strong>{block.name}</strong><small>{block.prompt}</small><small className="suggestion-reason">Recommended from your selected context · {reason}</small></span><span className="suggestion-action">{added ? 'Archive' : 'Add'}</span></button>
      })}</div> : <p className="empty-copy">Choose any context chip to see relevant local starter blocks. Your four core blocks remain available either way.</p>}
    </section>

    <details className="curation-group curation-collapsible" aria-labelledby="catalog-heading">
      <summary className="curation-collapse-summary">
        <span className="curation-collapse-title"><span id="catalog-heading" role="heading" aria-level={2}>Starter block catalog</span><span className="curation-collapse-count">{starterCatalog().length} editable templates</span></span>
        <ChevronDown className="curation-collapse-icon" size={18} aria-hidden="true"/>
      </summary>
      <div className="curation-collapse-content">
        <p className="empty-copy">Browse the whole collection, not just context-based recommendations. Add only what feels useful; every block starts private and can be changed or archived later.</p>
        <div className="suggestion-list">{starterCatalog().map((block) => {
          const active = store.blocks.some((item) => item.id === block.id)
          const archived = store.archivedBlocks.some((item) => item.id === block.id)
          return <button key={block.id} type="button" className="curation-row suggestion-row" aria-pressed={active} onClick={() => toggleSuggestion(block)}><span className="suggestion-check">{active && <Check size={15}/>}</span><span className="suggestion-copy"><strong>{block.name}</strong><small>{block.prompt}</small><small className="suggestion-reason">{block.input.replaceAll('_', ' ')} · optional · private by default</small></span><span className="suggestion-action">{active ? 'Archive' : archived ? 'Restore' : 'Add'}</span></button>
        })}</div>
      </div>
    </details>

    <details className="curation-group curation-collapsible" aria-labelledby="my-blocks-heading">
      <summary className="curation-collapse-summary">
        <span className="curation-collapse-title"><span id="my-blocks-heading" role="heading" aria-level={2}>My Blocks</span><span className="curation-collapse-count">{store.blocks.length} active</span></span>
        <ChevronDown className="curation-collapse-icon" size={18} aria-hidden="true"/>
      </summary>
      <div className="curation-collapse-content">
        <p className="empty-copy">Use the arrow buttons to set the order shown in Space.</p>
        <div className="my-block-list">{store.blocks.map((block, index) => <article className="curation-row managed-block" key={block.id}>
        <div className="managed-block-copy"><strong>{block.name}</strong><small>{block.origin === 'core' ? 'Universal core' : block.origin === 'suggested' ? 'Optional starter' : 'Your editable block'} · {block.input.replaceAll('_', ' ')} · {block.visibility === 'care-cue' ? 'Translated cue' : block.visibility === 'shared' ? 'Shared intent · paused' : 'Private'}</small>{contextStamps(store.contextProfile, block).length > 0 && <div className="context-stamps">{contextStamps(store.contextProfile, block).map((stamp) => <span className="context-chip" key={stamp}>{stamp}</span>)}</div>}</div>
        <div className="reorder-actions"><button className="quiet-icon" type="button" aria-label={`Move ${block.name} up`} disabled={index === 0} onClick={() => reorder(block.id, -1)}><ArrowUp size={16}/></button><button className="quiet-icon" type="button" aria-label={`Move ${block.name} down`} disabled={index === store.blocks.length - 1} onClick={() => reorder(block.id, 1)}><ArrowDown size={16}/></button></div>
        <div className="managed-actions"><button className="text-button" type="button" onClick={() => editingId === block.id ? cancelEdit() : beginEdit(block)}>{editingId === block.id ? 'Close editor' : 'Edit'}</button><button className="text-button" type="button" onClick={() => update((current) => ({ ...current, blocks: current.blocks.map((item) => item.id === block.id ? { ...item, spaceVisible: !item.spaceVisible } : item) }))}>{block.spaceVisible ? 'Hide in Space' : 'Show in Space'}</button>{block.origin !== 'core' && <button className="quiet-icon archive-action" type="button" aria-label={`Archive ${block.name}`} onClick={() => archiveBlock(block)}><X size={16}/></button>}</div>
        {editingId === block.id && <form className="block-editor" onSubmit={saveBlock}>
          <div className="editor-title"><strong>Right-to-repair editor</strong><span>Changes keep historical check-ins linked.</span></div>
          <label>Block name<input value={draft.name} maxLength={64} onChange={(event) => changeDraft('name', event.target.value)}/></label>
          <label>Prompt<textarea value={draft.prompt} maxLength={180} onChange={(event) => changeDraft('prompt', event.target.value)} placeholder="A short, optional prompt"/></label>
          <label>Input style<select value={draft.input} onChange={(event) => changeDraft('input', event.target.value as InputPrimitive)}>{inputOptions.map((option) => <option key={option.value} value={option.value}>{option.label} — {option.detail}</option>)}</select></label>
          {draft.input === 'tags' && <label>Choice words, separated by commas<input value={draft.answers} onChange={(event) => changeDraft('answers', event.target.value)} maxLength={240}/></label>}
          <label>Default caregiver translated cue <span className="field-optional">Optional</span><input value={draft.translatedCue} maxLength={180} onChange={(event) => changeDraft('translatedCue', event.target.value)} placeholder="A short, abstract support cue"/></label>
          <label>Why this block<input value={draft.onboardingRationale} maxLength={180} onChange={(event) => changeDraft('onboardingRationale', event.target.value)} placeholder="A short onboarding rationale"/></label>
          <div className="recommended-tags"><span className="field-optional">Recommended tags</span><div>{(block.enrichment?.recommendedTags ?? []).map((tag) => <button key={tag} type="button" className="selection-chip compact-chip" onClick={() => changeDraft('onboardingRationale', draft.onboardingRationale ? `${draft.onboardingRationale} ${tag}` : tag)}>+ {tag}</button>)}</div></div>
          <label>Caregiver action prompt<input value={draft.actionPrompt} maxLength={180} onChange={(event) => changeDraft('actionPrompt', event.target.value)} placeholder="A specific, pre-agreed next action"/></label>
          <label>Why this helps<input value={draft.educationalNote} maxLength={220} onChange={(event) => changeDraft('educationalNote', event.target.value)} placeholder="Brief plain-language explanation"/></label>
          <label>Clinical note for doctor <span className="field-optional">Included in 90-day export preview</span><textarea value={draft.clinicalNoteForDoctor} maxLength={300} onChange={(event) => changeDraft('clinicalNoteForDoctor', event.target.value)} placeholder="Optional context to review with a clinician"/></label>
          <label className="editor-toggle"><input type="checkbox" checked={draft.respectPauseSharing} onChange={(event) => changeDraft('respectPauseSharing', event.target.checked)}/><span>Respect the global pause-sharing setting</span></label>
          <label>Visibility preference<select value={draft.visibility} onChange={(event) => changeDraft('visibility', event.target.value as Visibility)}>{visibilityOptions.map((option) => <option key={option.value} value={option.value}>{option.label} — {option.detail}</option>)}</select></label>
          <div className="editor-actions"><button className="button-primary" type="submit" disabled={!draft.name.trim()}>Save block</button>{(block.template || block.origin === 'core') && <button className="text-button" type="button" onClick={() => revertToTemplate(block)}><RotateCcw size={14}/> Revert to template</button>}<button className="text-button" type="button" onClick={cancelEdit}>Cancel</button></div>
        </form>}
        </article>)}</div>
      </div>
    </details>

    <form className="custom-block-form" onSubmit={saveBlock}>
      <h2><Plus size={17}/>{editingId ? 'Edit selected block' : 'Create a custom block'}</h2>
      {!editingId && <><label htmlFor="custom-block-name">Block name<input id="custom-block-name" value={draft.name} onChange={(event) => changeDraft('name', event.target.value)} maxLength={64} placeholder="e.g. Sleep & rest"/></label><label htmlFor="custom-block-prompt">Prompt <span className="field-optional">Optional</span><textarea id="custom-block-prompt" value={draft.prompt} onChange={(event) => changeDraft('prompt', event.target.value)} maxLength={180} placeholder="What would you like to notice?"/></label><label htmlFor="custom-block-input">Input style<select id="custom-block-input" value={draft.input} onChange={(event) => changeDraft('input', event.target.value as InputPrimitive)}>{inputOptions.map((option) => <option key={option.value} value={option.value}>{option.label} — {option.detail}</option>)}</select></label>{draft.input === 'tags' && <label htmlFor="custom-block-answers">Choice words, separated by commas<input id="custom-block-answers" value={draft.answers} onChange={(event) => changeDraft('answers', event.target.value)} maxLength={240}/></label>}<label htmlFor="custom-block-cue">Default caregiver translated cue <span className="field-optional">Optional</span><input id="custom-block-cue" value={draft.translatedCue} onChange={(event) => changeDraft('translatedCue', event.target.value)} maxLength={180} placeholder="A short, abstract support cue"/></label><label className="editor-toggle"><input type="checkbox" checked={draft.respectPauseSharing} onChange={(event) => changeDraft('respectPauseSharing', event.target.checked)}/><span>Respect the global pause-sharing setting</span></label><fieldset><legend>Visibility preference</legend><div className="visibility-options">{visibilityOptions.map((option) => <label key={option.value} className={draft.visibility === option.value ? 'selected' : ''}><input type="radio" name="visibility" value={option.value} checked={draft.visibility === option.value} onChange={() => changeDraft('visibility', option.value)}/><span><strong>{option.label}</strong><small>{option.detail}</small></span></label>)}</div></fieldset><button className="button-primary" type="submit" disabled={!draft.name.trim()}>Add my block <Plus size={16}/></button></>}
      {editingId && <p className="empty-copy">The selected block is open for editing above. Use its Save block button to keep your changes.</p>}
      <p className="local-disclosure"><Shield size={14}/> Local display preferences only. No sharing or translation service is connected.</p>
    </form>

    <details className="archive-panel"><summary><ChevronDown size={16}/> Archived blocks <span>{store.archivedBlocks.length} · history retained</span></summary>{store.archivedBlocks.length ? store.archivedBlocks.map((block) => <article className="archived-row" key={block.id}><span><strong>{block.name}</strong><small>{block.origin === 'suggested' ? 'Starter block' : 'Custom block'} · prior values retained</small></span><button className="button-outline" type="button" onClick={() => restoreBlock(block)}>Restore</button><details className="permanent-delete"><summary>Permanent delete</summary>{deleteId === block.id ? <div className="delete-confirm"><p>This removes this block and its saved values from this browser.</p><button className="button-danger" type="button" onClick={() => permanentlyDelete(block)}><Trash2 size={14}/> Confirm delete</button><button className="text-button" type="button" onClick={() => setDeleteId(null)}>Cancel</button></div> : <button className="text-button" type="button" onClick={() => setDeleteId(block.id)}>Continue to confirmation</button>}</details></article>) : <p className="empty-copy">Archived blocks appear here with their check-in history intact.</p>}</details>

    <section className="sharing-control" aria-label="Sharing preference"><div><strong>Global pause-sharing</strong><small>{store.sharingPaused ? 'On · translated cues and sharing intent stay paused' : 'Off · local caregiver view may show translated cues'}</small></div><button type="button" role="switch" aria-checked={store.sharingPaused} className={`pause-switch ${store.sharingPaused ? 'is-on' : ''}`} onClick={() => update((current) => ({ ...current, sharingPaused: !current.sharingPaused }))}><span className="sr-only">Global pause-sharing</span><i/></button></section>
    <p className="local-disclosure"><Shield size={14}/> Local Demo (Browser) · no network, account, or backend. Sharing remains simulated.</p>

    <section className="commons-queue" aria-labelledby="commons-heading">
      <div className="queue-heading"><div><div className="stage-kicker">LOCAL DEMO · SIMULATED</div><h2 id="commons-heading">Commons Queue</h2></div><span className="queue-stamp">Simulated · local only</span></div>
      <p className="empty-copy">A small, fictional idea queue. Votes are seeded once and do not change on rerender; submissions are not sent anywhere.</p>
      <form className="queue-submit" onSubmit={submitIdea}><label htmlFor="queue-idea">Suggest a general block idea<input id="queue-idea" value={ideaTitle} onChange={(event) => setIdeaTitle(event.target.value)} maxLength={100} placeholder="e.g. Rest and pacing notes"/></label><small>Only the block title is used. Personal details, contact info, notes, and medication terms are stripped; no other fields leave this browser.</small><button className="button-outline" type="submit" disabled={!ideaTitle.trim()}>Add to simulated queue</button></form>
      <div className="queue-list">{queue.map((idea) => <article className="queue-item" key={idea.id}><div><strong>{idea.title}</strong><small>{idea.createdAt} · {idea.votes} seeded votes</small></div><button className="text-button" type="button" aria-label={`Fork ${idea.title} to My Blocks`} onClick={() => forkIdea(idea)}>Fork to My Blocks <Plus size={14}/></button></article>)}</div>
    </section>
  </section>
}
