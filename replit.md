# SENTINEL — Defense & Security Command Platform

An educational prototype of a military-grade AI command dashboard for defense and security operations. Built with a full-stack monorepo: React + Vite frontend, Express/TypeScript backend, PostgreSQL database, and Groq AI for real vision-based threat detection, report generation, and conversation analysis.

---

## Quick Start

### Required Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string |
| `GROQ_API_KEY` | Groq AI API key (vision + text models) |
| `SESSION_SECRET` | JWT signing secret |

### Run Commands

```bash
pnpm --filter @workspace/api-server run dev       # Start API server (port 8080)
pnpm --filter @workspace/defense-dashboard run dev # Start frontend (port 19838)
pnpm run typecheck                                 # Full TypeScript check
pnpm --filter @workspace/api-spec run codegen     # Regenerate API hooks from OpenAPI spec
pnpm --filter @workspace/db run push              # Push DB schema changes (dev only)
```

### Seed Credentials

| Role | Email | Password |
|------|-------|----------|
| Commander | `commander@sentinel.mil` | `password123` |
| Analyst | `analyst@sentinel.mil` | `password123` |
| Operator | `operator@sentinel.mil` | `password123` |

---

## Features

### Dashboard
- Live stats: total incidents, active alerts, system health score
- 7-day incident trend chart (Recharts, correlated subquery to avoid overcounting)
- Critical alerts feed with priority badges
- Recent activity log

### Incident Registry
- Full CRUD: create, view, update status, delete incidents
- Status filter tabs: All / New / Investigating / Resolved
- Search by title
- "Log Incident" dialog with location and description fields

### Surveillance & AI Threat Detection
- **Image Scan tab** — paste a URL or upload a file for AI analysis
- **Live Cam tab** — activate webcam, capture frames, and scan in real time
  - Manual "Capture & Scan" or "Auto Scan" mode (repeats every 8 seconds)
- Powered by Groq `meta-llama/llama-4-scout-17b-16e-instruct` (vision model)
- Each scan returns: scene summary, per-object threat level + confidence + description
- HIGH/CRITICAL detections auto-create an incident and alert in the database
- Detection history log at the bottom of the page

### Intelligence Reports
- Select any incident → Groq `llama-3.3-70b-versatile` generates a structured report
- Report sections: Executive Summary, Threat Assessment, Recommended Actions
- Reports are stored in the database and viewable any time

### Secure Comms
- Direct operator-to-operator messaging
- Groq AI conversation summarization (highlights decisions and action items)
- Message history per conversation thread

### Tactical Map
- React Leaflet with dark CartoDB tiles
- Color-coded incident markers by status (blue = new, orange = investigating, green = resolved)
- **Threat Heatmap layer** — concentric glow rings sized and colored by incident confidence/status
  - Critical 🔴 / High 🟠 / Medium 🟡 / Low 🔵
- Toggle buttons to show/hide heatmap and markers independently
- HUD panel: hotspot count, zone count, per-level breakdown

### Real-Time Alert Polling
- Background hook polls `/api/alerts` every 12 seconds across all protected pages
- NEW high/critical alerts fire toast notifications wherever the operator is
- Seen alert IDs persisted in `localStorage` — no duplicate notifications across refreshes

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Monorepo | pnpm workspaces | Package management and shared libraries |
| Runtime | Node.js 24, TypeScript 5.9 | Type-safe full-stack JavaScript |
| Frontend | React 19 + Vite | Fast SPA with HMR |
| Styling | Tailwind CSS v4 + shadcn/ui | Dark military theme, component library |
| Routing | Wouter | Lightweight client-side routing |
| Server state | TanStack Query v5 | Caching, mutations, polling |
| Global state | Zustand | JWT token store |
| Backend | Express 5 | REST API server |
| Database | PostgreSQL + Drizzle ORM | Type-safe SQL, schema-as-code |
| AI — Vision | Groq `llama-4-scout-17b-16e-instruct` | Real image threat detection |
| AI — Text | Groq `llama-3.3-70b-versatile` | Reports, conversation summarization |
| Auth | JWT (`jsonwebtoken` + `bcryptjs`) | Stateless signed tokens |
| Maps | React Leaflet + CartoDB dark tiles | Interactive tactical map |
| Charts | Recharts | Dashboard trend charts |
| API Contract | OpenAPI YAML + Orval codegen | Auto-generates typed React Query hooks |
| Validation | Zod v4 + drizzle-zod | Runtime schema validation |
| Build | esbuild | Fast CJS bundle for API server |
| Logging | Pino + pino-http | Structured JSON request logging |

---

## Project Structure

