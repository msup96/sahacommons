import Dexie, { Table } from 'dexie'
import {
  CommonsIdea,
  CycleEpisode,
  Entry,
  initialStore,
  normalizeStore,
  Remedy,
  Store,
  Block,
} from '../components/saha-store'

type Positioned<T extends { id: string }> = T & { position: number }
type SettingsRecord = Pick<Store,
  | 'complaints'
  | 'lifecycle'
  | 'demoProfile'
  | 'dyslexia'
  | 'caregiverView'
  | 'sharingPaused'
  | 'contextProfile'
  | 'emergencyPhone'
  | 'cycleTrackingEnabled'
  | 'theme'
> & { id: 'current' }
type FeedbackRecord = { id: 'current'; enabled: boolean; text: string }
type MetaRecord = { key: string; value: string }

class SahaDatabase extends Dexie {
  meta!: Table<MetaRecord, string>
  settings!: Table<SettingsRecord, string>
  blocks!: Table<Positioned<Block>, string>
  archivedBlocks!: Table<Positioned<Block>, string>
  entries!: Table<Positioned<Entry>, string>
  cycles!: Table<CycleEpisode, string>
  remedies!: Table<Positioned<Remedy>, string>
  ideas!: Table<Positioned<CommonsIdea>, string>
  feedback!: Table<FeedbackRecord, string>

  constructor() {
    super('saha-commons-local')
    this.version(1).stores({
      meta: 'key',
      settings: 'id',
      blocks: 'id, origin, position',
      archivedBlocks: 'id, position',
      entries: 'id, date, kind, position',
      remedies: 'id, date, position',
      ideas: 'id, createdAt, position',
      feedback: 'id',
    })
    this.version(2).stores({
      meta: 'key',
      settings: 'id',
      blocks: 'id, origin, position',
      archivedBlocks: 'id, position',
      entries: 'id, date, kind, cycleId, position',
      cycles: 'id, startDate, endDate, lastObservedAt',
      remedies: 'id, date, position',
      ideas: 'id, createdAt, position',
      feedback: 'id',
    }).upgrade(async (transaction) => {
      const entriesTable = transaction.table('entries')
      const stored = await entriesTable.toArray() as Positioned<Entry>[]
      const legacyEntries = stored.map(({ position: _position, ...entry }) => entry)
      const restored = normalizeStore({ entries: legacyEntries })
      await entriesTable.bulkPut(restored.entries.map((entry, index) => ({
        ...entry,
        position: stored[index]?.position ?? index,
      })))
      await transaction.table('cycles').bulkPut(restored.cycles)
    })
  }
}

export const sahaDb = new SahaDatabase()

const MIGRATION_KEY = 'legacy-localstorage-import-v1'

function settingsFromStore(store: Store): SettingsRecord {
  return {
    id: 'current',
    complaints: store.complaints,
    lifecycle: store.lifecycle,
    demoProfile: store.demoProfile,
    dyslexia: store.dyslexia,
    caregiverView: store.caregiverView,
    sharingPaused: store.sharingPaused,
    contextProfile: store.contextProfile,
    emergencyPhone: store.emergencyPhone,
    cycleTrackingEnabled: store.cycleTrackingEnabled,
    theme: store.theme,
  }
}

function positioned<T extends { id: string }>(items: T[]): Positioned<T>[] {
  return items.map((item, position) => ({ ...item, position }))
}

async function addMissing<T extends { id: string }>(table: Table<Positioned<T>, string>, items: T[]) {
  const existing = new Set(await table.toCollection().primaryKeys())
  const missing = positioned(items).filter((item) => !existing.has(item.id))
  if (missing.length) await table.bulkAdd(missing)
}

async function readOrdered<T extends { id: string }>(table: Table<Positioned<T>, string>): Promise<T[]> {
  return (await table.toArray())
    .sort((a, b) => a.position - b.position)
    .map((item) => {
      const result: T = { ...item }
      delete (result as T & { position?: number }).position
      return result
    })
}

async function replaceOrdered<T extends { id: string }>(table: Table<Positioned<T>, string>, items: T[]) {
  const wanted = new Set(items.map((item) => item.id))
  const remove = (await table.toArray()).filter((item) => !wanted.has(item.id)).map((item) => item.id)
  if (remove.length) await table.bulkDelete(remove)
  if (items.length) await table.bulkPut(positioned(items))
}

