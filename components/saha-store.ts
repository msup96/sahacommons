export type Visibility = 'private' | 'care-cue' | 'shared'
export type InputPrimitive = 'scale_1_5' | 'toggle' | 'counter' | 'tags' | 'short_note'
export type BlockTemplate = {
  name: string
  prompt: string
  input: InputPrimitive
  answers: string[]
  translatedCue: string
  respectPauseSharing: boolean
}
export type Block = BlockTemplate & {
  id: string
  origin: 'core' | 'suggested' | 'custom'
  visibility: Visibility
  spaceVisible: boolean
  collapsed: boolean
  template: BlockTemplate | null
  enrichment?: {
    source: 'onboarding_user_input' | 'app_care_suggestions' | 'hybrid'
    onboardingRationale: string
    recommendedTags: string[]
    clinicalNoteForDoctor: string
    isBaselineVerified: boolean
  }
  translationRule?: { actionPrompt: string; educationalNote: string }
}
export type CycleCheckin = {
  startDate: string
  endDate: string
  activeBleed: boolean | null
  phase: '' | 'Menstrual' | 'Follicular' | 'Ovulatory' | 'Luteal' | 'Unsure'
  productType: string
  productCount: number | null
  clotSize: '' | 'None observed' | 'Small' | 'Large' | 'Unsure'
  saturation: '' | 'Light' | 'Moderate' | 'Heavy' | 'Very heavy' | 'Unsure'
  fatigueDizziness: '' | 'None' | 'Mild' | 'Moderate' | 'Severe' | 'Unsure'
  bloodColour: string
  urineColour: string
  dischargeColour: string
  dischargeConsistency: string
  dischargeSmell: string
  painLevel: number | null
}
export type CycleEpisode = {
  id: string
  startDate: string
  endDate: string
  activeBleed: boolean
  firstObservedAt: string
  lastObservedAt: string
  entryIds: string[]
}
export type Entry = { id: string; date: string; values: Record<string, string>; note: string; kind: string; cycle?: CycleCheckin; cycleId?: string }
export type RemedyForm = 'tablet_capsule' | 'syrup_liquid' | 'patch_topical' | 'non_stock'
export type RemedyStock =
  | { form: 'tablet_capsule'; packages: number | null; unitsRemaining: number | null }
  | { form: 'syrup_liquid'; bottles: number | null; remainingLevel: '' | 'Full' | '3/4' | 'Half' | 'Low' }
  | { form: 'patch_topical'; packages: number | null; unitsRemaining: number | null }
  | { form: 'non_stock'; readiness: '' | 'Ready' | 'Needs prep' }
  | null
export type Remedy = {
  id: string
  date: string
  name: string
  note: string
  catalogId: string | null
  form: RemedyForm | null
  cadence: '' | 'Daily' | 'As needed'
  timesPerDay: number | null
  stock: RemedyStock
  lastUseUndo?: RemedyStock
}
export type CommonsIdea = { id: string; title: string; votes: number; createdAt: string }
export type DemoProfile = { pseudonym: string; email: string }
export type ContextProfile = {
  dayShapes: string[]
  loadTexture: string[]
  preferences: {
    flareLogging: '' | '1-tap' | 'Tags' | 'Note'
    missingData: '' | 'Dash' | 'Range' | 'Unsure'
    reviewLens: '' | 'Quiet' | 'Clinic-ready'
    supportPosture: '' | 'Solo' | 'Quiet backup' | 'Co-pilot'
  }
}
export type Store = {
  blocks: Block[]
  archivedBlocks: Block[]
  entries: Entry[]
  cycles: CycleEpisode[]
  remedies: Remedy[]
  complaints: string[]
  lifecycle: string
  demoProfile: DemoProfile | null
  dyslexia: boolean
  caregiverView: boolean
  sharingPaused: boolean
  labFeedbackEnabled: boolean
  labFeedback: string
  commonsIdeas: CommonsIdea[]
  contextProfile: ContextProfile
  emergencyPhone: string
  cycleTrackingEnabled: boolean
  theme: 'light' | 'dark'
}

