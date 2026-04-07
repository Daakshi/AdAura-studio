# AdAura — Complete Product & Workflow Reference Document
# Version: 1.0 | Date: April 2026 | For: AI Agents, Developers, Stakeholders

---

## 1. PRODUCT OVERVIEW

**AdAura** is an AI-powered advertisement video generation platform. It enables any business owner or marketer to create professional short-form social media ad videos (Instagram Reels / YouTube Shorts) by simply uploading their product images and going through a guided 8-step workflow. No video editing skills, studio, or production crew required.

**Core value proposition:**
Upload product → choose an avatar model → AI composes a professional ad image → AI writes the script → Google Veo3 generates video clips → clips are merged → download ready-to-post ad.

**Target output:** Vertical 9:16 (1080×1920) short-form ad video (~18–24 seconds), broken into 3 segments — Hook, Body, CTA.

---

## 2. TECHNOLOGY STACK

| Layer       | Technology                           | Purpose                                |
|-------------|--------------------------------------|----------------------------------------|
| Frontend    | React 18, Vite, Tailwind CSS         | UI, routing, workflow pages            |
| Animations  | Framer Motion                        | Page transitions, hover effects        |
| Alerts      | SweetAlert2                          | Premium toast/modal alerts             |
| Auth UI     | @react-oauth/google                  | Google OAuth 2.0 login button          |
| Backend     | Python 3.10, FastAPI                 | REST API, AI orchestration             |
| Database    | MySQL 8.0                            | All persistent data                    |
| Auth        | JWT (HS256) + Google OAuth 2.0       | Session management                     |
| AI — Text   | Google Gemini 2.5 Flash (TEXT_API_KEY)  | Script generation, vision prompts   |
| AI — Image  | Gemini 2.5 Flash Image (IMAGE_API_KEY) | Ad image generation (needs billing) |
| AI — Video  | Google Veo3 / Vertex AI              | Short video clip generation            |
| Video Merge | FFmpeg (backend)                     | Concatenate three clips into one       |

**Ports:**
- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`

---

## 3. REPOSITORY STRUCTURE

```
AdAura/
├── index.html
├── package.json              ← React 18 + Vite project config
├── tailwind.config.js
├── vite.config.js
├── PRODUCT.md                ← This file
├── Backend/
│   └── main.py               ← Single-file FastAPI app (all routes, DB, AI logic)
├── public/
│   └── assets/
│       ├── images/
│       │   └── avatars/
│       │       ├── female/   ← 7 local PNG/JPEG avatar images
│       │       └── male/     ← 7 local PNG avatar images
│       └── videos/           ← Demo ad videos shown on Landing Page
└── src/
    ├── App.jsx               ← Route definitions
    ├── main.jsx              ← React entry point
    ├── index.css
    ├── context/
    │   └── AdauraContext.jsx ← Global state (productId, avatar, script, video clips, etc.)
    ├── services/
    │   └── api.js            ← All fetch() wrappers to FastAPI backend
    ├── components/
    │   ├── auth/
    │   │   ├── Login.jsx / Login.css
    │   │   ├── Register.jsx / Register.css
    │   │   ├── ForgotPassword.jsx
    │   │   └── ProtectedRoute.jsx
    │   ├── common/
    │   │   ├── ProgressStepper.jsx   ← 8-step progress bar used on all workflow pages
    │   │   ├── Button.jsx
    │   │   ├── ShimmerCard.jsx       ← Skeleton loader cards
    │   │   ├── AvatarPreviewCard.jsx
    │   │   └── GenderSelectionCard.jsx
    │   └── layout/
    │       ├── AppLayout.jsx         ← Wraps all protected routes
    │       ├── Navbar.jsx
    │       └── WorkflowLayout.jsx    ← Premium dark bg + stepper shared by all workflow steps
    └── pages/
        ├── LandingPage/              ← Public marketing page
        ├── ProductDetailsPage/       ← Step 1
        ├── GenderAvatarSelection/    ← Steps 2+3 (combined on one page)
        ├── CombinedImage/            ← Step 4
        ├── ScriptGeneration/         ← Step 5
        ├── VideoGeneration/          ← Step 6 (Storyboard)
        ├── Preview/                  ← Step 7
        ├── Export/                   ← Step 8
        ├── ProjectsPage/             ← Dashboard / all projects
        └── Profile/                  ← User settings
