---
name: sfm-architecture
description: SFM (Sports Facility Management) codebase architecture, folder placement, strict TypeScript type separation, Server/Client boundaries, component and layout composition, security/stability patterns, and Next.js 16 documentation workflow. Read before planning, creating, or modifying any page, layout, component, API route, service, database schema, or type in this project (โครงสร้างโปรเจกต์, วางไฟล์ตรงไหน, แยก type, แยก client server, ความปลอดภัย, อ่าน Next.js docs).
---

# SFM Project Architecture & Engineering Guide

Use this skill alongside `project-guidelines` (no edits without permission, strict TypeScript, read Next.js docs), `sfm-design-system` (colors, fonts, UI primitives, `lucide-react` icons), and `git-team-workflow` (branching from `dev` + PR flow).

**Tech Stack Baseline (verified from `package.json` & `next.config.ts`):**
Next.js `16.4.5` (App Router, `cacheComponents: true`, `partialPrefetching: true`, Turbopack, `proxy.ts`), React `19.3`, TypeScript `5` (`strict: true`, path alias `@/*` -> `./*`), Tailwind CSS v4, `@base-ui/react` + `shadcn` (`base-nova`), `lucide-react`, Drizzle ORM (`mysql2` / TiDB), `jose` (HS256 JWT), `bcryptjs`.

---

## 1. Mandatory Next.js 16 Docs Check (Read First — Never Guess)

This project runs **Next.js 16.4.5** with breaking changes (`proxy.ts` instead of `middleware.ts`, `cacheComponents: true`, `partialPrefetching: true`, async `cookies()`/`headers()`/`params`/`searchParams`, `LayoutProps<"/">`).

Before designing or writing Next.js code — or whenever uncertain about an API, file convention, or caching rule:

1. **Check exact local docs first** in `node_modules/next/dist/docs/` (guaranteed to match installed `16.4.5`):

| Topic | Local Doc Path (`node_modules/next/dist/docs/...`) |
|---|---|
| Index & overview | `index.md`, `01-app/index.md` |
| Project structure & conventions | `01-app/01-getting-started/02-project-structure.md` |
| Layouts & Pages (`LayoutProps`, `PageProps`) | `01-app/01-getting-started/03-layouts-and-pages.md` |
| Server vs Client Components | `01-app/01-getting-started/05-server-and-client-components.md` |
| Fetching & Mutating Data | `01-app/01-getting-started/06-fetching-data.md`, `07-mutating-data.md` |
| Caching & Revalidating (`use cache`) | `01-app/01-getting-started/08-caching.md`, `09-revalidating.md` |
| Route Handlers (`route.ts`) | `01-app/01-getting-started/15-route-handlers.md` |
| Proxy (`proxy.ts`, replaces Middleware) | `01-app/01-getting-started/16-proxy.md` |
| Auth + Cache Components (`<Suspense>`) | `01-app/02-guides/authentication-with-cache-components.md`, `authentication.md` |
| Data Security & Taint/DAL boundaries | `01-app/02-guides/data-security.md` |
| Partial Prefetching | `01-app/02-guides/adopting-partial-prefetching.md` |

2. **Verify against official docs** at `https://nextjs.org/docs` if additional context or latest guidance is needed.

---

## 2. Directory Map: What Goes Where & How to Import

Always use the `@/*` path alias (configured in `tsconfig.json` & `components.json`) instead of deep relative paths like `../../../`.