const defaultTemplate = (name: string, prompt: string, input: InputPrimitive, answers: string[] = []): BlockTemplate => ({
  name,
  prompt,
  input,
  answers,
  translatedCue: '',
  respectPauseSharing: true,
})

export const coreBlocks: Block[] = [
  { ...defaultTemplate('Daily Energy & Capacity Battery', 'What best describes your capacity right now?', 'scale_1_5'), id: 'core-energy', origin: 'core', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Medication, Supplement & Relief Log', 'Anything you want to note about medication, supplements, or relief?', 'short_note'), id: 'core-relief', origin: 'core', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Caregiver & Support State', 'What kind of support feels present or useful?', 'tags', ['On my own', 'Support nearby', 'Would like support', 'Skip']), id: 'core-support', origin: 'core', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Clinical Synthesis / Doctor Export Vault', 'Anything you may want to bring to a future appointment?', 'short_note'), id: 'core-synthesis', origin: 'core', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
]

const customFallback: Block = { ...defaultTemplate('Custom block', 'What would you like to notice?', 'tags', ['Present', 'A little', 'A lot', 'Skip']), id: 'custom-fallback', origin: 'custom', visibility: 'private', spaceVisible: true, collapsed: false, template: null }

export const initialStore: Store = {
  blocks: coreBlocks,
  archivedBlocks: [],
  entries: [],
  cycles: [],
  remedies: [],
  complaints: [],
  lifecycle: '',
  demoProfile: null,
  dyslexia: false,
  caregiverView: false,
  sharingPaused: true,
  labFeedbackEnabled: false,
  labFeedback: '',
  commonsIdeas: [],
  contextProfile: {
    dayShapes: [],
    loadTexture: [],
    preferences: { flareLogging: '', missingData: '', reviewLens: '', supportPosture: '' },
  },
  emergencyPhone: '',
  cycleTrackingEnabled: false,
  theme: 'light',
}

const legacyCoreIds = new Set(['energy', 'body', 'bleeding', 'mood'])
const inputPrimitives = new Set<InputPrimitive>(['scale_1_5', 'toggle', 'counter', 'tags', 'short_note'])
const visibilityValues = new Set<Visibility>(['private', 'care-cue', 'shared'])
const remedyForms = new Set<RemedyForm>(['tablet_capsule', 'syrup_liquid', 'patch_topical', 'non_stock'])

function normalizeRemedyStock(form: RemedyForm | null, value: unknown): RemedyStock {
  if (!form || !value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  const count = (item: unknown) => Number.isInteger(item) && typeof item === 'number' && item >= 0 ? Math.min(item, 9999) : null
  if (form === 'tablet_capsule') return { form, packages: count(raw.packages), unitsRemaining: count(raw.unitsRemaining) }
  if (form === 'patch_topical') return { form, packages: count(raw.packages), unitsRemaining: count(raw.unitsRemaining) }
  if (form === 'syrup_liquid') {
    const level = raw.remainingLevel
    return { form, bottles: count(raw.bottles), remainingLevel: level === 'Full' || level === '3/4' || level === 'Half' || level === 'Low' ? level : '' }
  }
  return { form, readiness: raw.readiness === 'Ready' || raw.readiness === 'Needs prep' ? raw.readiness : '' }
}

function normalizeRemedy(value: unknown): Remedy | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, unknown>
  if (typeof raw.id !== 'string' || typeof raw.date !== 'string' || typeof raw.name !== 'string') return null
  const form = typeof raw.form === 'string' && remedyForms.has(raw.form as RemedyForm) ? raw.form as RemedyForm : null
  const cadence = raw.cadence === 'Daily' || raw.cadence === 'As needed' ? raw.cadence : ''
  const count = raw.timesPerDay
  return {
    id: raw.id,
    date: raw.date,
    name: raw.name.slice(0, 100),
    note: typeof raw.note === 'string' ? raw.note.slice(0, 300) : '',
    catalogId: typeof raw.catalogId === 'string' ? raw.catalogId : null,
    form,
    cadence,
    timesPerDay: Number.isInteger(count) && typeof count === 'number' && count >= 0 ? Math.min(count, 99) : null,
    stock: normalizeRemedyStock(form, raw.stock),
    ...(Object.hasOwn(raw, 'lastUseUndo') ? { lastUseUndo: normalizeRemedyStock(form, raw.lastUseUndo) } : {}),
  }
}

