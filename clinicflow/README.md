This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

Why store departmentId instead of the name

The department name is a fact about the department, not about each appointment. If every appointment row stored "Cardiology" as text:

Renaming is painful. To change "Cardiology" to "Cardiac Care," you'd update thousands of appointment rows. With an id, you change one row in departments.
Typos create bad data. "Cardiology," "cardiology," and "Cardiolgy" would count as three departments in your charts.
No integrity check. A foreign key guarantees every appointment points to a department that exists. Free text has no such guarantee.
Smaller and faster. An integer takes less space than a string and is cheaper to compare, join, and index.

The answers
Query Uses the index? Why

1. department_id = 2 Yes It filters on the first column of the index
2. status = 'no-show' No status isn't in the index at all
3. scheduled_at >= '2026-12-01' No (in practice) scheduled_at is in the index, but it's the second column
   Why #3 fails: the order matters

Being "part of the index" isn't enough. The index is sorted by department_id first, then by scheduled_at within each department. Here is the sorted structure again:

department_id scheduled_at
1 Dec 1, 09:00
1 Dec 1, 09:30
1 Dec 2, 09:00
2 Dec 1, 10:00
2 Dec 3, 14:00

The dates are only in order inside each department. Dec 1 appears in department 1 and again in department 2, so the dates are scattered through the index. To find "all appointments from Dec 1 onward" without a department, Postgres would have to look through the whole index, which saves almost nothing over scanning the table.

Analogy: a phone book sorted by last name, then first name. You can quickly find "Yadav" (first column), or "Yadav, Suman" (both columns). You can't quickly find everyone named "Suman", because first names are only sorted inside each last name.

This is called the leftmost prefix rule: a composite index helps queries that filter on its first column, or on the first column plus the next ones in order.

What to do if you needed #3

If the dashboard also ran date-only queries often (say, "all appointments today across departments"), you'd add a second index on scheduled_at alone. That's an extra write cost, so you'd add it only when a real query needs it and EXPLAIN confirms it.

Interview-ready answer

"A composite index is sorted by its first column, then the second within it. So (department_id, scheduled_at) serves queries on department, or department plus date, but not date alone. That's the leftmost prefix rule."

Validation: Zod at API boundaries, rejected: trusting client input

SQL injection: Prisma sends values as parameters, so user input is never glued into the SQL string. With raw SQL, always use parameters instead of string concatenation.
Secrets: the DB URL and API keys stay on the server and in .env.local, never in client code.
XSS: React escapes output by default. The risk is dangerouslySetInnerHTML, and later, rendering AI output as HTML. Render it as text or sanitized markdown.
Auth cookies: prefer sessions in httpOnly, Secure, SameSite cookies over tokens in localStorage, because scripts can't read httpOnly cookies.
Rate limiting: protects expensive endpoints (especially the AI route, where each call costs money).
Interview-ready answer

"Client-side validation is for UX, but it can be bypassed completely, because anyone can call the API directly. So the server validates every input at the boundary with Zod, and treats the client as untrusted."

## Demo auth

Sign-in lives at `/login`. Credentials are **fake demo users**, seeded by
`npx prisma db seed` — do not reuse them anywhere real:

| Email                    | Password    | Role   | Sees            |
| ------------------------ | ----------- | ------ | --------------- |
| `admin@clinicflow.test`  | `admin123`  | ADMIN  | All departments |
| `doctor@clinicflow.test` | `doctor123` | DOCTOR | Cardiology only |

Passwords are bcrypt-hashed in `User.passwordHash`; sessions are JWTs in an
Auth.js cookie. `AUTH_SECRET` must be set in `.env.local` (see `.env.example`).

The testing pyramid

Layer Tool What it tests How many
Unit Vitest Pure logic: Zod schemas, helper functions Many, fast
Component React Testing Library A component's behavior as a user sees it Some
End-to-end Playwright A full journey in a real browser A few (5-8)
