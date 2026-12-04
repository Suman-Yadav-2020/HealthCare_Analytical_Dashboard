# ClinicFlow — learning notes & interview prep

Working notes from building this app. Each topic is a question someone might ask in an
interview, the answer, and the rule of thumb ("do") to remember. For the feature list and
architecture decisions, see the [root README](../README.md).

## Data modeling

**Q: Why store `departmentId` instead of the department name on each appointment?**

The name is a fact about the department, not about each appointment. If every appointment
stored "Cardiology" as text:

- **Renaming is painful.** "Cardiology" → "Cardiac Care" means updating thousands of rows. With an id, you change one row in `departments`.
- **Typos create bad data.** "Cardiology", "cardiology", "Cardiolgy" count as three departments in charts.
- **No integrity check.** A foreign key guarantees every appointment points to a department that exists. Free text has no such guarantee.
- **Smaller and faster.** An integer is cheaper to compare, join, and index than a string.

**Do:** store a foreign key to the thing, not a copy of its name.

## Indexes

**Q: Given a composite index on `(department_id, scheduled_at)`, which queries use it?**

| Query | Uses the index? | Why |
|---|---|---|
| `department_id = 2` | Yes | Filters on the first column of the index |
| `status = 'no-show'` | No | `status` isn't in the index at all |
| `scheduled_at >= '2026-12-01'` | No (in practice) | `scheduled_at` is only the *second* column |

**Why the third one fails — order matters.** The index is sorted by `department_id` first,
then by `scheduled_at` *within each department*:

| department_id | scheduled_at |
|---|---|
| 1 | Dec 1, 09:00 |
| 1 | Dec 1, 09:30 |
| 1 | Dec 2, 09:00 |
| 2 | Dec 1, 10:00 |
| 2 | Dec 3, 14:00 |

Dates are only in order inside each department, so "all appointments from Dec 1" is
scattered across the whole index — Postgres may as well scan the table.

**Analogy:** a phone book sorted by last name, then first name. You can find "Yadav"
fast, or "Yadav, Suman" — but not "everyone named Suman", because first names are only
sorted inside each last name.

This is the **leftmost prefix rule**: a composite index helps queries that filter on its
first column, or on the first column plus the next ones in order.

**Do:** match the index to your most common query pattern. If date-only queries become
common, add a second index on `scheduled_at` alone — but only when a real query needs it
and `EXPLAIN` confirms it, since every index costs write speed.

> **Interview-ready answer:** "A composite index is sorted by its first column, then the
> second within it. So `(department_id, scheduled_at)` serves queries on department, or
> department plus date, but not date alone. That's the leftmost prefix rule."

## Security

**Q: How do you keep an API like this safe?**

- **Validation:** Zod at API boundaries — rejected alternative: trusting client input.
- **SQL injection:** Prisma sends values as parameters, so user input is never glued into the SQL string. With raw SQL, always use parameters instead of string concatenation.
- **Secrets:** the DB URL and API keys stay on the server and in `.env.local`, never in client code.
- **XSS:** React escapes output by default. The risk is `dangerouslySetInnerHTML` — and later, rendering AI output as HTML. Render it as text or sanitized markdown.
- **Auth cookies:** prefer sessions in httpOnly, Secure, SameSite cookies over tokens in localStorage, because scripts can't read httpOnly cookies.
- **Rate limiting:** protects expensive endpoints — especially the AI route, where each call costs money.

**Do:** treat the client as untrusted; validate every input at the server boundary.

> **Interview-ready answer:** "Client-side validation is for UX, but it can be bypassed
> completely, because anyone can call the API directly. So the server validates every
> input at the boundary with Zod, and treats the client as untrusted."

## Caching

**Q: Why is `department` part of the React Query key?**

The key identifies the data. If every filter shared `["appointments"]`, Cardiology and
Neurology would share one cache entry and you'd see the wrong department's rows. Putting
the filter in the key gives each combination its own entry and triggers a fetch when it
changes.

**Do:** every input that changes the result goes in the query key.

## Role scoping

**Q: A doctor only sees their own department's patients — where is that enforced?**