| Path | Responsibility | Runtime | Example Files |
|---|---|---|---|
| `proxy.ts` | Optimistic request interception, route-level auth/role redirects (`matcher` config) | Server (Proxy) | `proxy.ts` |
| `app/layout.tsx` | Root HTML shell (`lang="th"`, Google Fonts `Bai_Jamjuree` & `Anuphan`, `globals.css`, base `metadata`) | Server | `app/layout.tsx` |
| `app/(public)/` | Public & shared authenticated pages wrapped by `app/(public)/layout.tsx` (`Navbar` + `Footer`) | Server pages | `page.tsx`, `login/`, `register/`, `profile/` |
| `app/(protect)/` | Role-restricted back-office routes (`/admin`, `/staff`, `/coach`). Give dedicated dashboard layout(s) rather than public Navbar/Footer | Server pages | `admin/page.tsx`, `staff/page.tsx`, `coach/page.tsx` |
| `app/api/<domain>/` | Thin HTTP Route Handlers (`route.ts`): origin/rate-limit/session/JSON checks -> call `services/` -> `jsonOk`/`jsonError` | Server | `api/auth/login/route.ts`, `api/me/route.ts` |
| `app/components/ui/` | Reusable low-level UI primitives (`@base-ui/react`, `cva`, `cn`, `@theme` tokens) | Shared / Client | `Button.tsx`, `Card.tsx`, `input.tsx`, `label.tsx`, `checkbox.tsx` |
| `app/components/` (top-level) | Global shell components used by layouts | Client / Server | `Navbar.tsx`, `Footer.tsx` |
| `app/components/<feature>/` | Feature-scoped UI & interactive workspaces (`auth/`, `landing/`, `profile/`, etc.) | Server or Client (leaf) | `auth/AuthShowcasePanel.tsx`, `auth/LoginForm.tsx`, `profile/ProfileWorkspace.tsx` |
| `services/<domain>.ts` | **Data Access Layer (DAL) & business logic**: input parsing, domain rate-limit, Drizzle queries, DTO mapping, `ServiceResult<T>` | **Server-only** | `services/auth.ts`, `services/user.ts` |
| `db/drizzle.ts` & `db/schema/` | Drizzle MySQL client & schema tables (`tb_*` naming). Migrations generated to `drizzle/` via `drizzle.config.ts` | **Server-only** | `db/schema/users.ts`, `db/schema/facilities.ts` |
| `lib/` | Cross-cutting utilities split cleanly by runtime (see Section 6) | Server-only / Shared / Client | `lib/http.ts`, `lib/rate-limit.ts`, `lib/auth/*`, `lib/draft-storage.ts`, `lib/<domain>/*`, `lib/utils.ts` |
| `types/` | Shared domain types, DTOs, `ServiceResult<T>`, and UI prop contracts (`types/ui/`) | Type-only | `types/auth.ts`, `types/ui/Card.ts` |
| `public/` | Static files served from `/` (`asset/`, `authasset/`, `.glb`, `.gif`) | Static | `public/authasset/feild.svg` |

### Request / Data Flow (Strict Layering)
```text
Browser / Client Component
   ──▶ fetch("/api/...") [same-origin, HttpOnly cookie]
         ──▶ app/api/<domain>/route.ts   (HTTP boundary: Origin, IP Rate Limit, Session, JSON Body)
               ──▶ services/<domain>.ts  (Business Logic & DAL: parse unknown, Domain checks, Drizzle DB, DTO)
                     ──▶ db/drizzle.ts + db/schema/*
```
- **Never query `db` directly inside `app/api/**/route.ts` or UI components.** Always go through `services/<domain>.ts`.
- **Never place business rules or password/token crypto inside `route.ts`.** Keep Route Handlers thin and uniform.

---

## 3. Coding Principles

1. **Strict TypeScript (`no any`)**:
   - Never use `any`. Accept external/untrusted payloads as `unknown` and narrow with explicit runtime type guards (`typeof`, `Array.isArray`, field checks, `val is MyType`).
   - Use `import type` for type-only imports (`import type { NextRequest } from "next/server"`).
   - Mark DTOs, input payloads, and shared constants `readonly` / `Readonly<Record<...>>` / `as const`.
2. **Discriminated Unions Over Throwing for Expected Errors**:
   - Services return `ServiceResult<T>` (`{ ok: true; data: T }` or `{ ok: false; status: number; message: string; retryAfterSeconds?: number }`) instead of throwing strings or leaking DB exceptions.
   - Parsers return `{ ok: true; data: Input } | { ok: false; message: string }` (or `Input | null` for opaque auth failure).
