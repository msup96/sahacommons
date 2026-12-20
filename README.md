# Saha Commons

Saha Commons is a local-first, browser-only care notebook prototype for recording day shapes, symptoms, cycle observations, remedies, and user-approved caregiver cues.

## What is simulated

- User accounts and email delivery are simulated; the app does not have a backend.
- Caregiver requests and "On it" acknowledgements are local demo interactions only.
- Demo PDFs and the Dexie JSON snapshot are fictional exports, separate from saved browser records.
- No diagnosis, prediction, or clinical interpretation is generated.

## Run locally

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

For a production build:

```bash
pnpm build
pnpm start
```

Run focused tests:

```bash
pnpm test
```

## Storage and privacy

Records are stored in IndexedDB in the current browser profile. The previous localStorage copy is migrated once and left unchanged. Browser storage is not encryption or account protection. Anyone who can use the browser profile may access its records.

The app can download JSON, CSV, text, and PDF copies. Downloads are user-initiated and are not encrypted. Pause-sharing and caregiver-view checks must remain in the export path.

## Honesty boundaries

- Educational and support text is not clinician-reviewed unless explicitly marked and verified.
- Health observations, medication names, and educational notes are prototypes, not medical advice.
- The urgent-care note is static safety guidance, not a symptom score or assessment.
- Caregiver exports contain only explicitly approved cues and exclude raw health logs.