function normalizeBlock(value: Partial<Block> & { id: string; name: string }, fallback?: Block): Block {
  const base = fallback ?? coreBlocks.find((block) => block.id === value.id) ?? starterTemplates.find((block) => block.id === value.id) ?? customFallback
  const input = inputPrimitives.has(value.input as InputPrimitive) ? value.input as InputPrimitive : base.input
  const answers = Array.isArray(value.answers) ? value.answers.filter((answer): answer is string => typeof answer === 'string').slice(0, 12) : base.answers
  const rawTemplate = value.template && typeof value.template === 'object' ? value.template : null
  const template = rawTemplate ? {
    name: typeof rawTemplate.name === 'string' ? rawTemplate.name : base.name,
    prompt: typeof rawTemplate.prompt === 'string' ? rawTemplate.prompt : base.prompt,
    input: inputPrimitives.has(rawTemplate.input) ? rawTemplate.input : base.input,
    answers: Array.isArray(rawTemplate.answers) ? rawTemplate.answers.filter((answer): answer is string => typeof answer === 'string').slice(0, 12) : base.answers,
    translatedCue: typeof rawTemplate.translatedCue === 'string' ? rawTemplate.translatedCue : '',
    respectPauseSharing: rawTemplate.respectPauseSharing !== false,
  } satisfies BlockTemplate : base.origin === 'suggested' ? {
    name: base.name,
    prompt: base.prompt,
    input: base.input,
    answers: [...base.answers],
    translatedCue: base.translatedCue,
    respectPauseSharing: base.respectPauseSharing,
  } : null
  return {
    ...base,
    ...value,
    name: value.name.slice(0, 64),
    prompt: typeof value.prompt === 'string' ? value.prompt.slice(0, 180) : base.prompt,
    input,
    answers,
    translatedCue: typeof value.translatedCue === 'string' ? value.translatedCue.slice(0, 180) : '',
    respectPauseSharing: value.respectPauseSharing !== false,
    origin: value.origin === 'core' || value.origin === 'suggested' ? value.origin : 'custom',
    visibility: visibilityValues.has(value.visibility as Visibility) ? value.visibility as Visibility : 'private',
    spaceVisible: value.spaceVisible !== false,
    collapsed: Boolean(value.collapsed),
    template,
    enrichment: value.enrichment && typeof value.enrichment === 'object' ? {
      source: value.enrichment.source ?? 'onboarding_user_input',
      onboardingRationale: typeof value.enrichment.onboardingRationale === 'string' ? value.enrichment.onboardingRationale : '',
      recommendedTags: Array.isArray(value.enrichment.recommendedTags) ? value.enrichment.recommendedTags.slice(0, 12) : [],
      clinicalNoteForDoctor: typeof value.enrichment.clinicalNoteForDoctor === 'string' ? value.enrichment.clinicalNoteForDoctor : '',
      isBaselineVerified: Boolean(value.enrichment.isBaselineVerified),
    } : {
      source: 'onboarding_user_input',
      onboardingRationale: 'Not yet confirmed for this block.',
      recommendedTags: [],
      clinicalNoteForDoctor: '',
      isBaselineVerified: false,
    },
    translationRule: value.translationRule && typeof value.translationRule === 'object' ? {
      actionPrompt: typeof value.translationRule.actionPrompt === 'string' ? value.translationRule.actionPrompt : '',
      educationalNote: typeof value.translationRule.educationalNote === 'string' ? value.translationRule.educationalNote : '',
    } : { actionPrompt: '', educationalNote: '' },
  }
}