```

---

## 4. AUTHENTICATION SYSTEM

### 4.1 Methods
- **Email/Password** — bcrypt hashed passwords, JWT returned on login/register
- **Google OAuth 2.0** — Frontend uses `@react-oauth/google` access token flow; backend endpoint `/auth/google/token` upserts user and returns JWT
- **Forgot Password** — UI exists (ForgotPassword.jsx) but backend reset endpoint is not yet implemented

### 4.2 JWT
- Algorithm: HS256
- Expiry: configurable via `JWT_EXPIRE_MINUTES` env var (default 1440 = 1 day)
- Stored: `localStorage` key `adaura_token`
- User info stored: `localStorage` key `adaura_user`
- Session flag: `sessionStorage` key `isLoggedIn`

### 4.3 Database: `users` table
```
id, first_name, last_name, email (UNIQUE), password_hash (nullable for Google users),
contact, google_id (UNIQUE nullable), picture_url, created_at
```

### 4.4 Auth Endpoints
| Method | Endpoint           | Description                        |
|--------|--------------------|------------------------------------|
| POST   | /auth/register     | Create account, returns JWT + user |
| POST   | /auth/login        | Login, returns JWT + user          |
| POST   | /auth/google/token | Google OAuth upsert, returns JWT   |
| GET    | /auth/profile      | Get current user (JWT required)    |
| PUT    | /auth/profile      | Update name/contact (JWT required) |

### 4.5 Route Protection
`ProtectedRoute.jsx` checks `localStorage.adaura_token`. If missing, redirects to `/login` with `location.state.from` so the user is returned to their intended page after login.

---

## 5. GLOBAL STATE — AdauraContext

All workflow state is held in `AdauraContext.jsx` and made available via the `useAdaura()` hook.

| State Key           | Type          | Description                                                    |
|---------------------|---------------|----------------------------------------------------------------|
| `productId`         | number\|null  | ID of the active `ai_products` record; persisted to sessionStorage |
| `productData`       | object\|null  | Form data from Step 1                                          |
| `maxCompletedStep`  | number        | Highest step completed; persisted; unlocks stepper navigation  |
| `selectedAvatar`    | object\|null  | `{ imageUrl, gender }` chosen by user                          |
| `compositionData`   | object\|null  | `{ composedImageUrl }` from Step 4                             |
| `selectedScript`    | object\|null  | Full script object (hook/body/cta) chosen in Step 5            |
| `selectedVariation` | number\|null  | Variation index (always 1 in current implementation)           |
| `videoClips`        | object\|null  | `{ hook, body, cta }` data URLs from Step 7                    |
| `mergedVideoUrl`    | string\|null  | Final merged MP4 data URL                                      |
| `resetContext()`    | function      | Clears all state + sessionStorage (new project)                |

**Important:** State is in-memory only (except `productId` and `maxCompletedStep` which survive page refresh via sessionStorage). When a user refreshes mid-workflow, individual pages re-hydrate from the backend using `fetchProduct(productId)`.

---

## 6. THE 8-STEP WORKFLOW

Every step uses `WorkflowLayout` which provides:
- Deep dark background (`#020617`) with animated gradient blur at the top
- `ProgressStepper` showing all 8 steps with completed/current/locked states
- Consistent Framer Motion page transitions

---

### Step 1 — Product Details (`/product-details`)
**Component:** `ProductDetailsPage/index.jsx`
**DB action:** `POST /api/products`

User fills in:
- **Product name** (e.g. "Nike Air Max")
- **Description** (free text)
- **Primary product image** (upload, converted to base64 data URL)
- **Additional product images** (optional)
- **Platform** — Instagram Reels or YouTube Shorts
- **Target audience** — choose from 8 presets (e.g. "Gen Z Trendsetters", "Tech Early Adopters", "High-Income Professionals", etc.)

On Continue:
1. All images are converted to base64 data URLs on the frontend
2. `createProduct()` is called → `POST /api/products`
3. Backend inserts into `ai_products` with `status = 'pending'`
4. Returns `{ product: { id, ... } }`
5. `productId` saved to context + sessionStorage

**Data stored in DB:** `product_type`, `product_image` (base64), `extra_product_images` (JSON array of base64), `product_description`, `target_audience`, `platform`, `user_id`, `status = 'pending'`