3. **Explicit DB Column Selection**:
   - Always pass an explicit column object to `db.select({ ... })` in Drizzle. Never use unfiltered `db.select()` on tables with sensitive columns (e.g., `tb_users.password`).
4. **Thai User-Facing Copy (Safe Generic Errors) + Structured Server Logs**:
   - **Never expose exact internal failure reasons or sensitive existence details to users** (e.g., do NOT return messages like `"พบ username ที่มีอยู่แล้วในระบบ"`, `"เบอร์โทรซ้ำในระบบ"`, SQL constraints, or stack traces). Always return safe, generic Thai messages to the client (e.g., `"เกิดข้อผิดพลาดในการดำเนินการ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง"`), and log the exact root cause on the server only with a scoped tag: `console.error("[api/<route>][METHOD] unexpected_error", error)`.
   - Avoid leaving debug `console.log` statements in production code.
5. **Design System Compliance**:
   - Style strictly with Tailwind v4 `@theme` tokens (`bg-brand-blue`, `bg-brand-yellow`, `bg-card`, `font-primary`, `font-secondary`), compose classes with `cn` from `@/lib/utils`, and use `lucide-react` icons only. Check `sfm-design-system` before building UI.

---

## 4. Type Separation Strategy (`types/`)

Organize types into **4 distinct tiers** so database internals never bleed into UI props or client bundles:

1. **DB Schema Types (Single Source of Truth)** — in `types/<domain>.ts` via `import type` from `db/schema/*`:
   ```ts
   import type { tb_users } from "@/db/schema/users";
   export type UserRecord = typeof tb_users.$inferSelect;
   export type UserRole = UserRecord["role"];
   ```
   - Deriving enums and column types from Drizzle schemas prevents drift between DB and app code.
2. **Domain Inputs, DTOs & Service Contracts** — in `types/<domain>.ts`:
   - `*Input` (`LoginInput`, `UpdateProfileInput`): validated, normalized server inputs.
   - `*DTO` (`AuthUserDTO`, `UserProfileDTO`): safe, JSON-serializable payloads sent across the server-client boundary (omit secrets like `password`; convert `Date` to ISO `string | null`).
   - `SessionPayload`: minimal JWT claims (`sub`, `role`).
   - `ServiceResult<T>`: standard service return envelope.
3. **Shared UI Primitive Types** — in `types/ui/<Component>.ts` (e.g., `types/ui/Card.ts`, `types/ui/Button.ts`, `types/ui/MenuItem.ts`, `types/ui/Section.ts`):
   - Variant unions (`CardVariant`, `CardSize`, `CardFont`), shared navigation/section item types, and reusable primitive prop interfaces (`CardProps`, `StatCardProps`).
   - For `@base-ui/react` + `cva` primitives (`Button.tsx`), `Primitive.Props & VariantProps<typeof variants>` is also idiomatic.
4. **Component-Local UI State Types** — co-located inside the component file:
   - Form state (`LoginFormValues`, `LoginFormErrors`), transient loading states (`LoadState`), and single-use API response guards stay in their own component unless reused by 2+ components.

---

## 5. Component & Layout Composition

### Layout Nesting Tree
```text
app/layout.tsx                      [Server] <html>, fonts, globals.css, default metadata
├── app/(public)/layout.tsx         [Server] <Navbar /> + {children} + <Footer />
│   ├── app/(public)/page.tsx       [Server] Composes landing/* sections inside <main>
│   ├── app/(public)/login/page.tsx [Server] Metadata + <main> composing AuthShowcasePanel [Server] + LoginForm [Client]
│   ├── app/(public)/register/...   [Server] Metadata + <main> composing AuthShowcasePanel [Server] + RegisterForm [Client]
│   └── app/(public)/profile/...    [Server] Metadata + <main> container wrapping ProfileWorkspace [Client]
└── app/(protect)/...               [Server] Back-office routes (/admin, /staff, /coach) — add dedicated role layout here
```

