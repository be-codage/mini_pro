# SENTINEL — Defense & Security Command Platform

An educational prototype of a military-grade AI command dashboard for defense and security operations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/defense-dashboard run dev` — run the frontend (port 19838)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `GROQ_API_KEY`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS v4 + shadcn/ui (dark military theme)
- API: Express 5, JWT auth (`jsonwebtoken` + `bcryptjs`)
- DB: PostgreSQL + Drizzle ORM
- AI: Groq SDK (`llama-3.3-70b-versatile`) for report generation & conversation summarization
- Maps: React Leaflet with dark CartoDB tiles
- Charts: Recharts
- State: Zustand (auth token), TanStack Query (server state)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/src/routes/` — all Express route handlers
- `artifacts/api-server/src/lib/` — auth (JWT), groq service
- `artifacts/defense-dashboard/src/pages/` — all frontend pages
- `artifacts/defense-dashboard/src/hooks/use-auth.ts` — Zustand auth store
- `lib/db/src/schema/` — Drizzle ORM schema (users, incidents, alerts, reports, messages, detections)
- `lib/api-spec/openapi.yaml` — source-of-truth API contract
- `lib/api-client-react/src/generated/` — generated hooks & Zod schemas (do not edit)

## Architecture decisions

- JWT stored in `localStorage` under key `defense_token`; injected into every API call via `setAuthTokenGetter` in the custom-fetch module
- Orval-generated hooks use TanStack Query v5; passing `query` options requires `as any` cast since `UseQueryOptions` requires `queryKey` in v5
- Incident trend chart uses correlated subqueries (not JOINs) to avoid cross-join overcounting
- Groq reports route generates structured JSON (summary, threatAssessment, recommendedActions) and stores in the DB
- Simulated YOLO detection runs server-side with randomized objects; no real CV model needed for the prototype

## Product

- **Dashboard** — live stats (incidents, alerts, system health), 7-day trend chart, critical alerts feed, recent activity log
- **Incident Registry** — full CRUD with status filters, search, and a "Log Incident" dialog
- **Surveillance** — upload or URL-input image → simulated YOLO detection with confidence bars and detection logs
- **Intelligence Reports** — select an incident → Groq AI generates structured threat analysis report
- **Secure Comms** — direct messaging between operators with Groq AI conversation summarization
- **Tactical Map** — React Leaflet dark map with color-coded incident markers and popups

## Seed credentials

| Role | Email | Password |
|------|-------|----------|
| Commander | commander@sentinel.mil | password123 |
| Analyst | analyst@sentinel.mil | password123 |
| Operator | operator@sentinel.mil | password123 |

## Gotchas

- Always rebuild the API server after route changes (`restart_workflow "artifacts/api-server: API Server"`)
- After OpenAPI spec changes run `pnpm --filter @workspace/api-spec run codegen` before touching frontend hooks
- Leaflet requires the CSS import `leaflet/dist/leaflet.css` and icon URL overrides (already in `map.tsx`)
