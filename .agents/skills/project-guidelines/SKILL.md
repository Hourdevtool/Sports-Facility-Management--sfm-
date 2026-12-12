---
name: project-guidelines
description: Strict guidelines: no unpermitted code edits, read Next.js docs (https://nextjs.org/docs) before work/when uncertain, strict TypeScript (avoid any), and centralize reusable types in types/.
---

# Project Guidelines

Follow these 5 rules strictly without exception:

1. **No Code Edits Without Permission**: Never create, modify, or delete project code files unless the user explicitly requests or approves it. Provide explanations, diffs, or code samples only in chat.
2. **Read Next.js Docs First**: Always check official documentation at https://nextjs.org/docs (and local `node_modules/next/dist/docs/`) before planning or coding.
3. **Verify Docs When Uncertain**: If unsure about any Next.js API, feature, or version behavior, verify against https://nextjs.org/docs before responding. Never guess.
4. **Strict TypeScript**: Enforce explicit, strict type definitions for all variables, parameters, and returns. Avoid `any`; use specific types, generics, or `unknown` with type guards.
5. **Centralize Reusable Types in `types/`**: Whenever defining types or interfaces that are shared or expected to be reused across multiple files (e.g., API guards, DTOs, inputs, results), place them in the `types/` directory (matching domain/module file names such as `types/http.ts`, `types/auth.ts`, `types/budget.ts`) instead of defining them inline inside `lib/`, `services/`, or `app/`.
