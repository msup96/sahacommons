'use client'

import { useEffect, useRef, useState } from 'react'
import { LockKeyhole, Menu, PhoneCall, Sprout, X } from 'lucide-react'
import { initialStore, Store } from './saha-store'
import { clearSahaUserData, initializeSahaDatabase, persistSahaStore } from '../lib/saha-db'
import {
  AccessStage,
  CheckinStage,
  CurationStage,
  FeedbackStage,
  OnboardingStage,
  RemediesStage,
  SettingsStage,
  StageId,
  SummaryStage,
  WorkspaceStage,
} from './saha-stages'

const STORAGE_KEY = 'saha-commons-demo'

export function SahaCommons() {
  const [store, setStore] = useState<Store>(initialStore)
  const [hydrated, setHydrated] = useState(false)
  const [storageError, setStorageError] = useState('')
  const [restoreAttempt, setRestoreAttempt] = useState(0)
  const [stage, setStage] = useState<StageId>('access')
  const [indexOpen, setIndexOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [sosAlert, setSosAlert] = useState(false)
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const persistenceQueue = useRef(Promise.resolve())
  const closeIndexRef = useRef<HTMLButtonElement>(null)
  const indexButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let cancelled = false
    const restore = async () => {
      try {
        const legacy = window.localStorage.getItem(STORAGE_KEY)
        const saved = await initializeSahaDatabase(legacy)
        if (cancelled) return
        setStore(saved)
        setStorageError('')
        setHydrated(true)
      } catch (error) {
        if (cancelled) return
        setStorageError(error instanceof Error
          ? `Local browser storage could not be opened: ${error.message}`
          : 'Local browser storage could not be opened. Your saved data was not changed.')
      }
    }
    void restore()
    return () => { cancelled = true }
  }, [restoreAttempt])

  useEffect(() => {
    if (!hydrated) return
    const snapshot = store
    persistenceQueue.current = persistenceQueue.current
      .catch(() => undefined)
      .then(() => persistSahaStore(snapshot))
      .then(() => setStorageError(''))
      .catch((error: unknown) => setStorageError(error instanceof Error
        ? `Could not save to this browser: ${error.message}`
        : 'Could not save to this browser. Changes may not remain after leaving.'))
  }, [store, hydrated])

  useEffect(() => {
    if (!indexOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIndexOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    closeIndexRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      indexButtonRef.current?.focus()
    }
  }, [indexOpen])

  const update = (change: (current: Store) => Store) => setStore(change)
  const inform = (message: string) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    setNotice(message)
    noticeTimer.current = setTimeout(() => { setNotice(''); noticeTimer.current = null }, 3200)
  }
  const changeStage = (next: StageId) => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current)
    noticeTimer.current = null
    setNotice('')
    setStage(next)
    setIndexOpen(false)
    window.scrollTo(0, 0)
  }
  const clearLocalData = () => {
    void (async () => {
      await persistenceQueue.current.catch(() => undefined)
      await clearSahaUserData()
      let legacyCopyRemains = false
      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {
        legacyCopyRemains = true
      }
      setStore(initialStore)
      changeStage('space')
      inform(legacyCopyRemains
        ? 'IndexedDB data was cleared, but the previous localStorage copy could not be removed.'
        : 'Local prototype data cleared from this browser.')
    })().catch((error: unknown) => {
      setStorageError(error instanceof Error
        ? `Could not clear local browser data: ${error.message}`
        : 'Could not clear local browser data.')
    })
  }
  const lock = () => {
    changeStage('space')
    inform('Returned to Space. This client-side demo has no PIN lock or encryption.')
  }
  const useEmergencyAction = () => {
    const dialable = store.emergencyPhone.replace(/[^\d+]/g, '')
    if (/\d/.test(dialable)) {
      window.location.href = `tel:${dialable}`
      setSosAlert(false)
    } else {
      setSosAlert(true)
    }
  }

  const indexGroups: { title: string; items: { id: StageId; label: string }[] }[] = [
    { title: 'Access', items: [{ id: 'access', label: 'Access' }] },
    { title: 'Setup & Curation', items: [{ id: 'onboarding', label: 'Context' }, { id: 'curate', label: 'Blocks' }] },
    { title: 'Daily Notebook', items: [{ id: 'space', label: 'Space' }, { id: 'checkin', label: 'Check-in' }, { id: 'remedies', label: 'Remedies' }] },
    { title: 'Handoffs & Boundaries', items: [{ id: 'summary', label: 'Summary' }, { id: 'feedback', label: 'Lab feedback' }, { id: 'settings', label: 'Settings' }] },
  ]

  return <main className={`desk ${store.dyslexia ? 'reading-mode' : ''} ${store.theme === 'dark' ? 'dark' : ''}`}>
    <div className="paper-shell">
      <header className={`topbar ${stage === 'space' ? 'space-topbar' : ''}`}>
        <button className="brand" type="button" onClick={() => changeStage('space')} aria-label="Saha Commons Lab · Space"><span className="brand-mark"><Sprout size={19} strokeWidth={1.6}/></span><span>{stage === 'space' ? 'Space' : <>Saha Commons <small>LAB NOTES · NO. 01</small></>}</span></button>
        <div className="header-actions"><button ref={indexButtonRef} className="index-button" type="button" aria-label="Open journal index" aria-expanded={indexOpen} aria-controls="journal-index" onClick={() => setIndexOpen(true)}><Menu size={20} strokeWidth={1.8}/></button><span className="local-stamp"><i/> Local-Only</span>{stage === 'space' && <button className="reading-toggle" type="button" role="switch" aria-label="Dyslexic reading" aria-checked={store.dyslexia} onClick={() => update((current) => ({ ...current, dyslexia: !current.dyslexia }))}><span className="reading-toggle-label">Dyslexia</span><span className="reading-toggle-track" aria-hidden="true"><span/></span></button>}<button className="sos-button" type="button" aria-label="Emergency call" onClick={useEmergencyAction}><PhoneCall size={16}/><span>SOS</span></button><button className="icon-button lock-control" aria-label="Lock now" onClick={lock}><LockKeyhole size={17}/><span>Lock now</span></button></div>
      </header>
      {sosAlert && <section className="sos-alert" role="alert"><div><strong>No emergency number saved</strong><p>Add a number in Settings, or contact local emergency services using your region’s number.</p></div><div className="sos-alert-actions"><button type="button" onClick={() => { setSosAlert(false); changeStage('settings') }}>Add a number</button><button type="button" onClick={() => { setSosAlert(false); changeStage('space') }}>Caregiver backup cue</button><button className="sos-dismiss" type="button" aria-label="Dismiss emergency information" onClick={() => setSosAlert(false)}><X size={16}/></button></div></section>}
      {storageError && <section className="storage-warning" role="alert"><span>{storageError}</span>{!hydrated && <button type="button" onClick={() => setRestoreAttempt((attempt) => attempt + 1)}>Retry</button>}</section>}
      {indexOpen && <div className="index-layer"><button className="index-backdrop" type="button" aria-label="Close journal index" onClick={() => setIndexOpen(false)} /><aside id="journal-index" className="journal-index" role="dialog" aria-modal="true" aria-labelledby="journal-index-title">
        <div className="journal-index-head"><div><span className="stage-kicker">SAHA COMMONS</span><h2 id="journal-index-title">Journal index</h2></div><button ref={closeIndexRef} className="index-close" type="button" aria-label="Close journal index" onClick={() => setIndexOpen(false)}><X size={19}/></button></div>
        <nav className="journal-index-nav" aria-label="Journal destinations">
          <section className="index-profile" aria-label="Demo profile">
            <h3>Demo profile</h3>
            {store.demoProfile ? <>
              <label>Pseudonym only<input type="text" autoComplete="off" maxLength={40} value={store.demoProfile.pseudonym} onChange={(event) => update((current) => ({ ...current, demoProfile: current.demoProfile ? { ...current.demoProfile, pseudonym: event.target.value.slice(0, 40) } : null }))}/></label>
              <label>Demo email ID<input type="email" autoComplete="off" maxLength={100} value={store.demoProfile.email} onChange={(event) => update((current) => ({ ...current, demoProfile: current.demoProfile ? { ...current.demoProfile, email: event.target.value.slice(0, 100) } : null }))}/></label>
              <p>These two fields stay in this browser only.</p>
            </> : <p>Sign in to the local demo to create a profile with a pseudonym and demo email ID.</p>}
          </section>
          {indexGroups.map((group) => <section className="index-group" key={group.title}><h3>{group.title}</h3><div>{group.items.map((item) => <button key={item.id} type="button" aria-current={stage === item.id ? 'page' : undefined} className={stage === item.id ? 'active' : ''} onClick={() => changeStage(item.id)}><span>{item.label}</span>{item.id === 'feedback' && <small className={store.labFeedbackEnabled ? 'feedback-state on' : 'feedback-state'}>{store.labFeedbackEnabled ? 'ON' : 'OFF'}</small>}{stage === item.id && <i aria-hidden="true"/>}</button>)}</div></section>)}
        </nav>
        <div className="index-footer"><button type="button" onClick={lock}><LockKeyhole size={17}/> Lock now</button><button type="button" onClick={() => setIndexOpen(false)}>Close <X size={16}/></button></div>
      </aside></div>}

      {!hydrated && !storageError && <section className="storage-loading" role="status">Opening your local notebook…</section>}
      {hydrated && <>
        {stage === 'access' && <AccessStage store={store} update={update} go={changeStage}/>}
        {stage === 'onboarding' && <OnboardingStage store={store} update={update} go={changeStage} notice={inform}/>}
        {stage === 'curate' && <CurationStage store={store} update={update} notice={inform}/>}
        {stage === 'space' && <WorkspaceStage store={store} update={update} go={changeStage}/>}
        {stage === 'checkin' && <CheckinStage store={store} update={update} go={changeStage} notice={inform}/>}
        {stage === 'remedies' && <RemediesStage store={store} update={update} notice={inform}/>}
        {stage === 'summary' && <SummaryStage store={store} update={update} notice={inform}/>}
        {stage === 'feedback' && <FeedbackStage store={store} update={update}/>}
        {stage === 'settings' && <SettingsStage store={store} update={update} reset={clearLocalData}/>}
      </>}

      {notice && <div className="notice" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16}/></button></div>}
      <footer className="footer"><span>SAHA COMMONS LAB</span><span>CARE, WITHOUT THE COUNTDOWN.</span></footer>
    </div>
  </main>
}