In the Prisma query, never in the UI. The patients list uses a nested filter:
`{ appointments: { some: { departmentId: doc.deptId } } }` — "patients who have
*some* appointment in this department". The detail route applies the same
`some` check and 404s when it fails, which also avoids leaking that the patient
exists at all. Counts (visits, no-shows) are computed only over the in-scope
appointments, so a doctor can't infer other departments' numbers from the
aggregates either.

**Q: What can still leak after the list is scoped?**

The stats. If visits were counted across *all* the patient's appointments, a
Cardiology doctor could read Dermatology's volume from the patient's totals.
Fixing the list but not the aggregates is the classic scoping bug — every
derived number has to come from the same filtered set.

**Do:** scope at the query; scope the aggregates the same way; 404 out-of-scope
detail lookups rather than 403 (don't confirm the resource exists).

## Streaming

**Q: Streaming doesn't make the total response faster, so why does it feel faster?**

- **Time to first token drops** from the whole generation (say 8s) to a second or two.
- **Reading overlaps generating** — the user reads while the model writes, instead of staring at a spinner.
- **They can stop early.** If the answer goes the wrong way, Stop aborts the request — which also saves tokens and money.
- The term for this is **perceived latency**: real time is unchanged, but the experience is faster. Under the hood it's Server-Sent Events — one HTTP response that stays open while the server sends chunks.

**Q: Why does the client send the whole message history on each request, and what's one risk of letting it grow unbounded?**

The model has no memory between calls — history is the only context it gets. The risk is
cost and abuse: each request re-sends everything, so an unbounded history grows token
spend and payload size. We cap it at 20 messages (and 500 chars per question) in the Zod
schema on the server.

**Worth knowing:**

- `useChat` `status` moves through `submitted` → `streaming` → `ready`/`error`. Use it to show "Thinking…", disable submit, or swap Ask for Stop.
- `stop()` aborts the request — stops server work and token spend.
- `message.parts` is a list, not a string (text now, tool results later).
- `aria-live="polite"` lets screen readers announce arriving text.

**Do:** keep the model call on the server — auth, validation and the key never move to the browser.

## Tool calling

**Q: How does the model answer questions about your real data?**

Tools are defined server-side and passed to `streamText`. The model emits a tool call,
the server executes it (Prisma query), the result is fed back into the same stream, and
the model writes the final answer. `stopWhen: stepCountIs(5)` lets it take several
steps — e.g. list departments, then get stats — in one request.

**Q: How do you let a model write to the database safely?**

- The write tool (`bookAppointment`) takes a `confirmed` flag the model may only set
  after the user explicitly confirms in chat.
- The server re-validates anyway: it checks the slot is actually free before inserting —
  never trust a model's arguments.
- Role scoping applies inside tools exactly like the API routes (doctors stay in their department).

**Gotcha worth remembering:** `findFirst({ where: undefined })` returns the *first row*,
not "no match". A scoping helper that passed `where: undefined` silently turned
"all departments" into "the first department". If "no filter" means "no row", return null explicitly.

**Do:** every tool input goes through a Zod schema; treat the model as another untrusted caller.

## Prediction without ML

**Q: You built a no-show "prediction" with no machine learning — how do you defend that?**

A weighted heuristic (patient's past no-show rate + lead time + slot time) is
deterministic, free, and explainable — you can say *why* each row is flagged ("history
of missed visits"). A real model needs training data and serving infra this demo
doesn't have. The seam is one function (`scoreNoShow`): swap its internals for a model
call later and nothing else changes.

**Q: What does a new patient with no history get?**

A **prior** — the clinic-wide no-show rate. Guessing zero would flag every new patient
as safe; guessing high would flag them all as risky. The baseline is the honest answer.

**Gotcha:** after `prisma generate` or a schema change, **restart the dev server** — a
server started before regeneration serves a stale client and throws on new fields
(here: `groupBy` on `patientId` 500'd while every other route looked healthy).

## Generative UI

**Q: What is "generative UI" with tool calls?**

A message is a list of `parts`, not a string — so a tool result can render as a
real component instead of text. Here, the `tool-listDepartments` part renders a
`<select>` of departments; picking one sends it as the next user message and the
booking flow continues. The model emitted a *result*, the UI chose how to render
it. That's the part in the stream: `part.type === "tool-<name>"` + `part.output`.
`tool-result.tsx` takes it further — every tool renders as structured UI:
stats become a badge grid, revenue a mini chart, slots clickable chips that send
the next message, notes a list with per-row Summarize buttons. The model emits
*data*, the client owns *presentation*.

**Q: How does clicking a slot chip "tell" the model which slot you picked?**

It doesn't — the model never sees a click event. The chip calls the same
`sendMessage({ text })` the input box uses: picking `09:30` literally sends
"Book Cardiology on 2026-12-16 at 09:30" as the next user message. Interactive
UI is just a nicer keyboard — everything still flows through the same message
history the model already reads.

## Forecasting without ML

**Q: Why doesn't the LLM compute the revenue forecast?**

Because LLMs are bad at arithmetic — they produce plausible-looking numbers, not
correct ones. The split that works: **code computes** (`buildReport` — monthly
buckets + a least-squares trend line), **the model narrates** (`getRevenueSummary`
returns the same report the chart uses, so the numbers in chat always match the
numbers on screen).

**Q: Why drop the current month before fitting the trend?**

A month that's only 4 days old has ~10% of its revenue. Include it and the trend
line dives; the forecast collapses to zero and the chart looks broken. Dropping
it from the fit and letting the forecast *overlay* the partial month is both more
accurate and nicer to look at. Same trick applies to any metric that accumulates
through a period.

**Q: Least-squares trend vs moving average vs ARIMA?**

Least-squares is 15 lines, has no parameters to tune, and degrades gracefully
(one data point → flat forecast). A moving average can only ever say "like last
month"; ARIMA needs more history than this demo has and a stats library to boot.
Pick the simplest model whose failure modes you can explain.

## Triage without diagnosis

**Q: Why is symptom routing a lookup table instead of letting the model decide?**

Two reasons. **Auditability**: "we route 'numbness' to Neurology" is a rule you can
point to, test, and change deliberately — a model's reasoning is neither. **Safety**:
the tool checks emergency phrases *before* department matching, so "chest pain"
always escalates to ER guidance and can never be silently routed to a Cardiology
booking by a model having a creative day.

**Q: The LLM still writes the reply — what stops it diagnosing anyway?**

The tool's `guidance` field. The system prompt tells the model to pass the tool's
guidance along, and the guidance text itself ends with "not a diagnosis". Even if
the model paraphrases the routing, the disclaimer ships inside the data, not just
in the prompt. Defence in depth: deterministic output + prompt rule + mandatory
disclaimer in the tool's own words.

## Summarization on demand

**Q: Why fetch the note in a tool and summarize in the reply, instead of storing a summary column?**

Summarizing on write means paying tokens for every note, most of which nobody
ever reads — and if you improve the prompt later, all the stored summaries are
stale. On-demand flips it: `summarizeNote` returns the raw body (the model never
touches the DB directly), and the summary is the model's normal streamed text.
Cost follows attention, and the summary is always generated by the current
prompt.

**Q: Why two tools (`listClinicalNotes` + `summarizeNote`) instead of one?**

The user doesn't know note IDs. The list tool returns just enough metadata
(patient, department, preview) to pick one — small payload, no PHI-sized bodies
in context. Then the fetch tool pulls exactly one full note. List-then-fetch is
the same pattern as search-then-read in RAG.

## Testing

**Q: How do you decide what to test at each layer?**

| Layer | Tool | What it tests | How many |
|---|---|---|---|
| Unit | Vitest | Pure logic: Zod schemas, helper functions | Many, fast |
| Component | React Testing Library | A component's behavior as a user sees it | Some |
| End-to-end | Playwright | A full journey in a real browser | A few (5–8) |

**Do:** follow the pyramid — many cheap unit tests, few expensive E2E tests.

## CI ordering

**Q: Why run lint + unit tests before E2E in CI?**

- **It saves cost and time.** E2E is the slowest, most expensive job: it starts Postgres, seeds data, and installs a browser. If lint already failed, running E2E burns minutes on a build you know is broken.
- **Faster signal.** A lint or type error shows up in about a minute, without waiting for E2E.
- **Easier to read failures.** If unit tests are red, fix those first. When E2E fails after `check` passed, the problem is in the integration, not a basic code error.

**Do:** order CI jobs cheap → expensive, and gate the expensive ones with `needs:`.