function normalizeCycleCheckin(value: unknown): CycleCheckin | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Partial<CycleCheckin>
  return {
    startDate: typeof raw.startDate === 'string' ? raw.startDate : '',
    endDate: typeof raw.endDate === 'string' ? raw.endDate : '',
    activeBleed: typeof raw.activeBleed === 'boolean' ? raw.activeBleed : null,
    phase: raw.phase === 'Menstrual' || raw.phase === 'Follicular' || raw.phase === 'Ovulatory' || raw.phase === 'Luteal' || raw.phase === 'Unsure' ? raw.phase : '',
    productType: typeof raw.productType === 'string' ? raw.productType : '',
    productCount: Number.isInteger(raw.productCount) && typeof raw.productCount === 'number' && raw.productCount >= 0 ? raw.productCount : null,
    clotSize: raw.clotSize === 'None observed' || raw.clotSize === 'Small' || raw.clotSize === 'Large' || raw.clotSize === 'Unsure' ? raw.clotSize : '',
    saturation: raw.saturation === 'Light' || raw.saturation === 'Moderate' || raw.saturation === 'Heavy' || raw.saturation === 'Very heavy' || raw.saturation === 'Unsure' ? raw.saturation : '',
    fatigueDizziness: raw.fatigueDizziness === 'None' || raw.fatigueDizziness === 'Mild' || raw.fatigueDizziness === 'Moderate' || raw.fatigueDizziness === 'Severe' || raw.fatigueDizziness === 'Unsure' ? raw.fatigueDizziness : '',
    bloodColour: typeof raw.bloodColour === 'string' ? raw.bloodColour : '',
    urineColour: typeof raw.urineColour === 'string' ? raw.urineColour : '',
    dischargeColour: typeof raw.dischargeColour === 'string' ? raw.dischargeColour : '',
    dischargeConsistency: typeof raw.dischargeConsistency === 'string' ? raw.dischargeConsistency : '',
    dischargeSmell: typeof raw.dischargeSmell === 'string' ? raw.dischargeSmell : '',
    painLevel: Number.isInteger(raw.painLevel) && typeof raw.painLevel === 'number' && raw.painLevel >= 1 && raw.painLevel <= 5 ? raw.painLevel : null,
  }
}

function normalizeCycleEpisode(value: unknown): CycleEpisode | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<CycleEpisode>
  if (typeof raw.id !== 'string') return null
  return {
    id: raw.id,
    startDate: typeof raw.startDate === 'string' ? raw.startDate : '',
    endDate: typeof raw.endDate === 'string' ? raw.endDate : '',
    activeBleed: Boolean(raw.activeBleed),
    firstObservedAt: typeof raw.firstObservedAt === 'string' ? raw.firstObservedAt : '',
    lastObservedAt: typeof raw.lastObservedAt === 'string' ? raw.lastObservedAt : '',
    entryIds: Array.isArray(raw.entryIds) ? [...new Set(raw.entryIds.filter((id): id is string => typeof id === 'string'))] : [],
  }
}