---

### Steps 2+3 — Gender & Avatar Selection (`/gender`)
**Component:** `GenderAvatarSelection/index.jsx`
**DB action:** `PUT /api/products/{id}/avatar`

A **single unified page** that handles both gender selection and avatar selection without navigating away.

- Sub-step A: User picks **gender** (Male / Female / Non-Binary)
- Sub-step B: Avatars for that gender load from local static files in `public/assets/images/avatars/{gender}/`

Available avatars (7 per gender, served as local file paths):
- Female: `avatar_f1.png` through `avatar_f8.jpeg`
- Male: `avatar_m1.png` through `avatar_m7.png`

On Continue:
1. Selected avatar image is fetched and converted to base64 data URL
2. `saveAvatarToProduct()` → `PUT /api/products/{id}/avatar`
3. Backend stores `avatar_gender`, `avatar_image` (base64), `avatar_source_url`, `status = 'avatar_selected'`
4. Navigates to `/compose`

---

### Step 4 — AI Image Composition (`/compose`)
**Component:** `CombinedImage/index.jsx`
**DB action:** `POST /api/products/{id}/generate-image`

This step uses **two sequential Gemini AI calls:**

**Call 1 — Vision Prompt Builder** (TEXT_API_KEY, free AI Studio):
- Sends both the product image AND avatar image to `Gemini 2.5 Flash`
- Instructs Gemini to classify the product into one of 4 categories:
  - **Category A** — Wearable on feet (shoes, sneakers, heels, boots)
  - **Category B** — Wearable on body (clothes, jacket, saree, suit, dress)
  - **Category C** — Wearable accessory (watch, sunglasses, jewellery, hat, bag)
  - **Category D** — Non-wearable (gadget, headphones, skincare, food, drink, phone)
- Also determines if the product is gender-appropriate for the chosen avatar
- Writes a precise image generation prompt (180–250 words) describing exact pose/interaction
- Pose logic by category:
  - Shoes + matching gender → avatar seated with shoes visible
  - Clothes + matching gender → standing wearing the item
  - Accessory + matching gender → wearing naturally
  - Opposite gender + any wearable → holding/presenting like a brand ambassador
  - Non-wearable (any gender) → natural interaction (hold phone, wear headphones, etc.)
- Always ends with a NEGATIVE prompt list

**Call 2 — Image Generation** (IMAGE_API_KEY, Google Cloud with billing):
- Sends product image + avatar image + the vision prompt to `Gemini 2.5 Flash Image`
- Returns the generated composite advertisement image as a base64 data URL
- Retry policy: 4 attempts with exponential backoff (10s, 20s, 40s, 60s) on 429/503

**Regeneration:** User can regenerate the image **once** per project. Tracked in `used_regeneration.compose`.

**DB update:** `generated_image` (base64), `generated_prompt`, `image_prompt`, `status = 'image_generated'`

---

### Step 5 — Script Generation (`/script`)
**Component:** `ScriptGeneration/index.jsx`
**DB action:** `POST /api/products/{id}/generate-scripts`

User selects a **tone** from 10 options:
- Emotional/Relatable, Professional/Corporate, Energetic/Excited, Educational/Informative,
  Urgent/Sales Focus, Authentic/Raw UGC, Luxury/Elegant, Minimal/Modern, Humorous/Fun, Fast-Paced/Viral

**AI Call** (TEXT_API_KEY, free Gemini vision):
- Sends the **generated ad image** + product metadata + selected tone to `Gemini 2.5 Flash`
- Returns a JSON array with 1 script variation:

```json
[{
  "variation": 1,
  "tone": "relatable",
  "hook": "...",
  "hook_word_count": 14,
  "body": "...",
  "body_word_count": 17,
  "cta": "...",
  "cta_word_count": 15
}]
```

**Clip timing design:**
| Segment | Clip Length | Silence | Dialogue | Pace     | Word Count |
|---------|-------------|---------|----------|----------|------------|
| Hook    | ~8s         | 3s      | 5s       | ~3 wps   | 12–15 words |
| Body    | ~8s         | 1s      | 7s       | ~2.5 wps | ~17 words  |
| CTA     | ~8s         | 2s      | 6s       | ~2.5 wps | ~15 words  |
| **Total** | **~24s raw** | | **18s content** | | |

