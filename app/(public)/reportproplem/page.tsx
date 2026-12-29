import { Suspense } from "react";
import type { Metadata } from "next";

import { ReportAmbientBalls } from "@/app/components/report/ReportAmbientBalls";
import { ReportWorkspace } from "@/app/components/report/ReportWorkspace";
import { listPublicFacilityOptions } from "@/services/facilties";

export const metadata: Metadata = {
  title: "แจ้งปัญหา & อัปโหลดรูปถ่าย | SFM",
  description:
    "แจ้งปัญหาข้อขัดข้องของสนามกีฬาและอุปกรณ์ พร้อมอัปโหลดรูปถ่ายและติดตามสถานะการซ่อมบำรุง",
};

async function ReportContent() {
  // ดึงรายการสนามจริงจากฐานข้อมูลฝั่งเซิร์ฟเวอร์สำหรับหน้าแจ้งปัญหา
  const result = await listPublicFacilityOptions();
  const facilities = result.ok ? result.data : [];

  return <ReportWorkspace facilities={facilities} />;
}

export default function ReportPage() {
  // หน้าแจ้งปัญหาสนามกีฬาและอุปกรณ์ พร้อมพื้นหลังตกแต่งและพื้นที่ทำงานแจ้งซ่อม
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F8FAFC] pt-24 pb-16 selection:bg-brand-yellow/40 selection:text-slate-900 sm:pt-28 sm:pb-24">
      {/* Ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Left soft blue glow & court-inspired arcs */}
        <div className="absolute -top-16 -left-24 h-[460px] w-[460px] rounded-full bg-brand-blue/20 blur-3xl" />
        <div className="absolute top-[22%] -left-28 hidden h-80 w-80 rounded-full border-2 border-brand-blue/25 lg:block" />
        <div className="absolute top-[28%] -left-14 hidden h-52 w-52 rounded-full border-2 border-dashed border-brand-blue/30 lg:block" />

        {/* Right soft yellow glow & court-inspired arcs */}
        <div className="absolute top-12 -right-24 h-[440px] w-[440px] rounded-full bg-brand-yellow/25 blur-3xl" />
        <div className="absolute top-[42%] -right-28 hidden h-88 w-88 rounded-full border-2 border-brand-yellow/40 lg:block" />
        <div className="absolute top-[48%] -right-14 hidden h-56 w-56 rounded-full border-2 border-dashed border-brand-blue/25 lg:block" />

        {/* Visible dot-grid texture on wide screens */}
        <div
          className="absolute inset-y-0 left-0 hidden w-64 opacity-75 xl:block"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(37, 99, 235, 0.28) 1.5px, transparent 1.5px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to right, black 35%, transparent)",
            WebkitMaskImage: "linear-gradient(to right, black 35%, transparent)",
          }}
        />
        <div
          className="absolute inset-y-0 right-0 hidden w-64 opacity-75 xl:block"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(232, 192, 0, 0.4) 1.5px, transparent 1.5px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to left, black 35%, transparent)",
            WebkitMaskImage: "linear-gradient(to left, black 35%, transparent)",
          }}
        />

        {/* Floating 3D sports balls (GSAP animated) */}
        <ReportAmbientBalls />
      </div>

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-10">
        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-[720px] rounded-[22px] border border-slate-100 bg-white p-7 text-center font-secondary text-sm text-slate-500 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
              กำลังโหลดข้อมูลแบบฟอร์มแจ้งปัญหา...
            </div>
          }
        >
          <ReportContent />
        </Suspense>
      </div>
    </main>
  );
}