export function attachCycleObservation(cycles: CycleEpisode[], entry: Entry): { cycles: CycleEpisode[]; entry: Entry } {
  if (!entry.cycle) return { cycles, entry }
  const observation = entry.cycle
  let episode = observation.startDate
    ? cycles.find((item) => item.startDate === observation.startDate)
    : [...cycles].filter((item) => item.activeBleed && !item.endDate).sort((a, b) => b.lastObservedAt.localeCompare(a.lastObservedAt))[0]
  if (!episode) {
    const id = entry.cycleId ?? `cycle-${globalThis.crypto?.randomUUID?.() ?? entry.id}`
    episode = {
      id,
      startDate: observation.startDate,
      endDate: '',
      activeBleed: false,
      firstObservedAt: entry.date,
      lastObservedAt: entry.date,
      entryIds: [],
    }
  }
  const updated: CycleEpisode = {
    ...episode,
    startDate: observation.startDate || episode.startDate,
    endDate: observation.endDate || episode.endDate,
    activeBleed: observation.endDate || observation.activeBleed === false
      ? false
      : observation.activeBleed === true || episode.activeBleed,
    firstObservedAt: !episode.firstObservedAt || entry.date < episode.firstObservedAt ? entry.date : episode.firstObservedAt,
    lastObservedAt: entry.date > episode.lastObservedAt ? entry.date : episode.lastObservedAt,
    entryIds: [...new Set([...episode.entryIds, entry.id])],
  }
  return {
    cycles: [...cycles.filter((item) => item.id !== updated.id), updated],
    entry: { ...entry, cycleId: updated.id },
  }
}

function restoreCycleHistory(entries: Entry[], savedCycles: unknown): { entries: Entry[]; cycles: CycleEpisode[] } {
  const cycles = Array.isArray(savedCycles)
    ? savedCycles.map(normalizeCycleEpisode).filter((item): item is CycleEpisode => item !== null)
    : []
  let result = { entries: [...entries], cycles }
  for (const entry of [...entries].filter((item) => item.cycle).sort((a, b) => a.date.localeCompare(b.date))) {
    const cycleId = entry.cycleId
    const linked = cycleId ? result.cycles.find((item) => item.id === cycleId) : undefined
    if (linked) {
      const observation = entry.cycle!
      const updated: CycleEpisode = {
        ...linked,
        startDate: observation.startDate || linked.startDate,
        endDate: observation.endDate || linked.endDate,
        activeBleed: observation.endDate || observation.activeBleed === false
          ? false
          : observation.activeBleed === true || linked.activeBleed,
        firstObservedAt: !linked.firstObservedAt || entry.date < linked.firstObservedAt ? entry.date : linked.firstObservedAt,
        lastObservedAt: entry.date > linked.lastObservedAt ? entry.date : linked.lastObservedAt,
        entryIds: [...new Set([...linked.entryIds, entry.id])],
      }
      result = {
        entries: result.entries.map((item) => item.id === entry.id ? { ...item, cycleId: linked.id } : item),
        cycles: result.cycles.map((item) => item.id === linked.id ? updated : item),
      }
      continue
    }
    const rebuilt = attachCycleObservation(result.cycles, entry)
    result = {
      entries: result.entries.map((item) => item.id === entry.id ? rebuilt.entry : item),
      cycles: rebuilt.cycles,
    }
  }
  return result
}

