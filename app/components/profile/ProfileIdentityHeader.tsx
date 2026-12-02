"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  TriangleAlert,
  User,
  UserPen,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { getUserRoleLabel } from "@/lib/auth/roles";
import type { UserProfileDTO } from "@/types/auth";

export interface ProfilePageHeaderProps {
  isDirty?: boolean;
}

export function ProfilePageHeader({ isDirty = false }: ProfilePageHeaderProps) {
  const router = useRouter();
  const [confirmLeave, setConfirmLeave] = React.useState<boolean>(false);
  const backLinkRef = React.useRef<HTMLAnchorElement>(null);
  const stayButtonRef = React.useRef<HTMLButtonElement>(null);
  const hasOpenedLeaveConfirmRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    if (!isDirty && confirmLeave) {
      setConfirmLeave(false);
    }
  }, [isDirty, confirmLeave]);

  React.useEffect(() => {
    if (confirmLeave) {
      hasOpenedLeaveConfirmRef.current = true;
      stayButtonRef.current?.focus();
    } else if (hasOpenedLeaveConfirmRef.current) {
      hasOpenedLeaveConfirmRef.current = false;
      backLinkRef.current?.focus();
    }
  }, [confirmLeave]);

  React.useEffect(() => {
    if (!confirmLeave) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConfirmLeave(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmLeave]);

  const handleBackClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isDirty) return;
    event.preventDefault();
    setConfirmLeave(true);
  };

  return (
    <header className="space-y-3 border-b border-slate-200 pb-6">
      <Link
        ref={backLinkRef}
        href="/"
        onClick={handleBackClick}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md py-1 font-secondary text-sm font-medium text-slate-600 transition-colors duration-150 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>กลับหน้าหลัก</span>
      </Link>

      {confirmLeave ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-gold-300 bg-gold-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-gold-700"
              aria-hidden="true"
            />
            <p className="font-secondary text-sm text-gold-900">
              คุณมีการแก้ไขข้อมูลหรือกรอกรหัสผ่านค้างไว้ ต้องการออกจากหน้านี้โดยไม่บันทึกใช่หรือไม่?
            </p>
          </div>
          <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              ref={stayButtonRef}
              type="button"
              variant="outline"
              onClick={() => setConfirmLeave(false)}
              className="h-11 w-full rounded-md px-4 text-sm sm:w-auto"
            >
              อยู่หน้านี้ต่อ
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.push("/")}
              className="h-11 w-full rounded-md px-4 text-sm sm:w-auto"
            >
              ออกจากหน้านี้
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          จัดการโปรไฟล์
        </h1>
        <p className="font-secondary text-sm text-slate-600">
          ตรวจสอบข้อมูลบัญชี แก้ไขชื่อและเบอร์โทรศัพท์ รวมถึงเปลี่ยนรหัสผ่านของคุณ
        </p>
      </div>
    </header>
  );
}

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
    <aside
      aria-label="ข้อมูลตัวตนและเมนูข้ามหมวด"
      className="space-y-4 lg:sticky lg:top-28"
    >
      {/* Crisp Member Identity Pass */}
      <section
        aria-label="ข้อมูลตัวตนและรายละเอียดบัญชีที่ระบบล็อกไว้"
        className="overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        <div className="bg-navy-surface px-5 py-5 text-brand-text sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-button-primary text-white">
              <User className="size-6 stroke-[1.85]" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate font-primary text-lg font-bold tracking-tight text-white">
                {user.full_name}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex shrink-0 items-center rounded bg-brand-yellow px-2 py-0.5 font-primary text-xs font-bold text-black">
                  {roleLabel}
                </span>

                {user.status ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-secondary text-xs font-medium text-white/90">
                    <CheckCircle2
                      className="size-3.5 shrink-0 text-brand-yellow"
                      aria-hidden="true"
                    />
                    <span>บัญชีใช้งานปกติ</span>
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-secondary text-xs font-medium text-red-200">
                    <TriangleAlert
                      className="size-3.5 shrink-0 text-brand-yellow"
                      aria-hidden="true"
                    />
                    <span>บัญชีถูกระงับ</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Locked System Facts (Single Source of Truth, Zero Duplication) */}
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-6">
          <div className="mb-3 flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
            <Lock className="size-3.5 shrink-0 text-slate-600" aria-hidden="true" />
            <span>ข้อมูลที่ระบบล็อกไว้ (ไม่สามารถแก้ไขเองได้)</span>
          </div>

          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="min-w-0">
              <dt className="font-secondary text-sm text-slate-600">
                ชื่อผู้ใช้ (สำหรับเข้าสู่ระบบ)
              </dt>
              <dd className="mt-0.5 truncate font-secondary text-base font-semibold text-slate-900">
                {user.username}
              </dd>
            </div>

            <div className="min-w-0 border-t border-slate-200 pt-3 sm:border-t-0 sm:pt-0 lg:border-t lg:pt-3">
              <dt className="font-secondary text-sm text-slate-600">
                สมาชิกตั้งแต่
              </dt>
              <dd className="mt-0.5 font-secondary text-base font-semibold text-slate-900 tabular-nums">
                {joinedDate}
              </dd>
            </div>
          </dl>

          <p className="mt-4 border-t border-slate-200 pt-3 font-secondary text-xs leading-relaxed text-slate-600">
            หากต้องการแก้ไขชื่อผู้ใช้หรือสิทธิ์การใช้งาน กรุณาติดต่อเจ้าหน้าที่ดูแลสนามหรือผู้ดูแลระบบ
          </p>
        </div>
      </section>

      {/* Mobile Compact Quick Jump Bar */}
      <nav
        aria-label="ข้ามไปยังหมวดตั้งค่า"
        className="flex flex-wrap gap-2 lg:hidden"
      >
        <a
          href="#profile-details-heading"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-secondary text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          <UserPen className="size-4 text-slate-600" aria-hidden="true" />
          <span>ข้อมูลส่วนตัว</span>
        </a>
        <a
          href="#profile-password-heading"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-secondary text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          <KeyRound className="size-4 text-slate-600" aria-hidden="true" />
          <span>เปลี่ยนรหัสผ่าน</span>
        </a>
        <a
          href="#profile-session-heading"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 font-secondary text-sm font-medium text-destructive hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          <LogOut className="size-4 text-destructive" aria-hidden="true" />
          <span>ออกจากระบบ</span>
        </a>
      </nav>

      {/* Desktop Quick Section Navigation */}
      <nav
        aria-label="หมวดการตั้งค่าโปรไฟล์"
        className="hidden pt-2 lg:block"
      >
        <ul className="space-y-1 border-l border-slate-200 pl-3">
          <li>
            <a
              href="#profile-details-heading"
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-secondary text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <UserPen className="size-4 text-slate-500" aria-hidden="true" />
              <span>ข้อมูลส่วนตัวที่แก้ไขได้</span>
            </a>
          </li>
          <li>
            <a
              href="#profile-password-heading"
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-secondary text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <KeyRound className="size-4 text-slate-500" aria-hidden="true" />
              <span>เปลี่ยนรหัสผ่าน</span>
            </a>
          </li>
          <li>
            <a
              href="#profile-session-heading"
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-secondary text-sm font-medium text-slate-700 transition-colors hover:bg-red-50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <LogOut className="size-4 text-destructive" aria-hidden="true" />
              <span>ออกจากระบบ</span>
            </a>
          </li>
        </ul>
      </nav>
    </aside>
  );
}

export default ProfileIdentityHeader;
