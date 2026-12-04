# ClinicFlow

![CI](https://github.com/Suman-Yadav-2020/HealthCare_Analytical_Dashboard/actions/workflows/ci.yml/badge.svg)

A patient-flow analytics dashboard for clinic managers, built with synthetic data only.
It shows wait times, appointments and no-show rates by department, plus an AI "Ask your data" panel.

**Stack:** Next.js (App Router), TypeScript, Tailwind + shadcn/ui, React Query, Zustand, Postgres + Prisma, Auth.js, Vercel AI SDK, Vitest, Playwright.
**Status:** In progress. Live demo: _coming soon_
**Disclaimer:** Demo project. All data is synthetic, and no real patient information is used.

## Problem

Clinic managers track wait times and no-shows across spreadsheets, so slow departments
are noticed late. ClinicFlow gives one live view of patient flow by department, plus
plain-language questions about the data.

**In scope:** department KPIs, appointment trends, filtered patient table, AI questions over the data.
**Out of scope:** real patient records, billing operations, editing/cancelling appointments, medical advice.

## Features

- **Dashboard pages** — overview, appointments, and patients views, filterable by department.
- **Patient records** — `/patients` lists every patient with visit counts and no-show rate; `/patients/[id]` shows their appointments (with risk badges) and clinical notes. Appointment rows link through to the patient.
- **Server-filtered API** — `GET /api/appointments?department=` returns only the rows asked for.
- **No-show risk scoring** — upcoming appointments get a low/medium/high risk badge (heuristic: patient history + lead time + slot time).
- **Revenue forecasting** — `/revenue` charts monthly billed/collected/outstanding plus a 3-month linear-trend forecast; KPI cards for billed, collected, outstanding, collection rate.
- **AI "Ask your data"** — `POST /api/ask` streams plain-text answers (Vercel AI SDK + Google Gemini) and calls tools to answer from live data: `listDepartments`, `getAppointmentStats`, `getRevenueSummary`, `getAvailableSlots`, `bookAppointment`, `routeSymptoms`, `listClinicalNotes`, `summarizeNote`.
- **Clinical-note summarization** — `summarizeNote` fetches a note's full text server-side on demand; the model summarizes it as streamed bullets. `listClinicalNotes` lists recent notes to pick from.
- **Symptom triage** — the `routeSymptoms` tool maps described symptoms to the best-fit department with deterministic keyword matching; red-flag phrases escalate to emergency guidance instead of a booking.
- **Generative UI** — tool results render as components, not text: department `<select>`, stats badge grid, mini revenue chart, clickable slot chips, notes list with Summarize buttons, triage alert cards, booking confirmation cards (`tool-result.tsx`).
- **Auth with roles** — credentials sign-in; `ADMIN` sees all departments, `DOCTOR` is locked to their own.
- **Postgres + Prisma** — `Department`, `User`, `Patient`, `Appointment`, `Invoice`, `ClinicalNote` models with migrations and seed data.
- **Tests + CI** — Vitest unit tests, Playwright E2E; GitHub Actions runs lint/types/unit first, E2E second.

## Architecture

```mermaid
flowchart LR
  UI[Dashboard UI<br/>Client Components] -->|filter change| Z[Zustand<br/>UI state]
  Z -->|part of query key| RQ[React Query<br/>cache]
  RQ -->|GET /api/appointments?department=| API[Next.js Route Handler]
  API -->|auth + Zod validation| P[Prisma]
  P --> DB[(Postgres)]
  UI2[Ask panel] -->|POST /api/ask| API2[Route Handler]
  API2 -->|auth + Zod validation| AI[Google Gemini<br/>streaming]
```

**Data flow:** the user picks a department filter, stored in Zustand. The filter is part
of the React Query key, so React Query fetches (or reuses a cached result for)
`/api/appointments?department=...`. The Route Handler checks the session, validates the
query with Zod, applies role-based scoping (doctors only see their own department), and
returns JSON from Postgres via Prisma.

## Decisions

| Decision        | Chosen                                           | Rejected                                | Why                                                                                                                                       |
| --------------- | ------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| API layer       | Next.js Route Handlers                           | Separate Express/Fastify server         | One repo and one deploy for a project this size. Easy to extract later if needed.                                                         |
| Filtering       | On the server via `?department=`                 | Fetch everything, filter in the browser | The browser should only receive the rows it needs; client-side filtering doesn't scale and can expose rows a user shouldn't see.          |
| Database        | Postgres                                         | MongoDB                                 | Appointments and departments are relational, so foreign keys keep the data consistent. pgvector later lets RAG live in the same database. |
| ORM             | Prisma                                           | Raw SQL / Drizzle                       | Readable schema, generated types, and versioned migrations. Parameterized queries mean user input is never glued into SQL.                |
| Index           | Composite on `(department_id, scheduled_at)`     | No index / separate indexes             | Matches the dashboard's main query (department, then date range). Slower writes are fine for a read-heavy app.                            |
| Auth            | Auth.js credentials + JWT cookie, bcrypt hashes  | OAuth provider / tokens in localStorage | Demo needs role scoping with no external provider. Sessions live in httpOnly cookies that scripts can't read.                             |
| Validation      | Zod at every API boundary                        | Trusting client input                   | Client-side validation is bypassable — anyone can call the API directly, so the server validates everything.                              |
| Query cache key | `["appointments", department, limit]`            | Single `["appointments"]` key           | The key identifies the data; each filter combo gets its own cache entry instead of sharing one wrong result.                              |
| AI transport    | Streaming (SSE) via the AI SDK                   | Waiting for the full response           | Much faster time to first token — users see the answer building instead of a spinner.                                                     |
| Model access    | Server route with auth, validation and token cap | Calling the model from the browser      | Keeps the key private and enforces access, input limits and cost controls on the server.                                                  |
| Tool calling    | Server-side tools in `streamText` (`stopWhen: stepCountIs(5)`) | Client-side tools | Tools query Prisma, so they must run where role scoping and the DB live. The model emits a call, the server executes it, the result goes back into the same stream. |
| Booking writes  | `confirmed` flag in the tool schema              | Interactive approval plumbing           | The model can only book after the user confirms in chat; the server re-checks the slot is free anyway — never trust the model's arguments. |
| Slot availability | Derived from existing appointments (9-17, 30-min grid) | Doctor schedule table | One less model to maintain for a demo; a real clinic would store per-doctor rosters.                                                      |
| No-show prediction | Heuristic score in the API: patient no-show rate + lead time + slot time | ML service / LLM-per-row | Deterministic, free, and every weight is explainable. New patients get the clinic-wide rate as a prior. Swap the scorer for a model call later if it earns it. |
| Revenue forecast | Least-squares trend over billed months, computed in TypeScript | LLM does the math | LLMs hallucinate numbers — the model narrates `buildReport`'s output, it never computes it. The in-progress month is dropped from the fit so partial data doesn't drag the trend. |
| Symptom triage   | Keyword routing tool returns the department; the model only narrates | Model picks the department | A model improvising triage is a liability. Code decides, so routing is auditable and red-flag phrases always escalate to emergency guidance — never a polite cardiology booking. |
| Note summarization | Fetch-then-summarize tool: DB returns the note, model summarizes in its reply | Summarize on write / store summaries | Summaries are generated only when asked, so nothing is spent on notes nobody reads, and the summary always reflects the latest prompt — no stale stored text. |
| Tool result rendering | `tool-result.tsx` renders each `tool-*` message part as a component (select, chips, cards, chart) | Plain text dump of tool JSON | A message is a list of parts, not a string — so results can be interactive. Slot chips and Summarize buttons send the next user message, keeping the whole flow inside the chat. The model emits data; the client owns presentation. |

## Run it

```bash
cd clinicflow
npm install
cp .env.example .env.local   # fill in DATABASE_URL, AUTH_SECRET, GOOGLE_GENERATIVE_AI_API_KEY
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

Sign-in lives at `/login`. Credentials are **fake demo users**, seeded by
`npx prisma db seed` — do not reuse them anywhere real:

| Email                    | Password    | Role   | Sees            |
| ------------------------ | ----------- | ------ | --------------- |
| `admin@clinicflow.test`  | `admin123`  | ADMIN  | All departments |
| `doctor@clinicflow.test` | `doctor123` | DOCTOR | Cardiology only |

Passwords are bcrypt-hashed in `User.passwordHash`; sessions are JWTs in an
Auth.js cookie. `AUTH_SECRET` must be set in `.env.local` (see `.env.example`).

**Why AI here?** The KPI cards and charts use plain queries. The "Ask your data" panel exists for questions
a fixed UI can't anticipate. The model chooses from a small set of validated, role-scoped tools and never
writes SQL, so answers come from real data and permissions are enforced in code.
Learning notes and interview-prep Q&A live in [clinicflow/README.md](clinicflow/README.md).