export function normalizeStore(value: unknown): Store {
  if (!value || typeof value !== 'object') return initialStore
  const saved = value as Partial<Store> & { blocks?: (Partial<Block> & { id?: string; name?: string })[]; archivedBlocks?: (Partial<Block> & { id?: string; name?: string })[] }
  const existingBlocks = Array.isArray(saved.blocks) ? saved.blocks as (Partial<Block> & { id?: string; name?: string })[] : []
  const archived = Array.isArray(saved.archivedBlocks) ? saved.archivedBlocks as (Partial<Block> & { id?: string; name?: string })[] : []
  const oldCore = existingBlocks.filter((block) => Boolean(block?.id && legacyCoreIds.has(block.id) && block.name))
  const archivedBlocks = [...archived.filter((block): block is Partial<Block> & { id: string; name: string } => Boolean(block?.id && block.name)), ...oldCore as (Partial<Block> & { id: string; name: string })[]]
    .map((block) => normalizeBlock({ ...block, origin: 'custom' }))
  const savedById = new Map(existingBlocks.filter((block): block is Partial<Block> & { id: string; name: string } => Boolean(block?.id && block.name)).map((block) => [block.id, block]))
  const rawProfile = (saved as Partial<Store>).contextProfile
  const preferences = rawProfile && typeof rawProfile.preferences === 'object'
    ? rawProfile.preferences
    : initialStore.contextProfile.preferences
  const contextProfile: ContextProfile = {
    dayShapes: Array.isArray(rawProfile?.dayShapes) ? rawProfile.dayShapes.filter((item): item is string => typeof item === 'string').slice(0, 5) : [],
    loadTexture: Array.isArray(rawProfile?.loadTexture) ? rawProfile.loadTexture.filter((item): item is string => typeof item === 'string').slice(0, 4) : [],
    preferences: {
      flareLogging: typeof preferences?.flareLogging === 'string' ? preferences.flareLogging as ContextProfile['preferences']['flareLogging'] : '',
      missingData: typeof preferences?.missingData === 'string' ? preferences.missingData as ContextProfile['preferences']['missingData'] : '',
      reviewLens: typeof preferences?.reviewLens === 'string' ? preferences.reviewLens as ContextProfile['preferences']['reviewLens'] : '',
      supportPosture: typeof preferences?.supportPosture === 'string' ? preferences.supportPosture as ContextProfile['preferences']['supportPosture'] : '',
    },
  }
  const orderedIds = existingBlocks.map((block) => block?.id).filter((id): id is string => typeof id === 'string' && !legacyCoreIds.has(id))
  const blocksById = new Map<string, Block>()
  for (const core of coreBlocks) blocksById.set(core.id, normalizeBlock({ ...core, ...savedById.get(core.id), id: core.id, origin: 'core', template: null }, core))
  for (const raw of existingBlocks) {
    if (!raw?.id || !raw.name || coreBlocks.some((block) => block.id === raw.id) || legacyCoreIds.has(raw.id) || raw.origin === 'core') continue
    if (raw.id.startsWith('custom-') || raw.id.startsWith('suggested-')) blocksById.set(raw.id, normalizeBlock(raw as Partial<Block> & { id: string; name: string }))
  }
  const blocks = [...new Set([...orderedIds, ...coreBlocks.map((block) => block.id)])].flatMap((id) => blocksById.has(id) ? [blocksById.get(id)!] : [])
  const legacyComplaintMap: Record<string, string> = {
    'Pain or flare days': 'Dysmenorrhea',
    'Heavy or painful bleeding': 'Heavy menstrual bleeding (HMB)',
    'Irregular or absent cycles': 'PCOS / irregular or absent cycles',
    'Mood or sensory shifts': 'PMDD / mood shifts',
  }
  const demoProfile = saved.demoProfile && typeof saved.demoProfile === 'object'
    && typeof saved.demoProfile.pseudonym === 'string'
    && typeof saved.demoProfile.email === 'string'
    ? { pseudonym: saved.demoProfile.pseudonym.slice(0, 40), email: saved.demoProfile.email.slice(0, 100) }
    : null
  const entries = Array.isArray(saved.entries) ? saved.entries.flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || typeof entry.date !== 'string') return []
    const raw = entry as Entry
    return [{
      ...raw,
      values: raw.values && typeof raw.values === 'object' ? raw.values : {},
      note: typeof raw.note === 'string' ? raw.note : '',
      kind: typeof raw.kind === 'string' ? raw.kind : 'Check-in',
      ...(normalizeCycleCheckin(raw.cycle) ? { cycle: normalizeCycleCheckin(raw.cycle) } : { cycle: undefined }),
      ...(typeof raw.cycleId === 'string' ? { cycleId: raw.cycleId } : {}),
    }]
  }) : []
  const cycleHistory = restoreCycleHistory(entries, saved.cycles)
  return {
    ...initialStore,
    ...saved,
    blocks,
    archivedBlocks,
    entries: cycleHistory.entries,
    cycles: cycleHistory.cycles,
    remedies: Array.isArray(saved.remedies) ? saved.remedies.map(normalizeRemedy).filter((item): item is Remedy => item !== null) : [],
    complaints: Array.isArray(saved.complaints) ? saved.complaints.map((item) => legacyComplaintMap[item] ?? item).filter((item): item is string => typeof item === 'string') : [],
    lifecycle: typeof saved.lifecycle === 'string' ? saved.lifecycle : '',
    demoProfile,
    dyslexia: Boolean(saved.dyslexia),
    caregiverView: Boolean(saved.caregiverView),
    sharingPaused: saved.sharingPaused !== false,
    labFeedbackEnabled: Boolean(saved.labFeedbackEnabled),
    labFeedback: typeof saved.labFeedback === 'string' ? saved.labFeedback : '',
    commonsIdeas: Array.isArray(saved.commonsIdeas) ? saved.commonsIdeas.filter((item): item is CommonsIdea => Boolean(item && typeof item.id === 'string' && typeof item.title === 'string' && Number.isFinite(item.votes) && typeof item.createdAt === 'string')) : [],
    contextProfile,
    emergencyPhone: typeof saved.emergencyPhone === 'string' ? saved.emergencyPhone.slice(0, 32) : '',
    cycleTrackingEnabled: Boolean(saved.cycleTrackingEnabled),
    theme: saved.theme === 'dark' ? 'dark' : 'light',
  }
}

