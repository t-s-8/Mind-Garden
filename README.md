# Mind Garden

A quiet 3D journal where every daily entry grows into a tree on your own floating island.

---

## The Problem

Most journaling apps turn reflection into a wall of chronological text. After a few weeks, entries disappear into a scroll list, emotional patterns are hard to notice, and opening the app feels like filling out another form.

At the same time, many experimental 3D web journals sacrifice usability for spectacle — cramped hover-only inputs, jarring neon visuals, broken mobile layouts, and trees that float or clip because models live in mismatched coordinate spaces.

## The Solution

Mind Garden pairs a calm, warm-paper editorial interface with a grounded, interactive 3D world:

- **One simple composer** — write (or dictate by voice) a single line or a full reflection directly on the landing page, with inline errors and autosizing input that works cleanly on touch and desktop.
- **Emotion analysis on save** — the backend analyzes each entry using OpenRouter and stores a `moodScore` (1–10), a two-word `persona`, a hex `color`, and a derived `growthScale` (1–5).
- **A deterministic 3D island** — every entry maps to a polar position `(r, theta)` on a canonicalized radius-`1.0` island. Tree heights are raycast onto the real mesh surface and sunk slightly so trunks never float or clip, and the camera fits the island proportionally across mobile, tablet, and desktop viewports.
- **Memory Seasons & masonry gallery** — explore 13 weeks of mood patterns in an accessible heatmap table alongside a variable-aspect masonry grid of cards (with cached offscreen tree thumbnails and mood-tinted fallbacks) and a focus-trapped reader sheet.

## Why We Created This

Reflection works better when you can *see* the shape of your days rather than just read back paragraphs. We wanted a portfolio-grade full-stack web app that treats mental journaling with calm typography, tactile spatial memory, and honest engineering — solving real problems like 3D coordinate-space consistency, accessible keyboard/screen-reader flows, session-safe async state, and mobile-first ergonomics.

---

## Tech Stack

### Frontend (`client/`)
- **React 19** & **Vite 7** with **React Router DOM 7**
- **Tailwind CSS v4** (`@tailwindcss/vite`) with a custom herbarium `@theme` token system
- **Typography:** `Fraunces` (display & entry serif, weights 400/500 with optical sizing) and `Inter` (UI grotesk, weights 400/500/600)
- **3D Rendering:** `three`, `@react-three/fiber`, `@react-three/drei`, `@react-spring/three`
- **Icons:** `lucide-react` (1.5px stroke)
- **Auth & HTTP:** `@react-oauth/google`, `axios`
- **Voice Input:** Web Speech API via a custom `useVoiceInput` hook

### Backend (`server/`)
- **Node.js (ESM)** & **Express 5**
- **MongoDB** & **Mongoose 9** (`User` and `Entry` models)
- **Authentication:** Google OAuth (`google-auth-library`), email/password with `bcrypt`, signed JWTs (`jsonwebtoken`)
- **Security:** `helmet`, `cors`, `express-rate-limit`
- **AI Analysis:** OpenRouter Chat Completions API (`openrouter/free`)

---

## Project Structure

```text
mind-tree/
├── client/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── models/              # island.glb, tree_young.glb, tree_mature.glb, tree_elderly.glb
│   └── src/
│       ├── components/
│       │   ├── Composer.jsx     # Single-card autosizing entry composer + voice dictation
│       │   ├── EntrySheet.jsx   # Desktop dialog / mobile drag-to-dismiss bottom sheet
│       │   ├── Header.jsx       # Sticky blurred header, streak chip, account disclosure
│       │   ├── LoginModal.jsx   # Google OAuth + email/password sign-in/register modal
│       │   ├── MemoryCard.jsx   # Variable-aspect card with cached tree thumbnail fallback
│       │   ├── MemoryGrid.jsx   # Responsive CSS masonry grid + shimmer skeletons
│       │   ├── MoodPicker.jsx   # Keyboard-navigable mood radiogroup
│       │   ├── Seasons.jsx      # Accessible 13-week × 7-day heatmap table
│       │   ├── StatRow.jsx      # Tabular-num garden stats card
│       │   └── garden/          # Single-space 3D placement & rendering architecture
│       │       ├── CameraRig.js
│       │       ├── GardenCanvas.jsx
│       │       ├── Island.jsx
│       │       ├── Tree.jsx
│       │       ├── height.js
│       │       ├── placement.js
│       │       ├── thumbnails.js
│       │       └── useCanonicalIsland.js
│       ├── lib/
│       │   ├── api.js           # Axios wrapper matching server routes
│       │   ├── contracts.md     # Shared component & data contracts
│       │   ├── mood.js          # Mood buckets, normalization, hashing, stats
│       │   ├── tokens.md        # Herbarium design token reference
│       │   ├── useTodayKey.js   # Local-day invalidation at midnight / visibility change
│       │   └── voice.js         # Web Speech API hook with attempt/instance guards
│       ├── pages/
│       │   ├── Landing.jsx      # Split editorial composer + demand-rendered 3D preview
│       │   └── Garden.jsx       # Interactive hero, seasons band, sortable memory masonry
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
└── server/
    ├── controllers/authController.js
    ├── middleware/auth.js
    ├── models/Entry.js
    ├── models/User.js
    ├── routes/authRoutes.js
    └── index.js
```

---

## Steps to Run Locally

