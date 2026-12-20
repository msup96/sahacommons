import type { BlockEnrichmentMetadata, HealthBlock, TranslationRule } from './health-blocks'

export type HydrationContext = {
  complaints?: string[]
  lifecycle?: string
  dayShapes?: string[]
  loadTexture?: string[]
  preferences?: {
    flareLogging?: '' | '1-tap' | 'Tags' | 'Note'
    missingData?: '' | 'Dash' | 'Range' | 'Unsure'
    reviewLens?: '' | 'Quiet' | 'Clinic-ready'
    supportPosture?: '' | 'Solo' | 'Quiet backup' | 'Co-pilot'
  }
}

const enrichment = (
  source: BlockEnrichmentMetadata['source'],
  onboardingRationale: string,
  recommendedTags: readonly string[] = [],
  clinicalNoteForDoctor = '',
): BlockEnrichmentMetadata => ({
  source,
  onboardingRationale,
  recommendedTags: [...recommendedTags],
  clinicalNoteForDoctor,
  isBaselineVerified: false,
})

export const APP_ENRICHMENT_LIBRARY = {
  severe_pain: {
    recommendedTags: ['Quiet room', 'Warmth', 'Support nearby'],
    actionPrompt: 'Make one next space safer: quiet, warmth, or nearby support.',
    educationalNote: 'Draft comfort cue only. Not clinician-reviewed; use only if it feels useful.',
  },
  heavy_bleeding: {
    recommendedTags: ['Supplies ready', 'Rest access', 'Change plan'],
    actionPrompt: 'Check supplies and make rest or a change of plans easier.',
    educationalNote: 'Draft practical cue only. Not clinician-reviewed; no diagnosis or medical claim is inferred.',
  },
  vasomotor_sleep: {
    recommendedTags: ['Cooler space', 'Water nearby', 'Earlier pause'],
    actionPrompt: 'Adjust the immediate environment and keep a rest option available.',
    educationalNote: 'Draft comfort cue only. Not clinician-reviewed; no diagnosis or medical claim is inferred.',
  },
  cyclical_mood: {
    recommendedTags: ['Quiet mode', 'One connection', 'Reduced load'],
    actionPrompt: 'Lower the next demand and keep one trusted form of support available.',
    educationalNote: 'Draft support cue only. Not clinician-reviewed; no diagnosis or medical claim is inferred.',
  },
} as const

export function hydrateSingleBlock(block: HealthBlock, context: HydrationContext): HealthBlock {
  const tags = context.complaints ?? []
  const lifecycle = context.lifecycle ?? ''
  let appended = ''
  let nextEnrichment = block.enrichment
  let translation: TranslationRule = block.translationRule

  if (tags.includes('Dysmenorrhea') || tags.includes('Endometriosis')) {
    appended = APP_ENRICHMENT_LIBRARY.severe_pain.educationalNote
    nextEnrichment = { ...nextEnrichment, ...enrichment('hybrid', 'Matched to pain or flare context.', APP_ENRICHMENT_LIBRARY.severe_pain.recommendedTags) }
    translation = { actionPrompt: APP_ENRICHMENT_LIBRARY.severe_pain.actionPrompt, educationalNote: appended }
  } else if (tags.includes('Heavy menstrual bleeding (HMB)')) {
    appended = APP_ENRICHMENT_LIBRARY.heavy_bleeding.educationalNote
    nextEnrichment = { ...nextEnrichment, ...enrichment('hybrid', 'Matched to bleeding context.', APP_ENRICHMENT_LIBRARY.heavy_bleeding.recommendedTags) }
    translation = { actionPrompt: APP_ENRICHMENT_LIBRARY.heavy_bleeding.actionPrompt, educationalNote: appended }
  } else if (tags.includes('PMDD / mood shifts')) {
    appended = APP_ENRICHMENT_LIBRARY.cyclical_mood.educationalNote
    nextEnrichment = { ...nextEnrichment, ...enrichment('hybrid', 'Matched to mood or sensory context.', APP_ENRICHMENT_LIBRARY.cyclical_mood.recommendedTags) }
    translation = { actionPrompt: APP_ENRICHMENT_LIBRARY.cyclical_mood.actionPrompt, educationalNote: appended }
  } else if (['Perimenopause', 'Menopause'].includes(lifecycle)) {
    appended = APP_ENRICHMENT_LIBRARY.vasomotor_sleep.educationalNote
    nextEnrichment = { ...nextEnrichment, ...enrichment('hybrid', 'Matched to lifecycle context.', APP_ENRICHMENT_LIBRARY.vasomotor_sleep.recommendedTags) }
    translation = { actionPrompt: APP_ENRICHMENT_LIBRARY.vasomotor_sleep.actionPrompt, educationalNote: appended }
  } else if (block.origin === 'custom') {
    nextEnrichment = { ...nextEnrichment, source: 'onboarding_user_input', onboardingRationale: 'Created from your own words.' }
  }

  return { ...block, enrichment: nextEnrichment, translationRule: translation }
}
