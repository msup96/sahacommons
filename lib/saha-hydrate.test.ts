import { describe, expect, it } from 'vitest'
import { hydrateSingleBlock } from './saha-hydrate'
import type { HealthBlock } from './health-blocks'

const block: HealthBlock = {
  id: 'test',
  name: 'Test',
  prompt: 'Test',
  input: 'tags',
  answers: [],
  translatedCue: '',
  respectPauseSharing: true,
  origin: 'custom',
  visibility: 'private',
  spaceVisible: true,
  collapsed: false,
  template: null,
  enrichment: {
    source: 'onboarding_user_input',
    onboardingRationale: '',
    recommendedTags: [],
    clinicalNoteForDoctor: '',
    isBaselineVerified: false,
  },
  translationRule: { actionPrompt: '', educationalNote: '' },
}

describe('hydrateSingleBlock', () => {
  it('keeps HMB context unverified and labels it as draft support', () => {
    const hydrated = hydrateSingleBlock(block, { complaints: ['Heavy menstrual bleeding (HMB)'] })
    expect(hydrated.enrichment.isBaselineVerified).toBe(false)
    expect(hydrated.enrichment.source).toBe('hybrid')
    expect(hydrated.translationRule.educationalNote).toContain('Not clinician-reviewed')
  })
})