```
artifacts/
├── api-server/src/
│   ├── index.ts                  Entry point — binds Express to PORT
│   ├── app.ts                    Middleware setup (CORS, body parser 20MB limit, pino-http)
│   ├── lib/
│   │   ├── auth.ts               JWT sign/verify + requireAuth middleware
│   │   ├── groq.ts               All Groq AI: vision detection, report generation, summarization
│   │   ├── logger.ts             Pino singleton logger
│   │   └── yolo.ts               DetectionObject type definition
│   └── routes/
│       ├── auth.ts               POST /login, POST /register, GET /me
│       ├── alerts.ts             GET / POST / DELETE /alerts
│       ├── dashboard.ts          GET /dashboard/stats (correlated subquery trend chart)
│       ├── incidents.ts          Full CRUD /incidents
│       ├── messages.ts           Send/list messages + AI summarization
│       ├── reports.ts            POST /reports → Groq generates JSON report → stored in DB
│       └── surveillance.ts       POST /detect → Groq vision → saves detection, creates incidents/alerts
│
└── defense-dashboard/src/
    ├── App.tsx                   Router, QueryClient, Toaster, ProtectedRoute wiring
    ├── pages/
    │   ├── login.tsx             JWT login form
    │   ├── register.tsx          New operator registration
    │   ├── dashboard.tsx         Stats cards, trend chart, alerts feed, activity log
    │   ├── incidents.tsx         CRUD table with status filters and search
    │   ├── surveillance.tsx      Image upload + Live Cam + AI detection results
    │   ├── reports.tsx           Select incident → AI generates structured report
    │   ├── communication.tsx     Operator messaging + AI summarize
    │   └── map.tsx               Leaflet tactical map + threat heatmap layer
    ├── components/
    │   ├── layout/AppLayout.tsx  Sidebar + AlertPoller mount (runs on all protected pages)
    │   ├── layout/Sidebar.tsx    Nav links, user display, logout
    │   └── auth/ProtectedRoute.tsx  Redirects to /login if no JWT token
    └── hooks/
        ├── use-auth.ts           Zustand store — JWT token get/set/clear
        ├── use-toast.ts          shadcn toast hook
        └── use-alert-poller.ts   Polls /alerts every 12s, fires toast for new HIGH/CRITICAL

lib/
├── db/src/schema/
│   ├── users.ts                  users table (id, name, email, passwordHash, role)
│   ├── incidents.ts              incidents table (title, description, status, location, lat/lng, confidence)
│   ├── alerts.ts                 alerts table (incidentId, alertType, priority, message)
│   ├── reports.ts                reports table (incidentId, summary, threatAssessment, actions)
│   ├── messages.ts               messages table (senderId, recipientId, content)
│   └── detections.ts             detections table (detections JSONB, threshold)
├── api-spec/openapi.yaml         Source-of-truth REST API contract
└── api-client-react/src/generated/
    ├── api.ts                    Auto-generated TanStack Query hooks (DO NOT EDIT)
    └── api.schemas.ts            Auto-generated Zod schemas + TypeScript types (DO NOT EDIT)
```

---

## Architecture Decisions

- **JWT in localStorage** under key `defense_token`; injected into every API call via `setAuthTokenGetter` in the custom-fetch module
- **TanStack Query v5 + Orval**: passing `query` options to generated hooks requires `as any` cast — `UseQueryOptions` requires `queryKey` in v5 but Orval doesn't include it
- **Correlated subqueries** used in the dashboard trend chart to avoid cross-join overcounting when aggregating incidents with alerts
- **Groq vision** (`llama-4-scout`) receives images as `image_url` content blocks — works for both public URLs and base64 data URIs. `response_format: { type: "json_object" }` is set to force valid JSON output
- **Body limit** set to `20mb` on `express.json()` and `express.urlencoded()` to handle base64-encoded image payloads from the surveillance scanner
- **Webcam frames** are downscaled to max 960px width and compressed at JPEG 65% quality before sending to the API (~200–400KB per frame)
- **Alert polling** marks all existing alerts as "seen" on first load so operators aren't flooded with old notifications on login
- **Heatmap** uses React Leaflet `CircleMarker` with three concentric rings per point — no external heatmap library needed

---

## Gotchas

- Always restart the API server workflow after any route or server-side change
- After editing `openapi.yaml`, run codegen before touching frontend hooks: `pnpm --filter @workspace/api-spec run codegen`
- Leaflet needs `leaflet/dist/leaflet.css` imported and icon URLs overridden (both done in `map.tsx`)
- The tactical map only shows incidents that have `latitude` and `longitude` set — manually log incidents with coordinates to populate the map and heatmap
- Live cam detection requires browser camera permission — HTTPS or localhost only
