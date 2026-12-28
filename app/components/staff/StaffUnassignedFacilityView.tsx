"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import {
  AlertCircle,
  Building2,
  Check,
  Copy,
  LogOut,
  RefreshCw,
} from "lucide-react";

import { StaffUnassignedBackdrop } from "@/app/components/staff/StaffUnassignedBackdrop";
import { Button } from "@/app/components/ui/Button";
import { requestJson } from "@/lib/api-client";
import { notifyAuthChanged } from "@/lib/auth/client-events";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { StaffCheckinDashboardDTO } from "@/types/checkin";

export interface StaffUnassignedFacilityViewProps {
  readonly staffFullName?: string;
  readonly staffUsername?: string;
}

interface CheckFeedbackState {
  readonly message: string;
  readonly tone: "warning" | "error";
  readonly attempt: number;
}

function formatCurrentThaiTimeWithSeconds(date: Date = new Date()): string {
  // คืนค่าเวลาปัจจุบันรูปแบบ HH:mm:ss ตามเขตเวลา Asia/Bangkok สำหรับยืนยันผลตรวจสิทธิ์ทุกครั้ง
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function StaffUnassignedFacilityView({
  staffFullName,
  staffUsername,
}: StaffUnassignedFacilityViewProps) {
  // หน้าสถานะสำหรับเจ้าหน้าที่ที่ยังไม่ได้รับมอบหมายสนามกีฬา โครงสร้างเรียบคมตาม SFM Operate Mode
  const router = useRouter();

  const [copied, setCopied] = React.useState<boolean>(false);
  const [isChecking, setIsChecking] = React.useState<boolean>(false);
  const [isSigningOut, setIsSigningOut] = React.useState<boolean>(false);
  const [checkFeedback, setCheckFeedback] =
    React.useState<CheckFeedbackState | null>(null);

  const cardRef = React.useRef<HTMLElement>(null);
  const copyTimerRef = React.useRef<number | null>(null);
  const signingOutRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    // เปิดตัวการ์ดหลักด้วย GSAP อย่างนุ่มนวลและเคารพ prefers-reduced-motion
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      if (!cardRef.current) return;
      gsap.fromTo(
        cardRef.current,
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: "expo.out",
          clearProps: "transform,opacity",
        }
      );
    });
    return () => mm.revert();
  }, []);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyUsername = async () => {
    // คัดลอกชื่อบัญชีเจ้าหน้าที่เพื่อให้ส่งต่อให้ผู้ดูแลระบบกำหนดสิทธิ์ได้ทันที
    if (!staffUsername) return;
    try {
      await navigator.clipboard.writeText(staffUsername);
      setCopied(true);
      notify.success(`คัดลอกชื่อบัญชี ${staffUsername} แล้ว`);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2200);
    } catch {
      notify.error("ไม่สามารถคัดลอกชื่อบัญชีได้ กรุณาคัดลอกด้วยตนเอง");
    }
  };

  const handleRecheckAssignment = async () => {
    // ตรวจสอบสิทธิ์การดูแลสนามจาก API แบบสดพร้อมแจ้งผลกลับทันที
    if (isChecking || signingOutRef.current) return;
    setIsChecking(true);

    const res = await requestJson<StaffCheckinDashboardDTO>(
      "/api/staff/checkin",
      "GET"
    );

    if (signingOutRef.current) return;

    if (res.ok) {
      notify.success(`พบสนามที่ดูแลแล้ว (${res.data.facility.facilityName})`);
      router.replace("/staff/checkin");
      router.refresh();
      return;
    }

    if (res.status === 401) {
      router.replace("/login");
      return;
    }

    const checkedAt = formatCurrentThaiTimeWithSeconds();
    const isUnassigned = res.status === 404;

    setCheckFeedback((prev) => ({
      message: isUnassigned
        ? `ตรวจสอบล่าสุดเมื่อ ${checkedAt} น. บัญชีนี้ยังไม่ได้รับมอบหมายสนามกีฬา`
        : `ตรวจสอบล่าสุดเมื่อ ${checkedAt} น. ${res.message}`,
      tone: isUnassigned ? "warning" : "error",
      attempt: (prev?.attempt ?? 0) + 1,
    }));
    setIsChecking(false);
  };

  const handleSignOut = async () => {
    // ออกจากระบบทันทีและกลับไปยังหน้าเข้าสู่ระบบ
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    setIsSigningOut(true);

    const res = await requestJson<{ readonly loggedOut: boolean }>(
      "/api/auth/logout",
      "POST"
    );

    if (!res.ok) {
      signingOutRef.current = false;
      setIsSigningOut(false);
      notify.error(res.message);
      return;
    }

    notifyAuthChanged();
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-slate-50/75 text-slate-900 selection:bg-brand-yellow/40 selection:text-slate-900">
      {/* พื้นหลังตกแต่งด้วย GSAP (วงกลมไล่สี SFM + ลายเส้นสนามกีฬา + Parallax ตามเมาส์) */}
      <StaffUnassignedBackdrop />

      <main
        id="dashboard-main"
        tabIndex={-1}
        className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8 focus:outline-none sm:px-6 sm:py-12"
      >
        <section
          ref={cardRef}
          aria-labelledby="unassigned-facility-heading"
          className="overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_8px_32px_rgba(38,40,115,0.08)]"
        >
          {/* แถบสีแบรนด์ SFM ด้านบนสุด */}
          <div aria-hidden="true" className="flex h-1.5 w-full bg-navy-surface">
            <div className="h-full w-24 bg-brand-yellow" />
          </div>

          {/* ส่วนที่ 1: ไอคอนสนาม + ตรา SFM ขนาดเล็ก + หัวข้อ + คำอธิบายตรงประเด็น */}
          <div className="px-6 pt-7 pb-6 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-navy-surface text-brand-yellow">
                <Building2
                  className="size-6"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </div>

              <div className="inline-flex items-center gap-2 font-primary text-xs font-semibold text-slate-500">
                <span className="rounded-[6px] bg-navy-surface px-2 py-0.5 tracking-tight text-brand-yellow">
                  SFM
                </span>
                <span>พอร์ทัลเจ้าหน้าที่</span>
              </div>
            </div>

            <h1
              id="unassigned-facility-heading"
              className="mt-5 font-primary text-2xl font-bold tracking-tight text-balance text-slate-950"
            >
              ยังไม่มีสนามกีฬาที่ได้รับมอบหมาย
            </h1>

            <p className="mt-2.5 font-secondary text-sm leading-relaxed text-slate-600 sm:text-base">
              บัญชีเจ้าหน้าที่ของคุณยังไม่ได้รับการผูกสิทธิ์ดูแลสนามกีฬา
              จึงยังไม่สามารถใช้งานระบบเจ้าหน้าที่ได้ ทั้งการเช็กอิน คิวจอง
              สถานะสนาม และแจ้งซ่อมบำรุง
            </p>
          </div>

          {/* ส่วนที่ 2: ข้อมูลบัญชี (แยกบรรทัดไม่ให้ @username โดนตัดบนมือถือ) + ปุ่มคัดลอก */}
          <div className="border-t border-slate-200/80 bg-slate-50/75 px-6 py-5 sm:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-0.5">
                <p className="font-secondary text-xs text-slate-500">
                  บัญชีที่เข้าสู่ระบบ
                </p>
                <p className="truncate font-primary text-sm font-semibold text-slate-950 sm:text-base">
                  {staffFullName ?? "เจ้าหน้าที่ดูแลสนาม"}
                </p>
                {staffUsername ? (
                  <p className="break-all font-primary text-sm font-medium text-brand-blue">
                    @{staffUsername}
                  </p>
                ) : null}
              </div>

              {staffUsername ? (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => void handleCopyUsername()}
                  className={cn(
                    "min-h-11 w-full shrink-0 px-4 text-xs font-medium sm:w-auto sm:text-sm",
                    copied
                      ? "border-navy-surface/30 bg-brand-blue/8 text-navy-surface"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  )}
                >
                  {copied ? (
                    <>
                      <Check className="size-4" aria-hidden="true" />
                      <span>คัดลอกแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" aria-hidden="true" />
                      <span>คัดลอกชื่อบัญชี</span>
                    </>
                  )}
                </Button>
              ) : null}
            </div>

            <p className="mt-3 font-secondary text-xs leading-relaxed text-slate-600 sm:text-sm">
              {staffUsername
                ? "แจ้งชื่อบัญชีนี้ให้ผู้ดูแลระบบ (Admin) เพื่อกำหนดสนามที่รับผิดชอบ จากนั้นกดตรวจสอบสิทธิ์อีกครั้ง"
                : "ติดต่อผู้ดูแลระบบ (Admin) เพื่อกำหนดสนามที่รับผิดชอบให้บัญชีนี้ จากนั้นกดตรวจสอบสิทธิ์อีกครั้ง"}
            </p>
          </div>

          {/* ส่วนที่ 3: กล่อง aria-live ถาวร + ปุ่มดำเนินการ */}
          <div className="border-t border-slate-200/80 px-6 py-5 sm:px-8 sm:py-6">
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className={cn(checkFeedback && "mb-4")}
            >
              {checkFeedback ? (
                <div
                  key={checkFeedback.attempt}
                  className={cn(
                    "sfm-alert-enter flex items-start gap-2.5 rounded-[8px] border px-3.5 py-2.5",
                    checkFeedback.tone === "error"
                      ? "border-red-200 bg-red-50 text-destructive"
                      : "border-gold-300 bg-gold-50 text-gold-900"
                  )}
                >
                  <AlertCircle
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      checkFeedback.tone === "error"
                        ? "text-destructive"
                        : "text-gold-700"
                    )}
                    aria-hidden="true"
                  />
                  <p className="font-secondary text-xs leading-relaxed tabular-nums sm:text-sm">
                    {checkFeedback.message}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="brand"
                size="lg"
                aria-disabled={isChecking || isSigningOut}
                aria-busy={isChecking}
                onClick={() => void handleRecheckAssignment()}
                className="min-h-11 w-full px-5 font-semibold aria-disabled:cursor-not-allowed aria-disabled:opacity-60 sm:w-auto"
              >
                <RefreshCw
                  className={cn(
                    "size-4",
                    isChecking && "animate-spin motion-reduce:animate-none"
                  )}
                  aria-hidden="true"
                />
                <span>
                  {isChecking ? "กำลังตรวจสอบสิทธิ์..." : "ตรวจสอบสิทธิ์อีกครั้ง"}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                aria-disabled={isSigningOut}
                aria-busy={isSigningOut}
                onClick={() => void handleSignOut()}
                className="min-h-11 w-full border-slate-300 px-5 text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-destructive aria-disabled:cursor-not-allowed aria-disabled:opacity-60 sm:w-auto"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>{isSigningOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