### 1. Prerequisites
- **Node.js 18+** and **npm**
- A **MongoDB** connection string (MongoDB Atlas free tier works)
- An **OpenRouter API key** (for `POST /api/journal` mood analysis)
- A **Google OAuth Client ID** (optional if using email/password auth only)

### 2. Clone and Install Dependencies

```bash
git clone https://github.com/t-s-8/Mind-Garden.git
cd Mind-Garden

cd server && npm install
cd ../client && npm install
```

### 3. Configure Environment Variables

Never commit `.env` files. Create `server/.env` and `client/.env` locally with your own values.

**`server/.env`**

```env
PORT=5050
MONGODB_URI=
JWT_SECRET=
OPENROUTER_API_KEY=
GOOGLE_CLIENT_ID=
CLIENT_URL=http://localhost:5173
FRONTEND_URL=
```

**`client/.env`**

```env
VITE_API_URL=http://localhost:5050
VITE_GOOGLE_CLIENT_ID=
```

> `PORT` defaults to `5050` to avoid the macOS AirPlay conflict on port `5000`.

### 4. Start the Backend and Frontend

In terminal 1 (API server):

```bash
cd server
npm run dev
```

In terminal 2 (Vite client):

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## How to Use Mind Garden

1. **Sign in or register** using Google Sign-In or email/password (minimum 8-character password on signup).
2. **Write or dictate today's entry** in the composer on `/`. Use `Cmd/Ctrl + Enter` or click **Plant** to save.
   - Voice dictation uses the browser's Web Speech API; typing manually stops dictation cleanly so your edits are never overwritten.
   - After saving, the analyzed mood appears inline with a link to view your garden. *(Note: the server currently derives `moodScore` from the entry text via OpenRouter.)*
3. **Explore `/garden`**:
   - **Drag to orbit, scroll to zoom** around your 3D island. Use the bottom-right controls to reset the view, toggle auto-orbit, or expand the hero canvas.
   - **Filter by mood** (`All`, `Radiant`, `Steady`, `Tender`, `Heavy`) using the capsule inside the hero.
   - **Inspect Seasons** — hover, focus, or click any day in the 13-week heatmap table to open that day's entries.
   - **Browse Recent memories** — sort by `Newest` or `Mood`, click any card to read it in full, and choose **Take me to the tree** to fly the camera directly to that tree (automatically clearing a hiding mood filter if needed).

---

## Important Architecture Notes

### 3D Placement Invariant
- One root `garden` group sits at `(0, 0, 0)` with identity rotation and scale `(1, 1, 1)`.
- On load, `useCanonicalIsland` clones `island.glb`, centers its X/Z footprint, grounds `min.y` to `0`, and scales it so `ISLAND_RADIUS = 1.0`.
- Entries store **polar placement** `{ r, theta }` (never raw `x/y/z`). Actual `(x, z)` coordinates use `PLANT_R = 0.82` and a golden-angle Vogel spiral (`MAX_TREES = 120`, crowd-scaled beyond 120).
- `heightAt` raycasts downward onto the island meshes to compute exact surface `y`. Each tree GLB (`young`, `mature`, `elderly`) is normalized by its real bounding box height, centered, grounded to `y = 0`, and sunk by `0.004` so trunks never float.
- `CameraRig` derives distance mathematically from camera FOV and island radius (`dist = (1 / tan(fov / 2)) * 1.25`), guaranteeing clean framing across narrow and wide viewports.

### Mood Buckets

| Bucket | Score | Card Wash | Ink |
| --- | --- | --- | --- |
| **Radiant** | 8–10 | `#E7EFDF` | `#33502F` |
| **Steady** | 6–7 | `#E3EDEA` | `#2B4A43` |
| **Tender** | 4–5 | `#F2E7DA` | `#6B4A2F` |
| **Heavy** | 1–3 | `#EFE2E0` | `#5B3835` |

### API Contract

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/google` | Public | Verify Google credential and issue JWT |
| `POST` | `/api/auth/register` | Public | Register user with bcrypt-hashed password |
| `POST` | `/api/auth/login` | Public | Authenticate user and issue JWT |
| `POST` | `/api/journal` | Bearer JWT | Analyze `{ text }` via OpenRouter and save `Entry` |
| `GET` | `/api/history` | Bearer JWT | Fetch current user's entries sorted newest-first |

Each `Entry` contains: `text`, `moodScore`, `persona`, `color`, `growthScale`, `user`, and `createdAt`.

### Privacy, Security & Performance
- Entries are scoped to the authenticated user's MongoDB `user` ID.
- In-flight history fetches, retries, and journal saves are guarded by session version and active token checks so stale responses cannot leak across accounts or after logout.
- The 3D `GardenCanvas` is lazy-loaded via `React.Suspense` into its own chunk so the initial page bundle stays light.
- The Landing preview uses `frameloop="demand"` and pauses orbit on hover or when `prefers-reduced-motion` is enabled.
- Tree card thumbnails are rendered lazily on a single shared offscreen WebGL renderer and cached in `sessionStorage`, falling back to mood-tinted gradients with subtle SVG noise if capture is unavailable.
- No browser `alert()`, `confirm()`, or `prompt()` dialogs are used anywhere in the UI.
- WebGL context loss keeps `<Canvas>` mounted with a recovery overlay so restored contexts resume automatically.

---

## Build & Verification

```bash
cd client
npm run build     # Production build via Vite
npm run lint      # ESLint check
npm run preview   # Serve the built dist/ bundle locally
```

---

## License

Built as a personal full-stack portfolio project.
