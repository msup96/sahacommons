import { describe, expect, it } from 'vitest'
import { normalizeStore } from './saha-store'

describe('store migration', () => {
  it('adds new cycle fields while preserving a legacy cycle check-in', () => {
    const normalized = normalizeStore({
      entries: [{
        id: 'entry-1',
        date: '2026-01-01T12:00:00.000Z',
        values: {},
        note: '',
        kind: 'Check-in',
        cycle: {
          startDate: '2026-01-01',
          endDate: '',
          activeBleed: true,
          productType: 'Pad',
          productCount: 3,
          bloodColour: 'Red',
          urineColour: '',
          dischargeColour: '',
          dischargeConsistency: '',
          dischargeSmell: '',
          painLevel: 4,
        },
      }],
    })
    expect(normalized.entries[0].cycle?.phase).toBe('')
    expect(normalized.entries[0].cycle?.clotSize).toBe('')
    expect(normalized.entries[0].cycle?.saturation).toBe('')
    expect(normalized.entries[0].cycle?.fatigueDizziness).toBe('')
  })
})
