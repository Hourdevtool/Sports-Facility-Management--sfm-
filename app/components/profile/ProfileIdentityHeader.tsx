import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, TriangleAlert, User } from "lucide-react";

import { getUserRoleLabel } from "@/lib/auth/roles";
import type { UserProfileDTO } from "@/types/auth";

export interface ProfileIdentityHeaderProps {
  user: UserProfileDTO;
}

function formatThaiDate(isoString: string | null): string {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function ProfileIdentityHeader({ user }: ProfileIdentityHeaderProps) {
  const roleLabel = getUserRoleLabel(user.role);
  const joinedDate = formatThaiDate(user.created_at);

  return (
    <div className="space-y-4">
      {/* Compact Page Navigation & Title */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-[10px] py-1 font-secondary text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>กลับหน้าหลัก</span>
          </Link>
          <h1 className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            จัดการโปรไฟล์
          </h1>
        </div>
        <p className="font-secondary text-sm text-slate-600">
          ตรวจสอบข้อมูลสมาชิก แก้ไขข้อมูลติดต่อ และเปลี่ยนรหัสผ่านในหน้าเดียว
        </p>
      </header>

      {/* Unified Dual-Band SFM Member Pass (Deep Navy Identity + Locked Metadata Footer) */}
      <section
        aria-label="บัตรสมาชิกและข้อมูลบัญชีที่ระบบล็อกไว้"
        className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(38,40,115,0.12)]"
      >
        {/* Top Band: Deep Navy Identity */}
        <div className="bg-card px-5 py-5 text-brand-text sm:px-7 sm:py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-button-primary text-white ring-2 ring-white/20 sm:size-16">
                <User
                  className="size-7 stroke-[1.85] sm:size-8"
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="truncate font-primary text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {user.full_name}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className="truncate font-secondary text-sm text-white/85">
                    @{user.username}
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-brand-yellow px-3 py-0.5 font-primary text-xs font-bold text-slate-950">
                    {roleLabel}
                  </span>
                </div>
              </div>
            </div>

            {user.status ? (
              <div className="inline-flex w-fit shrink-0 items-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-secondary text-xs font-medium text-white sm:self-center sm:text-sm">
                <CheckCircle2
                  className="size-4 shrink-0 text-brand-yellow"
                  aria-hidden="true"
                />
                <span>บัญชีใช้งานปกติ</span>
              </div>
            ) : (
              <div className="inline-flex w-fit shrink-0 items-center gap-2 self-start rounded-full border border-red-300/50 bg-red-950/60 px-3.5 py-1.5 font-secondary text-xs font-medium text-red-100 sm:self-center sm:text-sm">
                <TriangleAlert
                  className="size-4 shrink-0 text-brand-yellow"
                  aria-hidden="true"
                />
                <span>บัญชีถูกระงับ</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Band: Locked System Facts (Read-Only Definition List) */}
        <div className="border-t border-slate-200 bg-slate-50/90 px-5 py-4 sm:px-7">
          <div className="mb-3 flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
            <Lock className="size-3.5 shrink-0 text-slate-600" aria-hidden="true" />
            <span>ข้อมูลที่ระบบล็อกไว้ (อ่านอย่างเดียว)</span>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-slate-200">
            <div className="min-w-0 sm:pr-5">
              <dt className="font-secondary text-xs text-slate-600">ชื่อผู้ใช้</dt>
              <dd className="mt-1 truncate font-secondary text-sm font-semibold text-slate-900 sm:text-[15px]">
                @{user.username}
              </dd>
            </div>

            <div className="min-w-0 border-t border-slate-200 pt-3 sm:border-t-0 sm:px-5 sm:pt-0">
              <dt className="font-secondary text-xs text-slate-600">
                สิทธิ์การใช้งาน
              </dt>
              <dd className="mt-1 truncate font-secondary text-sm font-semibold text-slate-900 sm:text-[15px]">
                {roleLabel}
              </dd>
            </div>

            <div className="min-w-0 border-t border-slate-200 pt-3 sm:border-t-0 sm:pl-5 sm:pt-0">
              <dt className="font-secondary text-xs text-slate-600">
                สมาชิกตั้งแต่
              </dt>
              <dd className="mt-1 font-secondary text-sm font-semibold text-slate-900 tabular-nums sm:text-[15px]">
                {joinedDate}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}

export default ProfileIdentityHeader;
