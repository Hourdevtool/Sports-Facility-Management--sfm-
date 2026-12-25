---
name: project-guidelines
description: Strict guidelines: no unpermitted code edits, read Next.js docs (https://nextjs.org/docs) before work/when uncertain, strict TypeScript (avoid any), centralize reusable types in types/, and wrap uncached Server Component data access in Suspense (cacheComponents).
---

# Project Guidelines

Follow these 8 rules strictly without exception:

1. **No Code Edits Without Permission**: Never create, modify, or delete project code files unless the user explicitly requests or approves it. Provide explanations, diffs, or code samples only in chat.
2. **Read Next.js Docs First**: Always check official documentation at https://nextjs.org/docs (and local `node_modules/next/dist/docs/`) before planning or coding.
3. **Verify Docs When Uncertain**: If unsure about any Next.js API, feature, or version behavior, verify against https://nextjs.org/docs before responding. Never guess.
4. **Strict TypeScript**: Enforce explicit, strict type definitions for all variables, parameters, and returns. Avoid `any`; use specific types, generics, or `unknown` with type guards.
5. **Centralize Reusable Types in `types/`**: Whenever defining types or interfaces that are shared or expected to be reused across multiple files (e.g., API guards, DTOs, inputs, results), place them in the `types/` directory (matching domain/module file names such as `types/http.ts`, `types/auth.ts`, `types/budget.ts`) instead of defining them inline inside `lib/`, `services/`, or `app/`.
6. **Wrap Uncached Server Data in `<Suspense>` (`cacheComponents: true`)**: This project enables `cacheComponents: true` in `next.config.ts` (Next.js 16). Never `await` uncached DB queries, `fetch(...)`, cookies/session, or `connection()` directly at the top level of a `page.tsx` or `layout.tsx` without wrapping that async sub-component in `<Suspense fallback={...}>` (or caching with `"use cache"` when appropriate), otherwise Instant Navigation / prerendering fails with `blocking-prerender-dynamic`.
7. **Safe Generic Error Messages to Users**: Never return exact internal failure details or account/record existence disclosures to users (e.g., avoid `"พบ username ที่มีอยู่แล้วในระบบ"`, exact duplicate values, or DB error details). Return safe, generic Thai error messages (such as `"เกิดข้อผิดพลาดในการดำเนินการ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง"`) and log detailed diagnostics on the server only.
8. **Extract Reusable Non-UI Logic into `lib/` Upfront**: Always anticipate reuse across future features and roles; place client-side persistence (`localStorage`/`sessionStorage` draft stores), event subscriptions, sanitizers, and formatters in `lib/` (generic core in `lib/*.ts` + domain adapter in `lib/<domain>/*.ts`) instead of mixing them inside `app/components/**/*.tsx`.