**Script locking:** Once video generation is submitted, scripts cannot be regenerated (enforced by status check).

**DB update:** `video_scripts` (JSON), `status = 'scripts_generated'`

---

### Step 6 — Storyboard / Video Jobs (`/video-gen`)
**Component:** `VideoGeneration/index.jsx`
**DB actions:** `POST /api/products/{id}/generate-veo3-prompts` then `POST /api/products/{id}/generate-videos`

**Phase 1 — Veo3 Prompt Generation:**
- One Gemini call per scene (3 total) builds a detailed cinematic Veo3 directorial prompt
- Global visual DNA enforced across all 3 clips:
  - Same model, same outfit throughout
  - Warm neutral palette (cream, beige, ivory, soft warm grey)
  - Soft diffused natural or studio lighting
  - Calm, premium, editorial aesthetic
  - NO running, jumping, fast movement, dramatic camera moves, action poses

Per-scene directorial configs:

| Scene | Setting | Lighting | Framing | Camera Movement |
|-------|---------|----------|---------|----------------|
| Hook  | Clean white/neutral studio, empty negative space | Soft cool-neutral from front-left 45° | Tight medium shot, 50mm, shallow DOF | Fully static |
| Body  | Warm airy interior, large window, cream sofa | Warm natural window light from left | Wider medium shot, 35mm | Extremely slow push-in over 8s |
| CTA   | Same warm room, more blurred background | Warmest/most golden, almost golden hour | Medium close-up, 85mm, very shallow DOF | Fully static |

End of each clip detail:
- **Hook end:** 2s confident eye contact hold → subtle exhale, lips close
- **Body end:** naturally settle hands, hold warm open smile
- **CTA end:** hold warm smile 0.5s → camera tilts to tight product close-up → gentle fade

**Phase 2 — Submit Veo3 Jobs:**
- All 3 clips submitted to Google Veo3 concurrently via Vertex AI
- Returns Long Running Operation (LRO) names for each clip
- DB update: `veo_operations` (JSON), `status = 'video_generating'`
- Frontend auto-navigates to `/preview`

---

### Step 7 — Preview & Regeneration (`/preview`)
**Component:** `Preview/index.jsx`
**DB actions:** `GET /api/products/{id}/video-status` (polling), `POST /api/products/{id}/regenerate-clip`

**Polling:**
- Response shape: `{ overall: 'processing'|'complete', clips: { hook, body, cta: { status, video_url } } }`
- Each clip transitions independently: `loading → ready` or `error/rai_filtered`
- On completion: `veo_videos` (JSON with base64 data URLs) saved, `status = 'videos_generated'`

**Per-clip regeneration:**
- User can regenerate any individual clip **once**
- `POST /api/products/{id}/regenerate-clip` with `{ scene_key: 'hook'|'body'|'cta' }`
- Returns HTTP 409 if limit already used for that clip
- Backend uses a per-product async lock to prevent race conditions
- Tracked in `used_regeneration.clips` array in DB

---

### Step 8 — Export (`/export`)
**Component:** `Export/index.jsx`
**DB actions:** `POST /api/products/{id}/merge-videos`, `POST /api/products/{id}/export`

On page mount, `mergeVideos()` is called immediately:
- Backend runs FFmpeg to concatenate hook + body + cta clips sequentially
- Returns `{ video_url: 'data:video/mp4;base64,...' }` — the complete merged ad
- DB update: `merged_video` (base64), `status = 'video_merged'`

User sees:
- Meta panel: Product name, Format (H.264 MP4), Ratio (9:16), Platform
- Full video player with the final merged ad
- Download button → triggers programmatic `<a download>` → file saved as `adaura-ad.mp4`
- Download triggers `markExported()` → `POST /api/products/{id}/export` → `status = 'exported'`

---

## 7. PROJECTS DASHBOARD (`/projects`)

**Component:** `ProjectsPage/index.jsx`
**API:** `GET /api/user-products` (JWT required)

Shows all `ai_products` belonging to the logged-in user, sorted newest first (by `updated_at`).

Each **ProjectCard** displays:
- Thumbnail cycling through all product images every 2.5s if multiple
- Product name (from `product_type`)
- Status badge
- "Resume" button

