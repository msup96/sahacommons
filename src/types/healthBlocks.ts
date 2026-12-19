export type BlockSource = 'onboarding_user_input' | 'app_clinical_intelligence' | 'hybrid'

export type BlockEnrichmentMetadata = {
  source: BlockSource
  onboardingRationale: string
  recommendedTags: string[]
  clinicalNoteForDoctor: string
  isBaselineVerified: boolean
}

export type TranslationRule = {
  actionPrompt: string
  educationalNote: string
}

export type HealthBlock = {
  id: string
  name: string
  prompt: string
  input: 'scale_1_5' | 'toggle' | 'counter' | 'tags' | 'short_note'
  answers: string[]
  translatedCue: string
  respectPauseSharing: boolean
  origin: 'core' | 'suggested' | 'custom'
  visibility: 'private' | 'care-cue' | 'shared'
  spaceVisible: boolean
  collapsed: boolean
  template: unknown | null
  enrichment: BlockEnrichmentMetadata
  translationRule: TranslationRule
}
