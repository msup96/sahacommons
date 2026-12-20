import { describe, expect, it } from 'vitest'
import { initialStore } from '../components/saha-store'
import { downloadCaregiverPdf } from './saha-exports'

describe('caregiver export guard', () => {
  it('rejects caregiver export when pause-sharing is on', async () => {
    await expect(downloadCaregiverPdf({ ...initialStore, caregiverView: true, sharingPaused: true }, 'test.pdf'))
      .rejects.toThrow('Pause all sharing is on')
  })
})