### Composition Rules
- **Thin `page.tsx` files**: A `page.tsx` must stay a Server Component that exports `metadata: Metadata`, renders the page-level `<main>` shell/grid, and composes feature components from `@/app/components/<feature>/`.
- **Feature Workspace Pattern**: For complex interactive pages (like `/profile`), create one orchestrator Client Component (`ProfileWorkspace.tsx`) that owns shared fetch/submit state and composes focused presentational/form sub-components (`ProfileIdentityHeader`, `ProfileDetailsForm`, `ProfilePasswordForm`) built from `@/app/components/ui/*`.
- **Mix Server + Client Cleanly**: Keep static panels/headers (like `AuthShowcasePanel.tsx`) as Server Components and mount Client Components (`LoginForm.tsx`) beside them inside the Server `page.tsx` — never mark an entire page `"use client"` just because one form is interactive.
- **Cross-Component Client State Sync**: Use lightweight custom events in `lib/auth/client-events.ts` (`notifyAuthChanged` / `AUTH_CHANGED_EVENT`) when client mutations (login/logout/profile update) must refresh global shell UI like `Navbar` alongside `router.refresh()`.
- **Extract Reusable Client Logic into `lib/` (Never Mix Storage/Logic into UI Components)**: Anticipate reuse across future features and roles (`admin`, `staff`, `coach`, public forms). Any `localStorage`/`sessionStorage` persistence, autosave draft store, cross-tab event sync, formatter, sanitizer, or non-UI helper MUST be extracted upfront into `lib/` (generic core in `lib/*.ts` such as `lib/draft-storage.ts` + thin domain adapter in `lib/<domain>/*.ts`) rather than written inside `app/components/**/*.tsx`. Sibling UI components must never import non-UI helpers from another component file.

---

## 6. Client vs Server Boundaries & Cache Components

### Runtime Split Rules
| Layer | Directive / Guard | Allowed Imports | Forbidden |
|---|---|---|---|
| **Server-only** (`services/*`, `db/*`, `lib/http.ts`, `lib/rate-limit.ts`, `lib/auth/session.ts`, `lib/auth/password.ts`) | **Must start with `import "server-only";`** | `process.env`, `db`, `bcryptjs`, `jose`, `next/headers` | React client hooks, `window`, `document` |
| **Server Components** (`page.tsx`, `layout.tsx`, static feature components) | Default (no directive) | `services/*`, `lib/auth/session.ts`, Client Components | `useState`, `useEffect`, browser DOM APIs |
| **Isomorphic Shared** (`lib/auth/access.ts`, `lib/auth/roles.ts`, `lib/utils.ts`, `types/*`) | None (pure TS) | Type-only imports, pure functions | `server-only` modules, `window`, `process.env` secrets |
| **Client Components** (`Navbar.tsx`, `*Form.tsx`, `*Workspace.tsx`) | `"use client";` at line 1 | UI primitives, `lib/utils.ts`, `lib/auth/roles.ts`, `lib/auth/client-events.ts`, `types/*` (`import type`) | `services/*`, `db/*`, `lib/http.ts`, `lib/auth/session.ts`, `lib/auth/password.ts`, server secrets |

### Next.js 16 `cacheComponents: true` Rule
- Because `next.config.ts` sets `cacheComponents: true` and `partialPrefetching: true`, **any Server Component that reads request-time data (`cookies()`, `headers()`, `getServerSession()`, `searchParams`) cannot be prerendered into the static shell.**
- Wrap dynamic/session-dependent Server Components inside a `<Suspense fallback={...}>` boundary (or read `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md` before implementing server-rendered authenticated UI).

---

## 7. Security & Stability Standards (Defense-in-Depth)

Every new API endpoint, service, and protected page MUST adhere to these codebase security controls:

1. **CSRF / Origin Protection**: Call `isTrustedOrigin(req)` (`@/lib/http`) on every state-changing Route Handler (`POST`, `PATCH`, `PUT`, `DELETE`), rejecting untrusted origins with `403`.
2. **Multi-Layer Rate Limiting**:
   - IP-level throttle in Route Handlers (`checkRateLimit("<feature>:ip:" + ip, ...)`).
   - Account/identifier-level throttle in `services/` for sensitive flows (e.g., login: 5 attempts / 15 min; reset on success via `resetRateLimit`).
   - Return `429` with `Retry-After` header via `jsonError(msg, 429, retryAfterSeconds)`.
   - *Note*: Current `lib/rate-limit.ts` uses bounded in-memory `Map` (`MAX_KEYS = 10_000`) — sufficient for single-instance; if scaling to multi-instance/serverless, move backing store to Redis/Upstash.
