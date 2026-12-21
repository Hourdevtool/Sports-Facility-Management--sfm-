"use client";

import * as React from "react";
import { Building2, Check, MapPin, Search, X } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import { cn } from "@/lib/utils";
import type { AccountItemDTO, FacilityOptionDTO } from "@/types/account";

export interface StaffFacilityAssignmentPanelProps {
  readonly staff: AccountItemDTO;
  readonly allAccounts: readonly AccountItemDTO[];
  readonly facilities: readonly FacilityOptionDTO[];
  readonly isSubmitting: boolean;
  readonly onSave: (
    staffId: string,
    selectedFacilityId: number | null
  ) => Promise<boolean>;
  readonly onCancel: () => void;
}

export function StaffFacilityAssignmentPanel({
  staff,
  allAccounts,
  facilities,
  isSubmitting,
  onSave,
  onCancel,
}: StaffFacilityAssignmentPanelProps) {
  // พาเนลเลือกสนามที่ดูแลแบบ 1 เจ้าหน้าที่ต่อ 1 สนาม
  const [query, setQuery] = React.useState<string>("");
  const [selectedId, setSelectedId] = React.useState<number | null>(
    () =>
      facilities.find((item) => item.assignedStaffId === staff.id)?.id ?? null
  );

  const staffNameById = React.useMemo(() => {
    // สร้างแผนที่จับคู่รหัสเจ้าหน้าที่กับชื่อเต็มเพื่อแสดงผู้ดูแลคนปัจจุบัน
    const map = new Map<string, string>();
    for (const account of allAccounts) {
      map.set(account.id, account.fullName);
    }
    return map;
  }, [allAccounts]);

  const selectedFacility = React.useMemo(
    () => facilities.find((item) => item.id === selectedId) ?? null,
    [facilities, selectedId]
  );

  const filteredFacilities = React.useMemo(() => {
    // กรองรายการสนามตามชื่อสนามหรือประเภทกีฬา
    const keyword = query.trim().toLowerCase();
    if (!keyword) return facilities;
    return facilities.filter(
      (item) =>
        item.name.toLowerCase().includes(keyword) ||
        item.sportType.toLowerCase().includes(keyword)
    );
  }, [facilities, query]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    // บันทึกการมอบหมายสนามที่เลือกให้เจ้าหน้าที่
    event.preventDefault();
    await onSave(staff.id, selectedId);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {/* Staff Context Strip */}
      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="truncate font-secondary text-sm font-medium text-slate-900">
            {staff.fullName}
          </p>
          <p className="font-secondary text-xs text-slate-500 tabular-nums">
            @{staff.username} · {staff.phoneNumber}
          </p>
        </div>
        <span className="shrink-0 rounded-md border border-blue-200/80 bg-blue-50/70 px-2.5 py-1 font-primary text-xs font-semibold text-brand-blue">
          {selectedFacility ? "ดูแล 1 สนาม" : "ยังไม่กำหนด"}
        </span>
      </div>

      {/* Quick Facility Search */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาชื่อสนามหรือประเภทกีฬา..."
          aria-label="ค้นหาชื่อสนามหรือประเภทกีฬา"
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-9 font-secondary text-sm text-slate-900 placeholder:text-slate-400 transition-colors outline-none hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/15"
        />
        {query.length > 0 ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="ล้างคำค้นหาสนาม"
            className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Single-Select (1-to-1) Facility Radio List */}
      <div
        role="radiogroup"
        aria-label="เลือกสนามที่ดูแล (1 เจ้าหน้าที่ต่อ 1 สนาม)"
        className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200/80 bg-white"
      >
        {/* Option: Unassigned */}
        {query.trim().length === 0 ? (
          <button
            type="button"
            role="radio"
            aria-checked={selectedId === null}
            onClick={() => setSelectedId(null)}
            className={cn(
              "flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors",
              selectedId === null ? "bg-slate-50" : "hover:bg-slate-50/70"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                selectedId === null
                  ? "border-brand-blue bg-brand-blue text-white"
                  : "border-slate-300 bg-white"
              )}
            >
              {selectedId === null ? (
                <Check className="size-2.5" strokeWidth={3} />
              ) : null}
            </span>
            <span className="font-secondary text-sm text-slate-600">
              ยังไม่มอบหมายสนาม
            </span>
          </button>
        ) : null}

        {filteredFacilities.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
            <Building2
              className="size-6 text-slate-300"
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <p className="mt-2 font-secondary text-xs text-slate-500">
              ไม่พบสนามที่ตรงกับคำค้นหา
            </p>
          </div>
        ) : (
          filteredFacilities.map((facility) => {
            const isSelected = selectedId === facility.id;
            const otherStaffName =
              facility.assignedStaffId && facility.assignedStaffId !== staff.id
                ? staffNameById.get(facility.assignedStaffId) ?? "เจ้าหน้าที่อื่น"
                : null;

            return (
              <button
                key={facility.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedId(facility.id)}
                className={cn(
                  "flex w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors",
                  isSelected ? "bg-blue-50/45" : "hover:bg-slate-50/75"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                    isSelected
                      ? "border-brand-blue bg-brand-blue text-white"
                      : "border-slate-300 bg-white"
                  )}
                >
                  {isSelected ? (
                    <Check className="size-2.5" strokeWidth={3} />
                  ) : null}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-secondary text-sm font-medium text-slate-900">
                      {facility.name}
                    </span>
                    <StatusBadge
                      variant={
                        facility.status === "open" ? "active" : "warning"
                      }
                      label={
                        facility.status === "open" ? "เปิดใช้งาน" : "ปิดปรับปรุง"
                      }
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-secondary text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin
                        className="size-3 text-slate-400"
                        aria-hidden="true"
                      />
                      {facility.sportType}
                    </span>
                    {otherStaffName ? (
                      <span className="text-gold-800">
                        · ปัจจุบันดูแลโดย {otherStaffName} (จะโอนมาให้คนนี้)
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-1">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="h-10 w-full rounded-lg font-semibold"
        >
          {isSubmitting ? "กำลังบันทึก..." : "บันทึกสนามที่ดูแล"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={onCancel}
          className="h-9 w-full rounded-lg border-slate-200 text-slate-600 hover:bg-slate-50"
        >
          ยกเลิก
        </Button>
      </div>
    </form>
  );
}