**Status → Resume Route mapping:**
| Status                   | Resume Route |
|--------------------------|--------------|
| pending                  | /gender      |
| avatar_selected          | /compose     |
| image_generated          | /script      |
| completed (legacy)       | /script      |
| scripts_generated        | /video-gen   |
| veo3_prompts_generated   | /preview     |
| video_generating         | /preview     |
| videos_generated         | /preview     |
| video_merged             | /export      |
| exported                 | /export      |

When user resumes a project:
1. `resetContext()` clears any stale state from a previous project
2. `setProductId(project.id)` activates the project
3. `setMaxCompletedStep(statusToMaxStep(project.status))` restores the stepper
4. Navigate to the resume route

---

## 8. DATABASE SCHEMA

### Primary Table: `ai_products` (the entire AI pipeline lives here)

```sql
id                   INT AUTO_INCREMENT PK
user_id              INT                     -- FK → users.id, nullable
product_type         VARCHAR(255)            -- product name / type
product_image        LONGTEXT                -- base64 data URL of primary product image
extra_product_images JSON                    -- array of additional base64 data URLs
product_description  TEXT
target_audience      VARCHAR(255)
platform             VARCHAR(50)             -- 'Instagram' | 'YouTube'
avatar_gender        VARCHAR(20)             -- 'male' | 'female'
avatar_image         LONGTEXT                -- base64 data URL of selected avatar
avatar_source_url    VARCHAR(500)            -- original local path for resume matching
status               VARCHAR(50)             -- see state machine below
generated_prompt     TEXT                    -- vision prompt written by Gemini
image_prompt         TEXT                    -- same as generated_prompt
generated_image      LONGTEXT                -- base64 data URL of AI-composed ad image
video_scripts        JSON                    -- array of script variation objects
veo3_prompts         JSON                    -- array of 3 Veo3 scene prompt objects
veo_operations       JSON                    -- Vertex AI LRO operation names
veo_videos           JSON                    -- { hook: { video_url }, body: ..., cta: ... }
merged_video         LONGTEXT                -- base64 data URL of final merged MP4
used_regeneration    JSON                    -- { compose: bool, clips: ['hook', 'cta'] }
created_at           DATETIME
updated_at           DATETIME ON UPDATE CURRENT_TIMESTAMP
```

### Status State Machine
```
pending
  └→ avatar_selected          (Step 2+3 complete)
      └→ image_generated       (Step 4 complete)
          └→ scripts_generated (Step 5 complete)
              └→ video_generating         (Step 6 jobs submitted)
                  └→ videos_generated     (all 3 Veo3 LROs done)
                      └→ video_merged     (FFmpeg merge done)
                          └→ exported     (user downloaded)
```

### `users` table
```sql
id, first_name, last_name, email (UNIQUE), password_hash (nullable for Google users),
contact, google_id (UNIQUE nullable), picture_url, created_at
```

### Secondary Tables (partially used — created in DB but pipeline primarily uses `ai_products`)
- `projects` — project metadata (user_id, title, thumbnail_url, status, current_step)
- `workflow_products` — product form data linked to a project
- `product_images` — individual product images
- `avatars` — avatar catalogue
- `compositions` — AI-composed image records
- `scripts` — detailed script records
- `videos` — individual video clip records
- `exports` — export records

> **Note for AI agents:** All active pipeline state is stored in `ai_products`. The secondary tables are part of a planned v2 relational structure and are not actively used by the current frontend/API.

---

## 9. COMPLETE API ENDPOINT REFERENCE

### Authentication
| Method | Endpoint              | JWT Required | Description                             |
|--------|-----------------------|--------------|-----------------------------------------|
| POST   | /auth/register        | No           | Create account → `{ token, user }`      |
| POST   | /auth/login           | No           | Login → `{ token, user }`               |
| POST   | /auth/google/token    | No           | Google OAuth upsert → `{ token, user }` |
| POST   | /auth/google          | No           | Google ID token verify + upsert         |
| GET    | /auth/profile         | Yes          | Get current user object                 |
| PUT    | /auth/profile         | Yes          | Update first_name / last_name / contact |