3. **Request Body Safety & Validation**:
   - Always read JSON via `readJsonBody(req, maxBytes)` (enforces `application/json` -> `415`, byte cap default 4 KB -> `413`, valid JSON -> `400`).
   - Validate all fields in `services/` from `unknown` with strict regex/length bounds. Always cap password length at `<= 72` chars (`bcryptjs` 72-byte truncation / CPU DoS protection).
4. **Authentication, RBAC & Session Integrity**:
   - **Never rely on `proxy.ts` alone.** `proxy.ts` is an optimistic redirect layer; always verify `getSessionFromRequest(req)` (Route Handlers) or `getServerSession()` (Server Components) AND re-check user existence, `status` (active/suspended), and `role` in `services/`.
   - **RBAC rules live centrally in `lib/auth/access.ts`** (`PROTECTED_ROUTE_RULES`, `ROLE_HOME_PATHS`, `SHARED_AUTHENTICATED_PATHS`) — when adding a new protected route prefix, register it in **both** `lib/auth/access.ts` and `proxy.ts` `config.matcher`.
   - **Prevent Timing Attacks & Enumeration**: On login, always run `verifyPassword` against `DUMMY_HASH` when user is missing, and return generic failure messages on invalid credentials or registration conflicts.
   - **Secure Cookies**: Only set/clear cookies through `setSessionCookie` / `clearSessionCookie` (`httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`, `maxAge: 8h`). Clear stale/invalid cookies automatically on `401`/`403`.
   - **Open-Redirect Prevention**: Validate every post-auth redirect target with `resolvePostLoginRedirect(role, rawNext)` (rejects external URLs, `//`, `\`, unauthorized paths).
5. **API Response & Cache Hygiene**:
   - Always respond via `jsonOk` / `jsonError` from `@/lib/http` so `Cache-Control: no-store, no-cache, must-revalidate, private` is attached automatically and client response parsing stays uniform (`{ ok: true, data }` / `{ ok: false, message }`).
6. **Secrets & Environment Variables**:
   - `DATABASE_URL` and `SESSION_SECRET` (minimum 32 chars) must NEVER be exposed via `NEXT_PUBLIC_*` or logged.
7. **Database Integrity**:
   - Use Drizzle parameterized queries only (never interpolate user input into raw SQL).
   - Keep `db/drizzle.ts` server-only (add `import "server-only";` when modifying) and define foreign keys with explicit `onDelete` rules (e.g., `{ onDelete: "restrict" }`).

---

## 8. Pre-Completion Verification Checklist

Before finishing any implementation task (after user permission to edit):
- [ ] Consulted local Next.js 16 docs (`node_modules/next/dist/docs/`) for any Next.js API/caching/routing feature used.
- [ ] Placed files in the exact layer (`app/`, `app/api/`, `app/components/`, `services/`, `lib/`, `db/schema/`, `types/`).
- [ ] Extracted reusable non-UI logic (client `localStorage`/draft stores, cross-tab events, sanitizers, formatters) into `lib/` rather than mixing them into `app/components/**/*.tsx`.
- [ ] Added `import "server-only";` to all server-only `services/` and `lib/` modules; kept `"use client"` pushed to interactive leaf components.
- [ ] Zero `any` usage; DB types derived via `$inferSelect`, client responses mapped to explicit `*DTO`.
- [ ] Route Handlers enforce `isTrustedOrigin`, `checkRateLimit`, `readJsonBody`, session/role verification, `jsonOk`/`jsonError`, and safe `try/catch`.
- [ ] Verified with `npm run lint` and TypeScript/build check (`npx tsc --noEmit` / `npm run build`).
