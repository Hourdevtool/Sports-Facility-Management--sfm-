"use client";

import * as React from "react";
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  UserCheck,
  UserPlus,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import type { StaffDemoProfile } from "@/types/checkin";

export interface StaffCheckinHeaderProps {
  readonly currentProfile: StaffDemoProfile;
  readonly allProfiles: readonly StaffDemoProfile[];
  readonly dateLabel: string;
  readonly onSelectStaffProfile: (staffId: string) => void;
  readonly onOpenOnsiteRegistration: () => void;
}

export function StaffCheckinHeader({
  currentProfile,
  allProfiles,
  dateLabel,
  onSelectStaffProfile,
  onOpenOnsiteRegistration,
}: StaffCheckinHeaderProps) {
  // ส่วนหัวหน้าตรวจสอบการจอง แสดงข้อมูลสนาม 1:1 วันเวลา ป้ายแจ้งเตือนปิดปรับปรุง และตัวสลับทดสอบแยกส่วนจากปุ่มหลัก
  const { facility } = currentProfile;

  const staffSelectItems = React.useMemo(
    () =>
      allProfiles.map((profile) => ({
        value: profile.staffId,
        label: `${profile.fullName} · ${profile.facility.facilityName}`,
      })),
    [allProfiles]
  );

  return (
    <header className="mx-auto w-full max-w-[1440px] px-4 pt-4 pb-4 sm:px-8 sm:pt-6 sm:pb-5 lg:px-10">
      {/* แถบสลับเจ้าหน้าที่จำลองแยกออกจาก Action หลักของหน้างาน */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-secondary text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays
              className="size-3.5 text-slate-500"
              aria-hidden="true"
            />
            <span>{dateLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck
              className="size-3.5 text-slate-500"
              aria-hidden="true"
            />
            <span>
              ผู้ดูแล:{" "}
              <strong className="font-medium text-slate-900">
                {currentProfile.fullName}
              </strong>
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-secondary text-xs text-slate-600">
            โหมดทดสอบแยกสนาม:
          </span>
          <Select
            value={currentProfile.staffId}
            items={staffSelectItems}
            onValueChange={(nextValue) => {
              if (typeof nextValue === "string") {
                onSelectStaffProfile(nextValue);
              }
            }}
          >
            <SelectTrigger
              aria-label="เลือกโปรไฟล์เจ้าหน้าที่จำลองเพื่อดูข้อมูลเฉพาะสนาม"
              className="min-h-9 min-w-[210px] border-slate-200 bg-white text-xs text-slate-800 sm:min-h-8"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" className="min-w-[270px]">
              {allProfiles.map((profile) => (
                <SelectItem key={profile.staffId} value={profile.staffId}>
                  {profile.fullName} · {profile.facility.facilityName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* หัวข้อหลักและปุ่มลงทะเบียนหน้าสนาม */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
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

          <p className="max-w-[68ch] font-secondary text-sm text-slate-600">
            ประเภท {facility.sportType} · รองรับสูงสุด{" "}
            <span className="tabular-nums">{facility.maxPlayers}</span> คน ·
            แสดงเฉพาะข้อมูลของสนามที่ท่านรับผิดชอบ
          </p>
        </div>

        <div className="hidden items-center gap-2.5 sm:flex sm:shrink-0">
          <span className="hidden font-secondary text-xs text-slate-600 xl:inline-flex xl:items-center xl:gap-1.5">
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-primary text-xs font-medium text-slate-700">
              /
            </kbd>
            <span>ค้นหารหัส</span>
            <span aria-hidden="true">·</span>
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-primary text-xs font-medium text-slate-700">
              N
            </kbd>
            <span>ลงทะเบียนหน้าสนาม</span>
          </span>

          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={onOpenOnsiteRegistration}
            className="min-h-10 px-4 font-semibold"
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