export function contextStamps(profile: ContextProfile, block: Block): string[] {
  const firstDay = profile.dayShapes[0]
  const flare = profile.preferences.flareLogging
  const dayLabel = firstDay ? (firstDay === 'Desk/remote' ? 'Desk' : firstDay === 'Shift/on-feet' ? 'Shift' : firstDay === 'Commute-heavy' ? 'Commute' : firstDay) : ''
  const loadLabel = profile.loadTexture[0] === 'Sensory-thin' ? 'Low sensory load'
    : profile.loadTexture[0] === 'Spiky/stretched' ? 'Variable load'
    : profile.loadTexture[0] === 'Steady' ? 'Steady' : ''
  const styleLabel = flare ? (flare === '1-tap' ? '1-tap' : flare.toLowerCase()) : ''
  const abstractLabel = block.visibility === 'care-cue' || block.visibility === 'shared' ? 'Abstracted' : ''

  if (block.input === 'scale_1_5' || block.input === 'toggle' || block.input === 'tags') {
    if (styleLabel) return [dayLabel, styleLabel].filter(Boolean).slice(0, 2)
  }
  if (block.origin === 'suggested' || block.name.toLowerCase().includes('comfort') || block.name.toLowerCase().includes('rest')) {
    if (loadLabel) return [dayLabel, loadLabel].filter(Boolean).slice(0, 2)
  }
  if (abstractLabel) return [dayLabel, abstractLabel].filter(Boolean).slice(0, 2)
  return [dayLabel, loadLabel].filter(Boolean).slice(0, 2)
}

export function contextRationale(profile: ContextProfile, block: Block): string {
  const matched = profile.dayShapes[0] ? `Day shape: ${profile.dayShapes[0]}. ` : ''
  const load = profile.loadTexture[0] ? `Load: ${profile.loadTexture[0]}. ` : ''
  const preference = profile.preferences.flareLogging ? `Your logging style is ${profile.preferences.flareLogging}. ` : ''
  const relevance = block.origin === 'suggested'
    ? 'This starter matches a context you chose.'
    : 'This block is shaped by your local context preferences.'
  return `${matched}${load}${preference}${relevance}`
}

