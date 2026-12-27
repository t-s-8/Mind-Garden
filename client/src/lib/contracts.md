# Mind Garden — Shared Contracts

This file is the single source of truth for module interfaces across the frontend rebuild.

## 1. Normalized `Entry` Shape

Every entry returned by `GET /api/history` or `POST /api/journal` is normalized by `normalizeEntry` / `normalizeEntries` in `src/lib/mood.js`:

```js
{
  id: string,               // entry._id || entry.id || deterministic fallback
  text: string,
  moodScore: number,        // integer 1..10 (clamped)
  persona: string,          // trimmed string
  color: string,            // #RRGGBB hex string
  growthScale: number,      // integer 1..5 (clamped)
  createdAt: string,        // ISO timestamp string
  placement: {
    r: number,              // 0..1 fraction of PLANT_R (0.82)
    theta: number,          // radians
  },
  ageGroup: 'young' | 'mature' | 'elderly',
}
```

## 2. Mood Buckets

| Bucket | Label | Score range | Tint BG token | Tint Ink token |
|---|---|---|---|---|
| `radiant` | Radiant | 8–10 | `--color-radiant-bg` | `--color-radiant-ink` |
| `steady` | Steady | 6–7 | `--color-steady-bg` | `--color-steady-ink` |
| `tender` | Tender | 4–5 | `--color-tender-bg` | `--color-tender-ink` |
| `heavy` | Heavy | 1–3 | `--color-heavy-bg` | `--color-heavy-ink` |

## 3. `<GardenCanvas />` Contract

The only way a page talks to the 3D scene (`src/components/garden/GardenCanvas.jsx`):

```jsx
<GardenCanvas
  entries={entries}               // normalized Entry[]
  activeFilter="all"              // 'all' | 'radiant' | 'steady' | 'tender' | 'heavy'
  onSelect={(entry) => {}}        // called when a tree is clicked
  focusEntryId={null}             // string | null — animates camera to that tree
  onFocusComplete={() => {}}      // called after camera transition finishes
  mode="interactive"              // 'interactive' | 'preview'
  autoSpin={true}                 // boolean — idle orbit toggle
  resetSignal={0}                 // increment to reset camera view
  onResetComplete={() => {}}      // optional
  showDemoWhenEmpty={false}       // preview mode shows 3 quiet trees when empty
  plantedId={null}                // triggers spring grow + paper dust puff for this entry
/>
```

## 4. API Contract (Unchanged Server Endpoints)

- `POST /api/journal` — body `{ text }`, bearer token required, returns saved Entry
- `GET /api/history` — bearer token required, returns Entry[] sorted newest-first
- `POST /api/auth/google` — body `{ credential }`
- `POST /api/auth/login` — body `{ email, password }`
- `POST /api/auth/register` — body `{ name, email, password }`

## 5. `useVoiceInput` Hook (`src/lib/voice.js`)

```js
const { supported, isListening, error, clearError, toggle, stop } = useVoiceInput({
  value,
  onChange,
});
```
Never calls browser dialogs; surfaces any error via the `error` string.
