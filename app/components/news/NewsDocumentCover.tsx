import { FileText, Megaphone } from "lucide-react";

import { cn } from "@/lib/utils";

export interface NewsDocumentCoverProps {
  /** แสดงไอคอนเอกสาร PDF เมื่อประกาศมีไฟล์ PDF แนบ */
  readonly hasPdf?: boolean;
  /** ปรับตำแหน่งเยื้องขึ้นด้านบนสำหรับการ์ดที่มีข้อความทับด้านล่าง */
  readonly offsetForOverlay?: boolean;
  readonly className?: string;
}

export function NewsDocumentCover({
  hasPdf = false,
  offsetForOverlay = false,
  className,
}: NewsDocumentCoverProps) {
  // ภาพพื้นหลังรูปเอกสารจำลองโทนสีแบรนด์ SFM สำหรับประกาศที่ไม่มีรูปภาพหน้าปก
  const Icon = hasPdf ? FileText : Megaphone;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-blue-50/80 via-white to-sky-50/90",
        offsetForOverlay ? "pt-12 pb-28" : "p-6",
        className
      )}
    >
      {/* แสงฟุ้งและวงแหวนตกแต่งพื้นหลังโทนขาว-ฟ้าอ่อน */}
      <div className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full bg-brand-blue/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-brand-yellow/20 blur-2xl" />
      <div className="pointer-events-none absolute -top-14 -right-14 h-44 w-44 rounded-full border border-brand-blue/20" />

      {/* เอกสารจำลองโทนสีขาวขอบฟ้าอ่อนแบบซ้อน 2 ชั้น */}
      <div className="relative flex items-center justify-center transition-transform duration-500 group-hover:scale-[1.04]">
        {/* แผ่นหลัง */}
        <div className="absolute inset-0 -rotate-6 rounded-2xl border border-brand-blue/20 bg-blue-50/90 shadow-sm" />

        {/* แผ่นหน้า */}
        <div className="relative w-44 rotate-2 rounded-2xl border border-brand-blue/25 bg-white p-4 shadow-[0_14px_34px_rgba(37,99,235,0.12)] sm:w-48">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
              <Icon className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="h-2 w-20 rounded-full bg-slate-800/80" />
              <div className="h-1.5 w-12 rounded-full bg-brand-blue/70" />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="h-1.5 w-full rounded-full bg-slate-200" />
            <div className="h-1.5 w-11/12 rounded-full bg-slate-200/90" />
            <div className="h-1.5 w-4/5 rounded-full bg-slate-200/80" />
            <div className="h-1.5 w-3/5 rounded-full bg-slate-100" />
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5">
            <span className="font-secondary text-[10px] font-semibold tracking-wider text-brand-blue uppercase">
              {hasPdf ? "PDF Document" : "SFM Notice"}
            </span>
            <div className="h-1.5 w-6 rounded-full bg-slate-200" />
          </div>
        </div>
      </div>
    </div>
  );
}