### Products / Pipeline
| Method | Endpoint                                  | JWT      | Description                                      |
|--------|-------------------------------------------|----------|--------------------------------------------------|
| GET    | /api/products                             | No       | All products (admin/debug)                       |
| GET    | /api/user-products                        | Yes      | Current user's products, newest first            |
| GET    | /api/products/{id}                        | No       | Single product by id                             |
| POST   | /api/products                             | Optional | Create product (Step 1) → `{ product }`          |
| PUT    | /api/products/{id}                        | No       | Full product update                              |
| DELETE | /api/products/{id}                        | No       | Delete product                                   |
| PUT    | /api/products/{id}/avatar                 | No       | Save avatar selection (Steps 2+3)                |
| POST   | /api/products/{id}/generate-image         | No       | Run AI image generation (Step 4) → `{ image_url }` |
| POST   | /api/products/{id}/generate-scripts       | No       | Run AI script generation (Step 5) → `{ scripts }` |
| POST   | /api/products/{id}/generate-veo3-prompts  | No       | Build Veo3 scene prompts (Step 6a)               |
| POST   | /api/products/{id}/generate-videos        | No       | Submit Veo3 LRO jobs (Step 6b)                   |
| GET    | /api/products/{id}/video-status           | No       | Poll LRO status → `{ overall, clips }`           |
| GET    | /api/products/{id}/get-videos             | No       | Get saved video clips from DB                    |
| POST   | /api/products/{id}/regenerate-clip        | No       | Regen one clip; 409 if limit reached             |
| POST   | /api/products/{id}/merge-videos           | Optional | FFmpeg merge → `{ video_url }`                   |
| POST   | /api/products/{id}/export                 | Optional | Mark project as exported                         |

All image and video data is transferred and stored as **base64 data URLs**. No cloud file storage is used — all binary data lives in MySQL LONGTEXT columns.

---

## 10. FRONTEND ROUTING

| Route              | Component              | Protected | Description                       |
|--------------------|------------------------|-----------|-----------------------------------|
| /                  | LandingPage            | No        | Marketing landing page            |
| /login             | Login                  | No        | Email/Password + Google login     |
| /register          | Register               | No        | Registration form                 |
| /forgot-password   | ForgotPassword         | No        | Password reset (UI only for now)  |
| /projects          | ProjectsPage           | Yes       | Dashboard — all user projects     |
| /profile           | Profile                | Yes       | User info + sign out              |
| /product-details   | ProductDetailsPage     | Yes       | Step 1                            |
| /gender            | GenderAvatarSelection  | Yes       | Steps 2+3                         |
| /compose           | CombinedImage          | Yes       | Step 4                            |
| /script            | ScriptGeneration       | Yes       | Step 5                            |
| /video-gen         | VideoGeneration        | Yes       | Step 6                            |
| /preview           | Preview                | Yes       | Step 7                            |
| /export            | Export                 | Yes       | Step 8                            |
| *                  | Navigate to /          | No        | Global fallback redirect          |

---

## 11. ENVIRONMENT VARIABLES

### Frontend (`.env`)
```env
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
```

### Backend (`.env`)
```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=adaura
DB_USER=root
DB_PASSWORD=yourpassword
JWT_SECRET=change_this_to_a_random_long_string
JWT_EXPIRE_MINUTES=1440
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
TEXT_API_KEY=AIza...    # Free Google AI Studio key — Gemini 2.5 Flash (vision capable)
IMAGE_API_KEY=AIza...   # Google Cloud key with billing — needed for image generation
```

> `GEMINI_API_KEY` is accepted as a legacy fallback for both `TEXT_API_KEY` and `IMAGE_API_KEY`.

---

## 12. AI KEY ARCHITECTURE

Two separate API keys are used deliberately:

| Key            | Source                           | Model                    | Purpose                          | Cost    |
|----------------|----------------------------------|--------------------------|----------------------------------|---------|
| TEXT_API_KEY   | Free Google AI Studio            | gemini-2.5-flash         | Vision prompts, script writing   | Free    |
| IMAGE_API_KEY  | Google Cloud project (billing)   | gemini-2.5-flash-image   | Generating composite ad images   | Paid    |

Google Veo3 (video generation) is accessed via Vertex AI and uses the Google Cloud project credentials separately.

---

## 13. REGENERATION LIMITS

| Feature                 | Limit       | Tracked In                          |
|-------------------------|-------------|-------------------------------------|
| Ad image regeneration   | 1× per project | `used_regeneration.compose = true` |
| Hook clip regeneration  | 1× per project | `used_regeneration.clips` array     |
| Body clip regeneration  | 1× per project | `used_regeneration.clips` array     |
| CTA clip regeneration   | 1× per project | `used_regeneration.clips` array     |
| Script regeneration     | Unlimited   | Locked only after video submission  |

