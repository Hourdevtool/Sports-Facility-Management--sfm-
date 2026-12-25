"use client";

import { useState } from "react";
import { CheckCircle2, PhoneCall, X } from "lucide-react";

import {
  ReportFormCard,
  type ReportFormSubmitPayload,
} from "@/app/components/report/ReportFormCard";

export function ReportWorkspace() {
  // พื้นที่หลักของหน้าแจ้งปัญหาและแสดงแถบแจ้งเตือนเมื่อส่งเรื่องสำเร็จ
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const handleReportSubmit = (payload: ReportFormSubmitPayload) => {
    // รับข้อมูลการแจ้งปัญหาจากฟอร์มและแสดงข้อความยืนยันการส่งเรื่อง
    void payload;
    setSubmittedNotice("ส่งเรื่องแจ้งปัญหาเรียบร้อยแล้ว ทีมงานจะเข้าตรวจสอบโดยเร็วที่สุด");
  };

  return (
    <section aria-labelledby="report-page-heading" className="mx-auto w-full max-w-[720px]">
      <div className="mb-7 text-center sm:mb-8">
        <h1
          id="report-page-heading"
          className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
        >
          แจ้งปัญหา &amp; อัปโหลดรูปถ่าย
        </h1>
        <p className="mx-auto mt-2 max-w-lg font-secondary text-sm leading-relaxed text-slate-500">
          แจ้งอุปกรณ์ชำรุด พื้นสนามเสียหาย หรือสิ่งอำนวยความสะดวก เพื่อให้ทีมดูแลเข้าตรวจสอบและแก้ไข
        </p>
      </div>

      {submittedNotice ? (
        <div
          role="status"
          className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 font-secondary text-sm font-medium text-emerald-800"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{submittedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmittedNotice(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="rounded-lg p-1 text-emerald-700 transition-colors hover:bg-emerald-100 hover:text-emerald-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <ReportFormCard onSubmit={handleReportSubmit} />

      <p className="mt-5 flex items-center justify-center gap-2 text-center font-secondary text-xs text-slate-400">
        <PhoneCall className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          หากพบเหตุฉุกเฉินหรืออันตรายเร่งด่วน (เช่น ไฟฟ้าลัดวงจร) กรุณาแจ้งเจ้าหน้าที่หน้าเคาน์เตอร์ทันที
        </span>
      </p>
    </section>
  );
}
