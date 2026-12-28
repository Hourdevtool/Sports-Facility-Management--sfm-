"use client";

import {
  AlertTriangle,
  Building2,
  ChevronDown,
  HelpCircle,
  Keyboard,
  UserPlus,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import type {
  StaffAssignedFacility,
  StaffOperatorInfo,
} from "@/types/checkin";

export interface StaffCheckinHeaderProps {
  readonly staff: StaffOperatorInfo;
  readonly facility: StaffAssignedFacility;
  readonly dateLabel: string;
  readonly onOpenOnsiteRegistration: () => void;
}

export function StaffCheckinHeader({
  staff,
  facility,
  dateLabel,
  onOpenOnsiteRegistration,
}: StaffCheckinHeaderProps) {
  // ส่วนหัวหน้าตรวจสอบการจองแบบกะทัดรัด แสดงสนามที่เจ้าหน้าที่รับผิดชอบและเมนูคู่มือหน้าเคาน์เตอร์
  return (
    <header className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-8 sm:py-5 lg:px-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-primary text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              ตรวจสอบการจองและเช็กอินสนาม
            </h1>
            <Badge variant="primary" className="gap-1.5">
              <Building2 className="size-3.5" aria-hidden="true" />
              <span>{facility.facilityName}</span>
            </Badge>
            <StatusBadge
              variant={facility.facilityStatus === "open" ? "active" : "warning"}
              label={
                facility.facilityStatus === "open"
                  ? "เปิดให้บริการ"
                  : "ปิดปรับปรุง"
              }
              surface="pill"
            />
          </div>

          <p className="font-secondary text-xs text-slate-600 sm:text-sm">
            <span>{dateLabel}</span>
            <span aria-hidden="true"> · </span>
            <span>
              ผู้ดูแล:{" "}
              <strong className="font-medium text-slate-900">
                {staff.fullName}
              </strong>
            </span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {facility.sportType} สูงสุด {facility.maxPlayers} คน
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 sm:shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 font-primary text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:text-sm">
              <HelpCircle className="size-4 text-slate-600" aria-hidden="true" />
              <span>คู่มือและคีย์ลัด</span>
              <ChevronDown className="size-3.5 text-slate-500" aria-hidden="true" />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-80 p-2">
              <DropdownMenuLabel className="flex items-center gap-1.5 text-slate-700">
                <Keyboard className="size-3.5 text-slate-500" aria-hidden="true" />
                <span>คีย์ลัดหน้าเคาน์เตอร์</span>
              </DropdownMenuLabel>

              <div className="space-y-1.5 px-2.5 py-1.5 font-secondary text-xs text-slate-600">
                <div className="flex items-center justify-between gap-2">
                  <span>โฟกัสช่องค้นหารหัส</span>
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-primary text-xs font-medium text-slate-800">
                    /
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>เปิดลงทะเบียนหน้าสนาม</span>
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-primary text-xs font-medium text-slate-800">
                    N
                  </kbd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>ปิดหน้าต่างหรือเมนู</span>
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-primary text-xs font-medium text-slate-800">
                    Esc
                  </kbd>
                </div>
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuLabel className="text-slate-700">
                เกณฑ์เช็กอินและสถานะ
              </DropdownMenuLabel>
              <div className="space-y-1 px-2.5 py-1.5 font-secondary text-xs leading-relaxed text-slate-600">
                <p className="tabular-nums">
                  • เช็กอินภายใน{" "}
                  <strong className="font-semibold text-slate-900">
                    {facility.checkinGraceMinutes} นาที
                  </strong>{" "}
                  หลังเริ่มรอบเวลา
                </p>
                <p>
                  •{" "}
                  <strong className="font-semibold text-slate-900">
                    ยกเลิกรายการ
                  </strong>
                  : ผู้จองแจ้งขอยกเลิกคิวล่วงหน้า (คืนสถานะภายหลังได้)
                </p>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={onOpenOnsiteRegistration}
            className="hidden min-h-10 px-4 font-semibold md:inline-flex"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>ลงทะเบียนหน้าสนาม</span>
          </Button>
        </div>
      </div>

      {facility.facilityStatus === "maintenance" ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2.5 rounded-lg border border-gold-300 bg-gold-50 px-3.5 py-2.5 text-gold-900"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-gold-700"
            aria-hidden="true"
          />
          <p className="font-secondary text-xs leading-relaxed">
            ขณะนี้ <strong>{facility.facilityName}</strong> อยู่ในสถานะ{" "}
            <strong>ปิดปรับปรุง</strong> ระบบจะขอการยืนยันเพิ่มเติมก่อนบันทึกเช็กอินหรือลงทะเบียนหน้าสนาม
          </p>
        </div>
      ) : null}
    </header>
  );
}