const starterTemplates: Block[] = [
  { ...defaultTemplate('Pain & Flare Context', 'What would you like to remember about discomfort or a flare?', 'tags', ['Noted', 'A change', 'Skip']), id: 'suggested-pain', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Bleeding & Supply Context', 'Anything about bleeding or supplies you want to note?', 'tags', ['Bleeding noted', 'Supplies needed', 'Skip']), id: 'suggested-bleeding', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Cycle Rhythm Notes', 'What change or pattern would you like to remember?', 'short_note'), id: 'suggested-rhythm', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Mood & Sensory Load', 'What is taking up space today?', 'tags', ['A lot to hold', 'Tender', 'Some space', 'Skip']), id: 'suggested-sensory', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Energy & Rest Notes', 'What would help you remember about energy or rest?', 'short_note'), id: 'suggested-energy', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Daily Impact & Accommodations', 'What made today easier or harder to move through?', 'short_note'), id: 'suggested-impact', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Questions for Care', 'What would you like to ask or bring to a future visit?', 'short_note'), id: 'suggested-care-questions', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Care Transition Context', 'What context would be useful to remember during a change?', 'short_note'), id: 'suggested-transition', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Sleep & Rest', 'What would you like to remember about rest, sleep, or pauses?', 'tags', ['Rested', 'Interrupted', 'Needed more rest', 'Skip']), id: 'suggested-sleep', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Everyday Comfort', 'Was there anything that helped you feel more comfortable?', 'short_note'), id: 'suggested-comfort', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Movement & Mobility', 'What would be useful to remember about moving through today?', 'tags', ['Moved as usual', 'Adjusted plans', 'Needed support', 'Skip']), id: 'suggested-mobility', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Sensory Environment', 'How did your surroundings feel today?', 'tags', ['Comfortable', 'A lot to take in', 'Changed my space', 'Skip']), id: 'suggested-environment', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Food & Nourishment Notes', 'Anything about food or nourishment you want to remember?', 'short_note'), id: 'suggested-nourishment', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Daily Tasks & Load', 'What took energy or felt easier to manage today?', 'short_note'), id: 'suggested-tasks', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Support & Boundaries', 'Was there support or a boundary you want to remember?', 'tags', ['Support helped', 'Needed space', 'Asked for support', 'Skip']), id: 'suggested-boundaries', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Appointment Preparation', 'What would you like to bring up at a future appointment?', 'short_note'), id: 'suggested-appointment', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Work, Study & Access Needs', 'What adjustment or access need would be useful to remember?', 'short_note'), id: 'suggested-access', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
  { ...defaultTemplate('Small Wins & What Helped', 'What felt supportive or worth remembering today?', 'short_note'), id: 'suggested-helped', origin: 'suggested', visibility: 'private', spaceVisible: true, collapsed: false, template: null },
]

export function starterCatalog(): Block[] {
  return starterTemplates
}

export function suggestedBlocks(complaints: string[], lifecycle: string): Block[] {
  const selected = new Set(complaints)
  const ids = new Set<string>()
  if (selected.has('Dysmenorrhea') || selected.has('Endometriosis')) ids.add('suggested-pain')
  if (selected.has('Heavy menstrual bleeding (HMB)')) ids.add('suggested-bleeding')
  if (selected.has('PCOS / irregular or absent cycles')) ids.add('suggested-rhythm')
  if (selected.has('PMDD / mood shifts')) ids.add('suggested-sensory')
  if (selected.has('Heavy menstrual bleeding (HMB)') || selected.has('PCOS / irregular or absent cycles') || selected.has('Endometriosis')) ids.add('suggested-energy')
  if (selected.has('Dysmenorrhea') || selected.has('Endometriosis')) ids.add('suggested-impact')
  if (selected.has('Endometriosis') || selected.has('PCOS / irregular or absent cycles')) ids.add('suggested-care-questions')
  if (['Perimenopause', 'Menopause'].includes(lifecycle)) {
    ids.add('suggested-transition')
    ids.add('suggested-rhythm')
    ids.add('suggested-energy')
  }
  return starterTemplates.filter((block) => ids.has(block.id)).slice(0, 10)
}

export function templateFor(block: Block): BlockTemplate {
  return {
    name: block.name,
    prompt: block.prompt,
    input: block.input,
    answers: [...block.answers],
    translatedCue: block.translatedCue,
    respectPauseSharing: block.respectPauseSharing,
  }
}
