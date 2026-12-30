---
version: 1
slug: "app-protect-admin-budgets-page-tsx"
primary_target: "app/(protect)/admin/budgets/page.tsx"
related_targets:
  [
    "app/(protect)/admin/budgets/[id]/page.tsx",
    "app/components/admin/budgets/BudgetApprovalWorkspace.tsx",
    "app/components/admin/budgets/BudgetApprovalDetailClient.tsx",
  ]
---

# Surface Brief: Executive Committee Budget Approval (`/admin/budgets`)

- **Scope:** Full-stack Operate-mode budget approval queue and 2-column inspection/signing workbench inside the established SFM Design System (`DESIGN.md` & `sfm-design-system`).
- **Visitor Mode:** Operate (code-led)
- **Audience & Job:** Executive committee members (`เหรัญญิก`, `ประธาน`, `รองประธาน`, and read-only unassigned `admin`) strictly executing Club Regulation Clause 11: Treasurer pre-checks all requests (Tier 1 SLA ≤ 24h) before the President/Vice President can view them; President approves Tiers 1–2, co-signs Tier 3 by assigning a second committee member (2/2 signatures), and records `resolution_ref` for Tier 4; all approved requests track 7-day receipt evidence and net effective available budget.
- **Constraints:** Flat Crisp Operate geometry (`rounded-[6px]` controls, `rounded-[8px]` hairline panels), zero nested cards, zero eyebrow kickers, zero emojis, `lucide-react` icons only, `Bai Jamjuree` & `Anuphan` pairing, dark text on `brand-yellow`/`gold-*`, `tabular-nums` for amounts/IDs/timers, mobile touch targets ≥ 44px, full reuse of `KpiMetricStrip`, `QueueLedger`, `GuidedSearchInput`, `StatusBadge`, `WorkflowChevronStepper`, `EvidenceDropzone`, `Table`, `Progress`, `Select`, `Input`, `Label`, `Button`, `Skeleton`.

## Direction contract

- **THESIS:** Replace ad-hoc budget approval tables with a role-gated SFM Governance Queue & Dual-Column Signing Workbench that makes Clause 11 authority, Treasurer-first gating, SLA timers, and effective net budget unmistakable on every row and decision screen.
- **OWN-WORLD:** Crisp `#FFFFFF` canvas, `#F8FAFC` (`slate-50`) grounded header and sticky action workbench, hairline `#E2E8F0` dividers, `brand-blue` (`#2563EB`) progress and focus, `navy-surface` (`#262873`) authoritative totals, `brand-yellow` (`#FDD60A`) primary approve/verify CTAs with `#0F172A` text, `gold-50`/`gold-300`/`gold-900` committed-amount and SLA warnings, `red-50`/`destructive` (`#991B1B`) rejections and insufficient-budget blocks.
- **STORY:** Each committee member immediately sees their exact position badge, net effective budget health (account balance minus committed pending disbursement), their role-specific actionable queue (Treasurer cannot miss urgent Tier 1 ≤ 24h items; President never sees unverified items; Vice President sees assigned Tier 3 co-sign items immediately), and completes Clause 11-compliant verification/signing inside the sticky right workbench with full audit trail transparency.
- **FIRST VIEWPORT:** Compact header (`อนุมัติงบประมาณ` + fiscal year + position badge + `รีเฟรช`), flat 4-column Budget Health telemetry strip (`งบใช้ได้สุทธิ`, `งบคงเหลือในบัญชี`, `ยอดผูกพันรอเบิกจ่าย`, `งบรวมที่ได้รับ`) with dual utilization bar, 4-column role-tailored `KpiMetricStrip`, `QueueLedgerTabs` underline bar, `GuidedSearchInput` + Clause 11 tier `Select` toolbar, and hairline queue rows linking into `/admin/budgets/[id]`.
- **FINISH:** Verified via `tsc --noEmit`, `npm run lint`, `npm run build`, live Drizzle migration, and Clause 11 / Treasurer-gate checks.