export async function initializeSahaDatabase(legacySerialized: string | null): Promise<Store> {
  await sahaDb.open()
  await sahaDb.transaction(
    'rw',
    [sahaDb.meta, sahaDb.settings, sahaDb.blocks, sahaDb.archivedBlocks, sahaDb.entries, sahaDb.cycles, sahaDb.remedies, sahaDb.ideas, sahaDb.feedback],
    async () => {
      const migration = await sahaDb.meta.get(MIGRATION_KEY)
      if (!migration) {
        if (legacySerialized) {
          let parsed: unknown
          try {
            parsed = JSON.parse(legacySerialized)
          } catch (error) {
            throw new Error('The previous browser data could not be read as valid JSON.', { cause: error })
          }
          const legacy = normalizeStore(parsed)
          const existingSettings = await sahaDb.settings.get('current')
          if (!existingSettings) await sahaDb.settings.add(settingsFromStore(legacy))
          await addMissing(sahaDb.blocks, legacy.blocks)
          await addMissing(sahaDb.archivedBlocks, legacy.archivedBlocks)
          await addMissing(sahaDb.entries, legacy.entries)
          const existingCycleIds = new Set(await sahaDb.cycles.toCollection().primaryKeys())
          const newCycles = legacy.cycles.filter((cycle) => !existingCycleIds.has(cycle.id))
          if (newCycles.length) await sahaDb.cycles.bulkAdd(newCycles)
          await addMissing(sahaDb.remedies, legacy.remedies)
          await addMissing(sahaDb.ideas, legacy.commonsIdeas)
          if (!(await sahaDb.feedback.get('current'))) {
            await sahaDb.feedback.add({ id: 'current', enabled: legacy.labFeedbackEnabled, text: legacy.labFeedback })
          }
        }
        await sahaDb.meta.put({ key: MIGRATION_KEY, value: new Date().toISOString() })
      }
    },
  )

  const [settingsRecord, blocks, archivedBlocks, entries, cycles, remedies, ideas, feedback] = await Promise.all([
    sahaDb.settings.get('current'),
    readOrdered(sahaDb.blocks),
    readOrdered(sahaDb.archivedBlocks),
    readOrdered(sahaDb.entries),
    sahaDb.cycles.toArray(),
    readOrdered(sahaDb.remedies),
    readOrdered(sahaDb.ideas),
    sahaDb.feedback.get('current'),
  ])
  const { id: _id, ...settings } = settingsRecord ?? settingsFromStore(initialStore)
  return normalizeStore({
    ...initialStore,
    ...settings,
    blocks,
    archivedBlocks,
    entries,
    cycles,
    remedies,
    commonsIdeas: ideas,
    labFeedbackEnabled: feedback?.enabled ?? false,
    labFeedback: feedback?.text ?? '',
  })
}

export async function persistSahaStore(store: Store): Promise<void> {
  await sahaDb.transaction(
    'rw',
    [sahaDb.settings, sahaDb.blocks, sahaDb.archivedBlocks, sahaDb.entries, sahaDb.cycles, sahaDb.remedies, sahaDb.ideas, sahaDb.feedback],
    async () => {
      await sahaDb.settings.put(settingsFromStore(store))
      await replaceOrdered(sahaDb.blocks, store.blocks)
      await replaceOrdered(sahaDb.archivedBlocks, store.archivedBlocks)
      await replaceOrdered(sahaDb.entries, store.entries)
      await sahaDb.cycles.bulkPut(store.cycles)
      const cycleIds = new Set(store.cycles.map((cycle) => cycle.id))
      const staleCycleIds = (await sahaDb.cycles.toCollection().primaryKeys()).filter((id) => !cycleIds.has(String(id)))
      if (staleCycleIds.length) await sahaDb.cycles.bulkDelete(staleCycleIds)
      await replaceOrdered(sahaDb.remedies, store.remedies)
      await replaceOrdered(sahaDb.ideas, store.commonsIdeas)
      await sahaDb.feedback.put({ id: 'current', enabled: store.labFeedbackEnabled, text: store.labFeedback })
    },
  )
}

export async function clearSahaUserData(): Promise<void> {
  await sahaDb.transaction(
    'rw',
    [sahaDb.settings, sahaDb.blocks, sahaDb.archivedBlocks, sahaDb.entries, sahaDb.cycles, sahaDb.remedies, sahaDb.ideas, sahaDb.feedback],
    async () => {
      await Promise.all([
        sahaDb.settings.clear(),
        sahaDb.blocks.clear(),
        sahaDb.archivedBlocks.clear(),
        sahaDb.entries.clear(),
        sahaDb.cycles.clear(),
        sahaDb.remedies.clear(),
        sahaDb.ideas.clear(),
        sahaDb.feedback.clear(),
      ])
    },
  )
}
