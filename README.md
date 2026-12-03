# ClinicFlow

![CI](https://github.com/Suman-Yadav-2020/HealthCare_Analytical_Dashboard/actions/workflows/ci.yml/badge.svg)

A patient-flow analytics dashboard for clinic managers, built with synthetic data only.
It shows wait times, appointments and no-show rates by department, and will include an AI "Ask your data" panel.
**Stack:** Next.js (App Router), TypeScript, Tailwind + shadcn/ui, React Query, Zustand, Postgres, Playwright.
**Status:** In progress. Live demo: _coming soon_
**Disclaimer:** Demo project. All data is synthetic, and no real patient information is used.

## Problem

Clinic managers track wait times and no-shows across spreadsheets, so slow departments
are noticed late. ClinicFlow gives one live view of patient flow by department, plus
plain-language questions about the data.

**In scope:** department KPIs, appointment trends, filtered patient table, AI questions over the data.
**Out of scope:** real patient records, billing, scheduling changes, medical advice.

## Architecture

```mermaid
flowchart LR
  UI[Dashboard UI<br/>Client Components] -->|filter change| Z[Zustand<br/>UI state]
  Z -->|part of query key| RQ[React Query<br/>cache]
  RQ -->|GET /api/appointments?department=| API[Next.js Route Handler]
  API --> D[mock-data.ts<br/>synthetic appointments]
```

**Data flow:** the user picks a department filter, which is stored in Zustand. The filter becomes part of the React Query key, so React Query fetches (or reuses a cached result for) `/api/appointments?department=...`. The Route Handler filters on the server and returns JSON.

**Data layer:** `src/lib/mock-data.ts` generates 20 synthetic appointments (department, date, status, wait time). The API route is the only code that reads it, so swapping in Postgres later changes one file, not the UI.

Decision Chosen Rejected Why
API layer Next.js Route Handlers Separate Express/Fastify server One repo and one deploy for a project this size. The API is small, so a second server adds hosting and CORS work with no benefit. Easy to extract later if needed.
Filtering On the server via ?department= Fetch everything, filter in the browser The browser should only receive the rows it needs. Client-side filtering doesn't scale once the data grows, and it can expose rows a user shouldn't see.
Data source (for now) Synthetic mock data module Real DB from day one Lets me build and test the UI and caching first, with no real patient data. The data access sits behind one function, so Postgres replaces it later.

department is in the queryKey because the key identifies the data. If every filter used ["appointments"], Cardiology and Neurology would share one cache entry, and you'd see the wrong department's data. Putting the filter in the key gives each combination its own entry and triggers a fetch when it changes.

First, add these rows to your README decisions table now that Postgres works:

Decision Chosen Rejected Why
Database Postgres MongoDB Appointments and departments are relational, so foreign keys keep the data consistent. pgvector later lets RAG live in the same database.
ORM Prisma Raw SQL / Drizzle Readable schema, generated types, and versioned migrations. Drizzle is a fair alternative if I needed closer SQL control.
Index Composite on (department_id, scheduled_at) No index / separate indexes Matches the dashboard's main query (department, then date range). Slower writes are acceptable for a read-heavy app.

Write the "Why" cells in your own words.

Other security basics to know for interviews

Validation: Zod at API boundaries, rejected: trusting client input
It saves cost and time. E2E is the slowest and most expensive job: it starts Postgres, seeds data, and installs a browser. If lint or a unit test already failed, running E2E would burn several minutes on a build you know is broken. (Public repos get free CI minutes, but private repos have a monthly limit, and it's good practice either way.)
You get a faster signal. A lint or type error shows up in about a minute, without waiting for E2E.
Failures are easier to read. If the unit tests are red, you fix those first. When E2E fails after check passed, you know the problem is in the integration, not a basic code error.