Exceeding a limit returns **HTTP 409** from the backend.

---

## 14. ERROR HANDLING

### Backend
- All DB operations: `try/except MySQLError` → HTTP 503
- Gemini API 429 (rate limit): exponential backoff retry — 4 attempts at 10s, 20s, 40s, 60s
- Gemini API 400: raises `RuntimeError` with fix instructions (usually wrong API key)
- Gemini API 403: raises `RuntimeError` about billing requirement
- Regeneration limit exceeded: HTTP 409
- Concurrent regenerate requests: per-product `asyncio.Lock` prevents race conditions

### Frontend
- All alerts use `Swal.fire()` with `premium-swal-popup` CSS class
- Styling: 24px rounded corners, glassmorphism backdrop-filter, Outfit font
- Alert background/text dynamically matches current dark/light theme
- Success alerts: auto-dismiss after 2s with animated gradient progress bar
- Error alerts: confirm button with "Try Again" text

---

## 15. DESIGN SYSTEM

### Brand Colors (workflow pages)
```
Background:  #020617  (deep navy black)
Surface:     #0f172a
Purple:      #8b5cf6 / #a855f7
Blue:        #3b82f6
Pink:        #ec4899
Text main:   #ffffff
Text sub:    #94a3b8
Border:      rgba(148, 163, 184, 0.25)
```

### Landing Page (Neon Nightshade palette)
```
Background:  #0d0c1b
Surface:     #17142d
Coral:       #ff5757
Teal:        #00f0ff
Lemon:       #ffe156
```

### Typography
- Font: **'Outfit'** (Google Fonts), sans-serif, used across all pages
- Auth pages: `'Outfit'` loaded via CSS

### Animated Gradient (titles + buttons)
```css
background: linear-gradient(270deg, #60a5fa, #a855f7, #ec4899, #a855f7, #60a5fa);
background-size: 600% 600%;
animation: waveGradient 10s ease-in-out infinite;
```

### Workflow Page Top Bar
```css
background: linear-gradient(90deg, #104d5d 0%, #421658 50%, #5e1428 100%);
/* Fades out at the bottom via mask-image */
```

---

## 16. LANDING PAGE

- Public marketing page at `/`
- Interactive logo with per-letter blur/glow hover effect (distance-based falloff)
- Masonry-style media grid showing sample Veo3 ad videos and AI-generated images
- CTA buttons:
  - "Start for Free" → `/register`
  - "Sign In" → `/login`
- Demo videos served from `public/assets/videos/` (local MP4 files)

---

## 17. KNOWN BEHAVIORS & EDGE CASES

1. **State persistence on refresh:** `productId` and `maxCompletedStep` survive page refreshes via sessionStorage. All other context state is re-hydrated from `fetchProduct(productId)` on each page mount.

2. **Project resume:** When a user clicks "Resume" on the dashboard, `resetContext()` is called first to prevent stale state from a previous project leaking into the resumed one.

3. **Video polling memory leaks:** Preview page uses `setInterval` refs (`pollRef`, `initPollRef`) that are cleared on component unmount.

4. **Stepper navigation:** Users can navigate backward through any step ≤ `maxCompletedStep`. Forward navigation is locked until the current step is completed.

5. **Script/storyboard locking:** Individual pages check `isLocked` flag (set when backend status is in `['video_generating', 'videos_generated', 'video_merged', 'exported']`) and disable editing controls.

6. **Only 1 script variation:** Despite the DB field being `video_scripts` (a JSON array), the current implementation requests and returns exactly 1 variation at index 1. The Gemini prompt previously requested 3 variations but this was reduced.

7. **No cloud storage:** All images and videos are stored as base64 data URLs in MySQL LONGTEXT columns. For production scale, migration to cloud object storage (e.g. Google Cloud Storage) is required.

8. **Optional auth on product creation:** `POST /api/products` extracts `user_id` from the JWT header if present, but does not reject unauthenticated requests. `GET /api/user-products` requires JWT and filters by user.

9. **Legacy `completed` status:** Some early records were incorrectly set to `completed` after image generation. A migration SQL statement in `init_db()` corrects these to `image_generated`. Both statuses map to the `/script` resume route in the frontend.

