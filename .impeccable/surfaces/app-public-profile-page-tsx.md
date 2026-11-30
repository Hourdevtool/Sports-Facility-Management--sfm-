---
version: 1
slug: "app-public-profile-page-tsx"
primary_target: "app/(public)/profile/page.tsx"
related_targets: ["app/components/profile/ProfileWorkspace.tsx"]
---

# Surface Brief: Profile Management (`/profile`)

- **Scope:** Whole surface inside established SFM Design System (`app/(public)/profile/page.tsx` and `app/components/profile/*`)
- **Visitor Mode:** Operate (code-led)
- **Audience & Job:** Signed-in SFM members (`user`, `coach`, `staff`, `admin`) checking locked account identity/role facts, updating display name and phone number, changing password, and signing out safely on desktop or mobile.
- **Constraints:** Single continuous page without tab switching; strict SFM Design System alignment (`bg-white` ground, `bg-card` `#262873`, `bg-brand-blue` `#2563EB`, `bg-button-primary` `#3C55D0`, `bg-brand-yellow` `#FDD60A`, `gold-*`, `bg-red-800` `#991B1B`, `Bai Jamjuree` & `Anuphan`, `lucide-react` icons only, `rounded-[10px]`–`rounded-xl` inputs/buttons, `rounded-[18px]`–`rounded-[22px]` cards); clear visual separation between locked read-only fields and editable inputs; explicit Save/Cancel actions when dirty; preserve `/api/me`, `/api/me/password`, `/api/auth/logout`, and `notifyAuthChanged()` contracts.

## Direction contract

- **THESIS:** Replace the generic centered mobile-card and floating pill-tab template with a Dual-Band SFM Civic Account Workbench that separates locked system identity from editable fields at a glance on one continuous page.
- **OWN-WORLD:** Crisp `#FFFFFF` canvas, Deep Navy (`#262873`) SFM Member Header band with `button-primary` (`#3C55D0`) circular user badge and high-contrast `brand-yellow` (`#FDD60A`) role pill, locked metadata definition bar (`bg-slate-50`, `border-slate-200`, `Lock` icons, zero fake inputs), clean `rounded-[22px]` white operational panels with `border-slate-200`, SFM `Input` (`rounded-[12px]`, `bg-slate-100/85`, `brand-blue` focus), `Button` primitives (`primary` yellow, `secondary` blue, `outline`, `destructive` red-800), and `Bai Jamjuree` / `Anuphan` type hierarchy.
- **STORY:** Members immediately verify who they are signed in as and which details are system-locked, edit name or phone with immediate dirty-state Save/Cancel feedback, update their password with accessible `Eye`/`EyeOff` toggles without switching tabs, and sign out from a clearly separated danger strip.
- **FIRST VIEWPORT:** Centered container (`max-w-[920px]`) below the fixed top notch navbar (`pt-24 sm:pt-28`): compact page header (`กลับหน้าหลัก` + `จัดการโปรไฟล์`), Deep Navy Member Identity Band showing initials/user icon, full name, `@username`, role pill, and active status badge, immediately followed by the 3-column Locked Account Facts bar (`ชื่อผู้ใช้`, `สิทธิ์การใช้งาน`, `สมาชิกตั้งแต่`) and the Editable Profile Details section (`ชื่อ - นามสกุล`, `เบอร์โทรศัพท์`) with contextual dirty indicator and `บันทึกการเปลี่ยนแปลง` / `ยกเลิก` footer bar; below the fold continue `เปลี่ยนรหัสผ่าน` (3-field responsive grid) and the `ออกจากระบบ` session strip.
- **FORM:** Dual-Band Navy Header + Locked/Editable Workbench — candidate #5 on ordered grounded list (dealt lead THE ROLL), `seed:71023822c419d655`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