---

## 18. SETUP & RUN COMMANDS

```bash
# ── Frontend ──────────────────────────────────
npm install
cp .env.example .env        # add VITE_GOOGLE_CLIENT_ID
npm run dev                 # http://localhost:5173

npm run build               # production build → dist/
npm run preview             # preview prod build locally

# ── Backend ───────────────────────────────────
cd Backend
python3.10 -m venv venv
source venv/bin/activate
pip install fastapi uvicorn mysql-connector-python passlib \
    python-jose python-dotenv httpx google-auth
cp .env.example .env        # fill in all values
uvicorn main:app --reload --port 8000  # http://localhost:8000

# ── MySQL ─────────────────────────────────────
# Create the database — all tables are auto-created by init_db() on backend startup
mysql -u root -p -e "CREATE DATABASE adaura;"
```

---

## 19. COMPLETE USER JOURNEY (End-to-End)

```
① User visits /
   → Landing page with animated logo and demo ad videos

② User clicks "Start for Free"
   → /register → fills name, email, password, contact
   → JWT stored in localStorage → redirected to /projects

③ /projects (empty dashboard)
   → Clicks "New Project" → navigates to /product-details

④ STEP 1 (/product-details)
   User fills: product name, description, images, platform, target audience
   → Backend creates ai_products row with status='pending'
   → productId saved to context + sessionStorage

⑤ STEPS 2+3 (/gender)
   User selects gender → avatar grid loads → selects avatar
   → Backend saves avatar_gender + avatar_image (base64)
   → status='avatar_selected'

⑥ STEP 4 (/compose)
   User clicks "Compose Image"
   → Gemini Vision analyzes both images, writes generation prompt (~15–30s)
   → Gemini Image generates the composite ad image (~60–180s, up to 4 retries)
   → Result displayed — user can regenerate once if unsatisfied
   → status='image_generated'

⑦ STEP 5 (/script)
   User selects tone → clicks Generate Script
   → Gemini analyzes the generated ad image and writes 1 script (hook/body/cta)
   → User reviews and selects it to proceed
   → status='scripts_generated'

⑧ STEP 6 (/video-gen)
   User reviews storyboard (script + scene descriptions per clip)
   → Clicks "Generate Videos"
   → Gemini builds 3 cinematic Veo3 scene prompts (one per clip)
   → 3 Google Veo3 LRO jobs submitted concurrently
   → Frontend auto-navigates to /preview
   → status='video_generating'

⑨ STEP 7 (/preview)
   Page polls /video-status every few seconds
   → Each of the 3 clips (Hook, Body, CTA) appears as it finishes rendering
   → User can preview each clip individually
   → User can regenerate any clip once (409 if already used)
   → When all 3 are ready, user clicks Export
   → status='videos_generated'

⑩ STEP 8 (/export)
   Backend FFmpeg merges hook + body + cta into one seamless MP4
   → User sees final video preview
   → Clicks Download → file saved as adaura-ad.mp4
   → status='exported'

⑪ /projects dashboard
   Project appears with status 'exported'
   → User can resume any past project at the step they left off
   → User can start a new project from scratch
```

---

## 20. SERVICES API REFERENCE (src/services/api.js)

All frontend API calls are centralized in `api.js`. Key exported functions:

```javascript
getToken()                          // reads JWT from localStorage
logout()                            // clears auth storage, redirects to /login
fetchAvatars(gender)                // returns local avatar list for given gender
createProduct({ name, description, targetAudience, platform, imageUrls })
saveAvatarToProduct(productId, { gender, imageUrl })
generateAdImage(productId)          // → { composedImageUrl }
generateScripts(productId, tone)    // → array of script objects
fetchProduct(productId)             // → full ai_products row
generateVeo3Prompts(productId, variation)
generateVideos(productId)
getVideoStatus(productId)           // → { overall, clips: { hook, body, cta } }
regenerateClip(productId, sceneKey) // throws 'LIMIT_REACHED:...' on 409
getVideos(productId)                // → { clips: { hook, body, cta } }
mergeVideos(productId, force)       // → { video_url }
markExported(productId)
fetchProjects()                     // → normalized array for ProjectsPage
```

---

*Document generated: April 5, 2026 | AdAura v0.1.0*
