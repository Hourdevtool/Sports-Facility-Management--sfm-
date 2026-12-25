"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  LayoutGrid,
  LayoutList,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  Users,
  Volleyball,
  Wrench,
  X,
} from "lucide-react";

import { FacilityForm } from "@/app/components/facilities/FacilityForm";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import {
  GuidedSearchInput,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Skeleton } from "@/app/components/ui/skeleton";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { requestJson, uploadFormFile } from "@/lib/api-client";
import {
  formatSlotDurationThai,
  summarizeFacilityTimeSlots,
} from "@/lib/facilities/time-slots";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ADMIN_FACILITY_PERMISSIONS,
  type FacilityFilterStatus,
  type FacilityFormValues,
  type FacilityItemDTO,
  type FacilityStaffMemberDTO,
  type FacilityStatus,
  type FacilityTimeSlotDTO,
} from "@/types/facility";

type TableSortField = "name" | "maxPlayers" | "status";
type SortDirection = "asc" | "desc";
type ViewMode = "table" | "cards";

type ToggleableColumnKey =
  | "sportType"
  | "maxPlayers"
  | "timeSlots"
  | "staff"
  | "status";

type DrawerMode =
  | { readonly kind: "create" }
  | { readonly kind: "edit"; readonly facilityId: number };

const PAGE_SIZE_OPTIONS = [6, 12, 24, 48] as const;

export interface FacilityManagementWorkspaceProps {
  readonly initialFacilities: readonly FacilityItemDTO[];
  readonly staffOptions: readonly FacilityStaffMemberDTO[];
}

export function FacilityManagementWorkspace({
  initialFacilities,
  staffOptions,
}: FacilityManagementWorkspaceProps) {
  // พื้นที่ทำงานหลักของคณะกรรมการสำหรับจัดการสนามกีฬา หลายช่วงเวลา และผู้ดูแลสนาม
  const [facilities, setFacilities] =
    React.useState<readonly FacilityItemDTO[]>(initialFacilities);
  const [viewMode, setViewMode] = React.useState<ViewMode>("table");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [statusFilter, setStatusFilter] =
    React.useState<FacilityFilterStatus>("all");
  const [sportFilter, setSportFilter] = React.useState<string>("all");
  const [sortField, setSortField] = React.useState<TableSortField>("name");
  const [sortDirection, setSortDirection] =
    React.useState<SortDirection>("asc");
  const [pageSize, setPageSize] = React.useState<number>(12);
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [visibleColumns, setVisibleColumns] = React.useState<
    Readonly<Record<ToggleableColumnKey, boolean>>
  >({
    sportType: true,
    maxPlayers: true,
    timeSlots: true,
    staff: true,
    status: true,
  });

  const [expandedFacilityIds, setExpandedFacilityIds] = React.useState<
    ReadonlySet<number>
  >(() => new Set());
  const [pendingSlotKeys, setPendingSlotKeys] = React.useState<
    ReadonlySet<string>
  >(() => new Set());

  const [sheetOpen, setSheetOpen] = React.useState<boolean>(false);
  const [drawerMode, setDrawerMode] = React.useState<DrawerMode>({
    kind: "create",
  });
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  const staffById = React.useMemo(() => {
    const map = new Map<string, FacilityStaffMemberDTO>();
    for (const member of staffOptions) {
      map.set(member.id, member);
    }
    return map;
  }, [staffOptions]);

  const openCount = React.useMemo(
    () => facilities.filter((item) => item.status === "open").length,
    [facilities]
  );
  const maintenanceCount = facilities.length - openCount;

  const slotTotals = React.useMemo(() => {
    let activeSlots = 0;
    let totalSlots = 0;
    let openCapacity = 0;

    for (const item of facilities) {
      totalSlots += item.timeSlots.length;
      if (item.status === "open") {
        openCapacity += item.maxPlayers;
        for (const slot of item.timeSlots) {
          if (slot.isActive) activeSlots += 1;
        }
      }
    }
    return { activeSlots, totalSlots, openCapacity };
  }, [facilities]);

  const facilitiesNeedingReassign = React.useMemo(
    () => facilities.filter((item) => item.staffStatus === "suspended"),
    [facilities]
  );

  const sportCategories = React.useMemo(() => {
    const unique = new Set<string>();
    for (const item of facilities) {
      unique.add(item.sportType);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, "th"));
  }, [facilities]);

  const editingFacility = React.useMemo(() => {
    if (drawerMode.kind !== "edit") return null;
    return facilities.find((item) => item.id === drawerMode.facilityId) ?? null;
  }, [facilities, drawerMode]);

  const assignedFacilitiesByStaffId = React.useMemo(() => {
    const map = new Map<string, string[]>();
    const excludeId =
      drawerMode.kind === "edit" ? drawerMode.facilityId : null;
    for (const item of facilities) {
      if (excludeId !== null && item.id === excludeId) continue;
      if (!item.staffId) continue;
      const list = map.get(item.staffId);
      if (list) {
        list.push(item.name);
      } else {
        map.set(item.staffId, [item.name]);
      }
    }
    return map as ReadonlyMap<string, readonly string[]>;
  }, [facilities, drawerMode]);

  const resolveStaffName = React.useCallback(
    (facility: FacilityItemDTO): string | null =>
      // หาชื่อเจ้าหน้าที่ผู้ดูแลสนามจากข้อมูลสนามหรือรายการเจ้าหน้าที่
      facility.staffName ??
      (facility.staffId
        ? staffById.get(facility.staffId)?.fullName ?? null
        : null),
    [staffById]
  );

  const filteredFacilities = React.useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    const matched = facilities.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (sportFilter !== "all" && item.sportType !== sportFilter) {
        return false;
      }
      if (!keyword) return true;

      const staffName = (resolveStaffName(item) ?? "").toLowerCase();

      return (
        item.name.toLowerCase().includes(keyword) ||
        item.sportType.toLowerCase().includes(keyword) ||
        staffName.includes(keyword)
      );
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name, "th");
      } else if (sortField === "maxPlayers") {
        comparison = a.maxPlayers - b.maxPlayers;
      } else {
        comparison = a.status.localeCompare(b.status);
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return sorted;
  }, [
    facilities,
    searchQuery,
    statusFilter,
    sportFilter,
    sortField,
    sortDirection,
    resolveStaffName,
  ]);

  const searchSuggestions = React.useMemo<readonly GuidedSearchSuggestion[]>(
    () =>
      filteredFacilities.map((facility) => {
        const summary = summarizeFacilityTimeSlots(facility.timeSlots);
        return {
          id: String(facility.id),
          title: facility.name,
          subtitle: `${facility.sportType} · สูงสุด ${facility.maxPlayers} คน`,
          meta:
            summary.totalCount > 0
              ? `เปิด ${summary.activeCount}/${summary.totalCount} ช่วง`
              : "ยังไม่ตั้งช่วงเวลา",
          badge: (
            <StatusBadge
              variant={facility.status === "open" ? "active" : "warning"}
              label={facility.status === "open" ? "เปิด" : "ปิดปรับปรุง"}
            />
          ),
        };
      }),
    [filteredFacilities]
  );

  const searchHints = React.useMemo<readonly string[]>(() => {
    const hints: string[] = [];
    const first = facilities[0];
    const second = facilities[1];
    if (first) hints.push(first.sportType);
    if (second && second.sportType !== first?.sportType) {
      hints.push(second.sportType);
    }
    const firstStaff = staffOptions[0];
    if (firstStaff) {
      hints.push(firstStaff.fullName.split(" ")[0] ?? firstStaff.fullName);
    }
    return hints;
  }, [facilities, staffOptions]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredFacilities.length / pageSize)
  );
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedFacilities = React.useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredFacilities.slice(start, start + pageSize);
  }, [filteredFacilities, safeCurrentPage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== "all" ||
    sportFilter !== "all";

  const handleOpenCreate = () => {
    // เปิดลิ้นชักสำหรับเพิ่มสนามกีฬาใหม่
    setDrawerMode({ kind: "create" });
    setSheetOpen(true);
  };

  const handleOpenEdit = (facilityId: number) => {
    // เปิดลิ้นชักสำหรับแก้ไขข้อมูลสนามกีฬาและช่วงเวลาที่เลือก
    setDrawerMode({ kind: "edit", facilityId });
    setSheetOpen(true);
  };

  const handleCloseSheet = () => {
    // ปิดลิ้นชักจัดการสนามกีฬา
    setSheetOpen(false);
  };

  const handleSearchChange = (value: string) => {
    // อัปเดตคำค้นหาและรีเซ็ตกลับไปหน้าแรก
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (next: FacilityFilterStatus) => {
    // เปลี่ยนตัวกรองสถานะสนามและรีเซ็ตกลับไปหน้าแรก
    setStatusFilter(next);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    // ล้างคำค้นหาและตัวกรองทั้งหมดกลับเป็นค่าเริ่มต้น
    setSearchQuery("");
    setStatusFilter("all");
    setSportFilter("all");
    setCurrentPage(1);
  };

  const handleColumnSort = (field: TableSortField) => {
    // สลับทิศทางหรือเปลี่ยนคอลัมน์ที่ใช้เรียงลำดับตารางสนาม
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const toggleColumnVisibility = (key: ToggleableColumnKey) => {
    // สลับการแสดงหรือซ่อนคอลัมน์ในตารางสนาม
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleExpandedFacility = (facilityId: number) => {
    // กางหรือยุบรายการช่วงเวลาของสนามที่เลือก
    setExpandedFacilityIds((prev) => {
      const next = new Set(prev);
      if (next.has(facilityId)) {
        next.delete(facilityId);
      } else {
        next.add(facilityId);
      }
      return next;
    });
  };

  const handleSaveFacility = async (
    values: FacilityFormValues
  ): Promise<boolean> => {
    // อัปโหลดรูปภาพ (ถ้ามี) และบันทึกข้อมูลสนามพร้อมหลายช่วงเวลาไปยัง API
    setIsSubmitting(true);
    try {
      let resolvedImageUrl = values.imageUrl;

      if (values.imageFile) {
        const uploadRes = await uploadFormFile<{ readonly imageUrl: string }>(
          "/api/admin/facilities/upload",
          values.imageFile
        );
        if (!uploadRes.ok) {
          notify.error(uploadRes.message);
          return false;
        }
        resolvedImageUrl = uploadRes.data.imageUrl;
      }

      const payload = {
        name: values.name,
        sportType: values.sportType,
        maxPlayers: values.maxPlayers,
        timeSlots: values.timeSlots,
        status: values.status,
        imageUrl: resolvedImageUrl,
        staffId: values.staffId,
      };

      if (drawerMode.kind === "edit") {
        const res = await requestJson<FacilityItemDTO>(
          `/api/admin/facilities/${drawerMode.facilityId}`,
          "PATCH",
          payload
        );
        if (!res.ok) {
          notify.error(res.message);
          return false;
        }

        setFacilities((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item))
        );
        handleCloseSheet();
        const summary = summarizeFacilityTimeSlots(res.data.timeSlots);
        notify.success(`บันทึกการแก้ไข "${res.data.name}" แล้ว`, {
          description: `เปิดรับจอง ${summary.activeCount}/${summary.totalCount} ช่วงเวลา`,
        });
        return true;
      }

      const res = await requestJson<FacilityItemDTO>(
        "/api/admin/facilities",
        "POST",
        payload
      );
      if (!res.ok) {
        notify.error(res.message);
        return false;
      }

      setFacilities((prev) => [res.data, ...prev]);
      setCurrentPage(1);
      handleCloseSheet();
      const summary = summarizeFacilityTimeSlots(res.data.timeSlots);
      notify.success(`เพิ่ม "${res.data.name}" เรียบร้อยแล้ว`, {
        description: `รองรับสูงสุด ${res.data.maxPlayers} คน · ${summary.totalCount} ช่วงเวลา`,
      });
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleTimeSlot = async (
    facility: FacilityItemDTO,
    slot: FacilityTimeSlotDTO
  ) => {
    // สลับสถานะเปิด/ปิดรับจองของช่วงเวลาเดี่ยวจากหน้าตารางหรือการ์ดได้ทันที
    const slotKey = `${facility.id}-${slot.id}`;
    if (pendingSlotKeys.has(slotKey)) return;

    const nextActive = !slot.isActive;
    setPendingSlotKeys((prev) => new Set(prev).add(slotKey));

    try {
      const res = await requestJson<FacilityItemDTO>(
        `/api/admin/facilities/${facility.id}/times/${slot.id}`,
        "PATCH",
        { isActive: nextActive }
      );
      if (!res.ok) {
        notify.error(res.message);
        return;
      }

      setFacilities((prev) =>
        prev.map((item) => (item.id === res.data.id ? res.data : item))
      );

      notify.success(
        `${nextActive ? "เปิดรับจอง" : "ปิดชั่วคราว"}ช่วง ${slot.openTime}–${slot.closeTime} แล้ว`
      );
    } finally {
      setPendingSlotKeys((prev) => {
        const next = new Set(prev);
        next.delete(slotKey);
        return next;
      });
    }
  };

  const handleToggleStatus = async (facility: FacilityItemDTO) => {
    // ถามยืนยันและสลับสถานะสนามหลักระหว่างเปิดให้บริการกับปิดปรับปรุง
    const nextStatus: FacilityStatus =
      facility.status === "open" ? "maintenance" : "open";
    const isClosing = nextStatus === "maintenance";

    const confirmed = await notify.confirm({
      title: isClosing
        ? `ปิดปรับปรุง "${facility.name}"?`
        : `เปิดให้บริการ "${facility.name}"?`,
      description: isClosing
        ? "สนามจะไม่สามารถจองผ่านระบบได้ชั่วคราวจนกว่าจะเปิดให้บริการอีกครั้ง"
        : "ประชาชนและโค้ชจะสามารถจองใช้งานสนามนี้ได้ตามช่วงเวลาที่เปิดรับจอง",
      confirmText: isClosing ? "ปิดปรับปรุง" : "เปิดให้บริการ",
      cancelText: "ยกเลิก",
      tone: isClosing ? "destructive" : "primary",
    });

    if (!confirmed) return;

    const res = await requestJson<FacilityItemDTO>(
      `/api/admin/facilities/${facility.id}`,
      "PATCH",
      { status: nextStatus }
    );
    if (!res.ok) {
      notify.error(res.message);
      return;
    }

    setFacilities((prev) =>
      prev.map((item) => (item.id === res.data.id ? res.data : item))
    );

    if (isClosing) {
      notify.info(`เปลี่ยนสถานะ "${facility.name}" เป็นปิดปรับปรุงแล้ว`);
    } else {
      notify.success(`เปิดให้บริการ "${facility.name}" แล้ว`);
    }
  };

  const handleDeleteFacility = async (facility: FacilityItemDTO) => {
    // ถามยืนยันและลบข้อมูลสนามกีฬาออกจากระบบ
    const confirmed = await notify.confirm({
      title: `ลบ "${facility.name}" ออกจากระบบ?`,
      description:
        "ข้อมูลสนามและช่วงเวลาทั้งหมดของสนามนี้จะถูกลบถาวร หากต้องการหยุดให้บริการชั่วคราวแนะนำให้เปลี่ยนสถานะเป็นปิดปรับปรุงแทน",
      confirmText: "ลบสนาม",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });

    if (!confirmed) return;

    const res = await requestJson<{ readonly id: number }>(
      `/api/admin/facilities/${facility.id}`,
      "DELETE"
    );
    if (!res.ok) {
      notify.error(res.message);
      return;
    }

    setFacilities((prev) => prev.filter((item) => item.id !== facility.id));
    notify.info(`ลบ "${facility.name}" เรียบร้อยแล้ว`);
  };

  const renderSortIcon = (field: TableSortField) => {
    // แสดงไอคอนลูกศรเรียงลำดับตามคอลัมน์และทิศทางปัจจุบัน
    if (sortField !== field) {
      return (
        <ArrowUpDown
          className="size-3.5 text-slate-400"
          aria-hidden="true"
        />
      );
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="size-3.5 text-brand-blue" aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3.5 text-brand-blue" aria-hidden="true" />
    );
  };

  const visibleTableColCount =
    2 +
    (visibleColumns.sportType ? 1 : 0) +
    (visibleColumns.maxPlayers ? 1 : 0) +
    (visibleColumns.timeSlots ? 1 : 0) +
    (visibleColumns.staff ? 1 : 0) +
    (visibleColumns.status ? 1 : 0);

  const drawerTitle =
    drawerMode.kind === "edit"
      ? `แก้ไขสนาม: ${editingFacility?.name ?? ""}`
      : "เพิ่มสนามใหม่";

  const drawerDescription =
    drawerMode.kind === "edit"
      ? "ปรับปรุงข้อมูลสนาม ช่วงเวลาเปิดให้บริการ รูปภาพ และเจ้าหน้าที่ดูแล"
      : "กรอกข้อมูลสนามกีฬาใหม่พร้อมกำหนดช่วงเวลาเปิดให้บริการและเจ้าหน้าที่ดูแล";

  const rangeStart =
    filteredFacilities.length === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(
    safeCurrentPage * pageSize,
    filteredFacilities.length
  );

  return (
    <div className="flex min-h-full flex-col bg-white">
      {/* Grounded Header & Summary Band */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="w-full px-5 pt-6 pb-5 sm:px-6 sm:pt-7 lg:px-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-primary text-2xl font-bold tracking-[-0.02em] text-slate-950 sm:text-3xl">
                จัดการสนามกีฬา
              </h1>
              <p className="mt-1 font-secondary text-sm text-slate-500">
                ดูแลรายการสนามกีฬา กำหนดหลายช่วงเวลาเปิดบริการในแต่ละวัน
                และมอบหมายเจ้าหน้าที่ดูแลประจำสนาม
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="default"
                onClick={handleOpenCreate}
                className="h-9 rounded-lg px-3.5 text-xs font-semibold"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>เพิ่มสนามใหม่</span>
              </Button>
            </div>
          </header>

          {/* Interactive Summary Strip */}
          <section
            aria-label="สรุปข้อมูลสนามกีฬา"
            className="mt-5 grid grid-cols-1 divide-y divide-slate-200/80 overflow-hidden rounded-lg border border-slate-200/80 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
          >
            <button
              type="button"
              aria-pressed={statusFilter === "all"}
              onClick={() => handleStatusFilterChange("all")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/35",
                statusFilter === "all" && "bg-blue-50/30"
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  สนามทั้งหมด
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {facilities.length}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    สนาม
                  </span>
                </p>
              </div>
              <Building2
                className="size-5 text-brand-blue/80"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {statusFilter === "all" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-brand-blue"
                />
              ) : null}
            </button>

            <button
              type="button"
              aria-pressed={statusFilter === "open"}
              onClick={() => handleStatusFilterChange("open")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600/35",
                statusFilter === "open" && "bg-emerald-50/30"
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  เปิดให้บริการ
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {openCount}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    สนาม
                  </span>
                </p>
              </div>
              <CheckCircle2
                className="size-5 text-emerald-600/80"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {statusFilter === "open" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-600"
                />
              ) : null}
            </button>

            <button
              type="button"
              aria-pressed={statusFilter === "maintenance"}
              onClick={() => handleStatusFilterChange("maintenance")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-600/35",
                statusFilter === "maintenance" && "bg-gold-50/60"
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  ปิดปรับปรุง
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {maintenanceCount}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    สนาม
                  </span>
                </p>
              </div>
              <Wrench
                className="size-5 text-gold-600"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {statusFilter === "maintenance" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-gold-500"
                />
              ) : null}
            </button>

            <div className="flex items-center justify-between px-4 py-3.5">
              <div className="min-w-0">
                <p className="font-secondary text-xs font-medium text-slate-500">
                  ช่วงเวลาที่เปิดรับจอง
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {slotTotals.activeSlots}
                  <span className="font-secondary text-sm font-medium text-slate-400">
                    /{slotTotals.totalSlots}
                  </span>{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    ช่วง
                  </span>
                </p>
                <p className="mt-0.5 font-secondary text-xs text-slate-400 tabular-nums">
                  รองรับพร้อมกัน {slotTotals.openCapacity.toLocaleString("th-TH")}{" "}
                  คน
                </p>
              </div>
              <Clock
                className="size-5 shrink-0 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
          </section>
        </div>
      </div>

      {/* Main Content Section */}
      <main className="w-full flex-1 px-5 py-6 sm:px-6 lg:px-8">
        {facilitiesNeedingReassign.length > 0 ? (
          <div
            role="alert"
            className="mb-4 flex flex-col gap-3 rounded-lg border border-red-200/90 bg-red-50/75 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-primary text-xs font-semibold text-destructive">
                  มี {facilitiesNeedingReassign.length}{" "}
                  สนามที่เจ้าหน้าที่ดูแลถูกระงับสิทธิ์
                </p>
                <p className="mt-0.5 font-secondary text-xs text-red-900/80">
                  กรุณาเปลี่ยนผู้ดูแลสนามเป็นเจ้าหน้าที่ที่ใช้งานอยู่:{" "}
                  {facilitiesNeedingReassign.map((f) => f.name).join(", ")}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleOpenEdit(facilitiesNeedingReassign[0]!.id)}
              className="h-8 shrink-0 rounded-md border-red-200 bg-white px-3 text-xs font-medium text-destructive hover:bg-red-50"
            >
              เปลี่ยนเจ้าหน้าที่
            </Button>
          </div>
        ) : null}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="w-full sm:max-w-sm">
              <GuidedSearchInput
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="ค้นหาชื่อสนาม, ประเภทกีฬา หรือเจ้าหน้าที่..."
                ariaLabel="ค้นหาสนามกีฬา"
                hints={searchHints}
                quickFilters={[
                  {
                    id: "all",
                    label: `ทั้งหมด (${facilities.length})`,
                    active: statusFilter === "all",
                    onSelect: () => handleStatusFilterChange("all"),
                  },
                  {
                    id: "open",
                    label: `เปิดให้บริการ (${openCount})`,
                    active: statusFilter === "open",
                    onSelect: () => handleStatusFilterChange("open"),
                  },
                  {
                    id: "maintenance",
                    label: `ปิดปรับปรุง (${maintenanceCount})`,
                    active: statusFilter === "maintenance",
                    onSelect: () => handleStatusFilterChange("maintenance"),
                  },
                ]}
                suggestions={searchSuggestions}
                onSelectSuggestion={(suggestion) => {
                  handleSearchChange(suggestion.title);
                }}
              />
            </div>

            <Select
              value={sportFilter}
              onValueChange={(value) => {
                if (value) {
                  setSportFilter(value);
                  setCurrentPage(1);
                }
              }}
            >
              <SelectTrigger
                aria-label="กรองตามประเภทกีฬา"
                className="h-9 w-[160px] rounded-lg border-slate-200 bg-white px-3 font-secondary text-xs text-slate-700 hover:border-slate-300"
              >
                <SelectValue placeholder="ทุกประเภทกีฬา" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ทุกประเภทกีฬา</SelectItem>
                {sportCategories.map((sport) => (
                  <SelectItem key={sport} value={sport}>
                    {sport}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 rounded-lg px-2.5 text-xs text-slate-600"
              >
                <span>รีเซ็ต</span>
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            {/* View Switcher (Table / Cards) */}
            <div
              role="group"
              aria-label="รูปแบบการแสดงผล"
              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100/75 p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === "table"}
                onClick={() => setViewMode("table")}
                className={cn(
                  "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 font-secondary text-xs font-medium transition-colors",
                  viewMode === "table"
                    ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <LayoutList className="size-3.5" aria-hidden="true" />
                <span>ตาราง</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "cards"}
                onClick={() => setViewMode("cards")}
                className={cn(
                  "inline-flex h-full cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 font-secondary text-xs font-medium transition-colors",
                  viewMode === "cards"
                    ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                <span>การ์ด</span>
              </button>
            </div>

            {viewMode === "table" ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      className="h-9 rounded-lg border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    >
                      <SlidersHorizontal
                        className="size-3.5"
                        aria-hidden="true"
                      />
                      <span>มุมมองคอลัมน์</span>
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuLabel>แสดงคอลัมน์</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.sportType}
                    onCheckedChange={() => toggleColumnVisibility("sportType")}
                  >
                    ประเภทกีฬา
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.maxPlayers}
                    onCheckedChange={() => toggleColumnVisibility("maxPlayers")}
                  >
                    ผู้ใช้สูงสุด
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.timeSlots}
                    onCheckedChange={() => toggleColumnVisibility("timeSlots")}
                  >
                    ช่วงเวลาเปิดบริการ
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.staff}
                    onCheckedChange={() => toggleColumnVisibility("staff")}
                  >
                    เจ้าหน้าที่ดูแล
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.status}
                    onCheckedChange={() => toggleColumnVisibility("status")}
                  >
                    สถานะ
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>

        {/* Empty State */}
        {paginatedFacilities.length === 0 ? (
          <section
            aria-label="รายการสนามกีฬาทั้งหมด"
            className="mt-3.5 flex flex-col items-center justify-center rounded-lg border border-slate-200/90 bg-white px-6 py-16 text-center"
          >
            <div className="flex size-10 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-slate-400">
              <Volleyball
                className="size-5"
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </div>
            <p className="mt-3 font-primary text-sm font-semibold text-slate-900">
              {hasActiveFilters
                ? "ไม่พบสนามกีฬาที่ตรงกับเงื่อนไข"
                : "ยังไม่มีข้อมูลสนามกีฬาในระบบ"}
            </p>
            <p className="mt-1 font-secondary text-xs text-slate-500">
              {hasActiveFilters
                ? "ลองเปลี่ยนคำค้นหาหรือรีเซ็ตตัวกรองเพื่อดูสนามทั้งหมด"
                : "เริ่มต้นเพิ่มสนามแรกพร้อมกำหนดจำนวนผู้ใช้สูงสุดและช่วงเวลาเปิดบริการ"}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                  className="h-9 rounded-lg border-slate-200"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>แสดงทั้งหมด</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleOpenCreate}
                  className="h-9 rounded-lg font-semibold"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>เพิ่มสนามใหม่</span>
                </Button>
              )}
            </div>
          </section>
        ) : (
          <section
            aria-label="รายการสนามกีฬาทั้งหมด"
            className="mt-3.5 space-y-3.5"
          >
            {/* CARD VIEW MODE */}
            {viewMode === "cards" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {paginatedFacilities.map((facility) => {
                  const isOpen = facility.status === "open";
                  const staffName = resolveStaffName(facility);
                  const summary = summarizeFacilityTimeSlots(
                    facility.timeSlots
                  );
                  const isExpanded = expandedFacilityIds.has(facility.id);
                  const displayedSlots = isExpanded
                    ? facility.timeSlots
                    : facility.timeSlots.slice(0, 4);
                  const hiddenSlotCount = Math.max(
                    0,
                    facility.timeSlots.length - displayedSlots.length
                  );

                  return (
                    <article
                      key={facility.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white transition-colors hover:border-slate-300"
                    >
                      {/* Visual Header */}
                      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-100">
                        {facility.imageUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={facility.imageUrl}
                            alt={facility.name}
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="flex size-full flex-col items-center justify-center gap-2 bg-slate-100/80 text-slate-400">
                            <Volleyball
                              className="size-8 text-slate-300"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span className="font-secondary text-xs text-slate-400">
                              ยังไม่มีรูปภาพสนาม
                            </span>
                          </div>
                        )}

                        <div className="absolute top-3 right-3 left-3 flex items-start justify-between gap-2">
                          <Badge
                            variant="outline"
                            className="rounded-md border-slate-200/90 bg-white/95 px-2 py-0.5 font-secondary text-xs font-medium text-slate-700"
                          >
                            {facility.sportType}
                          </Badge>
                          <StatusBadge
                            surface="pill"
                            variant={isOpen ? "active" : "warning"}
                            label={isOpen ? "เปิดให้บริการ" : "ปิดปรับปรุง"}
                            className="bg-white/95"
                          />
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div>
                          <h2 className="truncate font-primary text-base font-semibold text-slate-950">
                            {facility.name}
                          </h2>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-secondary text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users
                                className="size-3.5 text-slate-400"
                                aria-hidden="true"
                              />
                              สูงสุด {facility.maxPlayers} คน
                            </span>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1",
                                facility.staffStatus === "suspended" &&
                                  "text-destructive"
                              )}
                            >
                              {staffName
                                ? `ดูแลโดย ${staffName}`
                                : "ยังไม่กำหนดเจ้าหน้าที่"}
                            </span>
                          </div>
                          {facility.staffStatus === "suspended" ? (
                            <div className="mt-2">
                              <StatusBadge
                                surface="pill"
                                variant="suspended"
                                label="เจ้าหน้าที่ถูกระงับ · กรุณาเปลี่ยนผู้ดูแล"
                              />
                            </div>
                          ) : null}
                        </div>

                        {/* Interactive Multi-Slot Section */}
                        <div className="mt-auto space-y-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-secondary text-xs font-medium text-slate-600">
                              ช่วงเวลาเปิดรับจอง (เปิด {summary.activeCount}/
                              {summary.totalCount})
                            </span>
                            {facility.timeSlots.length > 4 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleExpandedFacility(facility.id)
                                }
                                className="cursor-pointer font-secondary text-xs font-medium text-brand-blue hover:underline"
                              >
                                {isExpanded
                                  ? "ย่อช่วงเวลา"
                                  : `ดูทั้งหมด (${facility.timeSlots.length})`}
                              </button>
                            ) : null}
                          </div>

                          {facility.timeSlots.length === 0 ? (
                            <p className="font-secondary text-xs text-slate-400">
                              ยังไม่ได้กำหนดช่วงเวลาเปิดให้บริการ
                            </p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {displayedSlots.map((slot) => {
                                const slotKey = `${facility.id}-${slot.id}`;
                                const isPending = pendingSlotKeys.has(slotKey);
                                return (
                                  <button
                                    key={slot.id}
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      void handleToggleTimeSlot(facility, slot)
                                    }
                                    title={
                                      slot.isActive
                                        ? "คลิกเพื่อปิดรับจองช่วงนี้ชั่วคราว"
                                        : "คลิกเพื่อเปิดรับจองช่วงนี้"
                                    }
                                    className={cn(
                                      "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 font-primary text-xs font-medium transition-colors tabular-nums disabled:cursor-wait disabled:opacity-60",
                                      slot.isActive
                                        ? "border-emerald-200 bg-emerald-50/75 text-emerald-900 hover:bg-emerald-100/75"
                                        : "border-slate-200 bg-slate-100/80 text-slate-500 line-through hover:bg-slate-200/70"
                                    )}
                                  >
                                    {isPending ? (
                                      <Loader2
                                        className="size-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <span
                                        aria-hidden="true"
                                        className={cn(
                                          "size-1.5 rounded-full",
                                          slot.isActive
                                            ? "bg-emerald-500"
                                            : "bg-slate-400"
                                        )}
                                      />
                                    )}
                                    <span>
                                      {slot.openTime}–{slot.closeTime}
                                    </span>
                                  </button>
                                );
                              })}
                              {hiddenSlotCount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleExpandedFacility(facility.id)
                                  }
                                  className="inline-flex cursor-pointer items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-secondary text-xs font-medium text-slate-600 hover:bg-slate-100"
                                >
                                  +{hiddenSlotCount} ช่วง
                                </button>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleToggleStatus(facility)}
                            className="h-8 rounded-md border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                          >
                            {isOpen ? "ปิดปรับปรุง" : "เปิดให้บริการ"}
                          </Button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteFacility(facility)}
                            aria-label={`ลบสนาม ${facility.name}`}
                            title="ลบสนาม"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenEdit(facility.id)}
                          className="h-8 rounded-md border-blue-200/80 bg-blue-50/70 px-3 font-secondary text-xs font-medium text-brand-blue hover:bg-blue-100/70"
                        >
                          <Pencil className="size-3.5" aria-hidden="true" />
                          <span>แก้ไขข้อมูล</span>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              /* TABLE VIEW MODE */
              <div className="overflow-hidden rounded-lg border border-slate-200/90 bg-white">
                {/* Desktop Data Table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-slate-200/90 bg-slate-50/80 hover:bg-slate-50/80">
                        <TableHead className="pl-4">
                          <button
                            type="button"
                            onClick={() => handleColumnSort("name")}
                            className="-ml-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                          >
                            <span>ชื่อสนาม</span>
                            {renderSortIcon("name")}
                          </button>
                        </TableHead>
                        {visibleColumns.sportType ? (
                          <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                            ประเภท
                          </TableHead>
                        ) : null}
                        {visibleColumns.maxPlayers ? (
                          <TableHead>
                            <button
                              type="button"
                              onClick={() => handleColumnSort("maxPlayers")}
                              className="-ml-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                            >
                              <span>ผู้ใช้สูงสุด</span>
                              {renderSortIcon("maxPlayers")}
                            </button>
                          </TableHead>
                        ) : null}
                        {visibleColumns.timeSlots ? (
                          <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                            ช่วงเวลาเปิดบริการ
                          </TableHead>
                        ) : null}
                        {visibleColumns.staff ? (
                          <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                            เจ้าหน้าที่ดูแล
                          </TableHead>
                        ) : null}
                        {visibleColumns.status ? (
                          <TableHead>
                            <button
                              type="button"
                              onClick={() => handleColumnSort("status")}
                              className="-ml-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                            >
                              <span>สถานะ</span>
                              {renderSortIcon("status")}
                            </button>
                          </TableHead>
                        ) : null}
                        <TableHead className="w-[130px] pr-4 text-right font-secondary text-xs font-semibold text-slate-600">
                          จัดการ
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedFacilities.map((facility) => {
                        const isOpen = facility.status === "open";
                        const staffName = resolveStaffName(facility);
                        const summary = summarizeFacilityTimeSlots(
                          facility.timeSlots
                        );
                        const isExpanded = expandedFacilityIds.has(facility.id);
                        const previewSlots = facility.timeSlots.slice(0, 2);
                        const extraSlotsCount = Math.max(
                          0,
                          facility.timeSlots.length - previewSlots.length
                        );

                        return (
                          <React.Fragment key={facility.id}>
                            <TableRow className="border-b border-slate-100 transition-colors last:border-b-0 hover:bg-slate-50/80">
                              <TableCell className="py-3 pl-4">
                                <div className="flex items-center gap-3">
                                  {facility.imageUrl ? (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                      src={facility.imageUrl}
                                      alt={facility.name}
                                      className="size-9 shrink-0 rounded-md border border-slate-200/80 object-cover"
                                    />
                                  ) : (
                                    <span
                                      aria-hidden="true"
                                      className={cn(
                                        "inline-flex size-9 shrink-0 items-center justify-center rounded-md border",
                                        isOpen
                                          ? "border-blue-200/80 bg-blue-50/70 text-brand-blue"
                                          : "border-slate-200 bg-slate-100 text-slate-400"
                                      )}
                                    >
                                      <Volleyball
                                        className="size-4"
                                        strokeWidth={1.75}
                                      />
                                    </span>
                                  )}

                                  <p
                                    className={cn(
                                      "truncate font-secondary text-sm font-medium",
                                      isOpen
                                        ? "text-slate-900"
                                        : "text-slate-500"
                                    )}
                                  >
                                    {facility.name}
                                  </p>
                                </div>
                              </TableCell>

                              {visibleColumns.sportType ? (
                                <TableCell className="py-3 whitespace-nowrap">
                                  <Badge
                                    variant="outline"
                                    className="rounded-md border-slate-200 bg-slate-50/80 px-2 py-0.5 font-secondary text-xs font-normal text-slate-700"
                                  >
                                    {facility.sportType}
                                  </Badge>
                                </TableCell>
                              ) : null}

                              {visibleColumns.maxPlayers ? (
                                <TableCell className="py-3 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5 font-primary text-sm font-semibold text-slate-900 tabular-nums">
                                    <Users
                                      className="size-3.5 text-slate-400"
                                      aria-hidden="true"
                                    />
                                    <span>{facility.maxPlayers}</span>
                                    <span className="font-secondary text-xs font-normal text-slate-500">
                                      คน
                                    </span>
                                  </span>
                                </TableCell>
                              ) : null}

                              {visibleColumns.timeSlots ? (
                                <TableCell className="py-3">
                                  {facility.timeSlots.length === 0 ? (
                                    <span className="font-secondary text-xs text-slate-400">
                                      ยังไม่กำหนดช่วงเวลา
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {previewSlots.map((slot) => (
                                        <span
                                          key={slot.id}
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-primary text-xs font-medium tabular-nums",
                                            slot.isActive
                                              ? "border-emerald-200/80 bg-emerald-50/70 text-emerald-800"
                                              : "border-slate-200 bg-slate-100 text-slate-400 line-through"
                                          )}
                                        >
                                          {slot.openTime}–{slot.closeTime}
                                        </span>
                                      ))}
                                      {extraSlotsCount > 0 ? (
                                        <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-secondary text-xs font-medium text-slate-600 tabular-nums">
                                          +{extraSlotsCount}
                                        </span>
                                      ) : null}
                                      <button
                                        type="button"
                                        aria-expanded={isExpanded}
                                        onClick={() =>
                                          toggleExpandedFacility(facility.id)
                                        }
                                        aria-label={`${isExpanded ? "ยุบ" : "กางดู"}ช่วงเวลาทั้งหมดของ ${facility.name}`}
                                        className={cn(
                                          "inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 font-secondary text-xs font-medium transition-colors",
                                          isExpanded
                                            ? "bg-blue-50 text-brand-blue"
                                            : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                        )}
                                      >
                                        <span>
                                          {isExpanded
                                            ? "ซ่อน"
                                            : `ดู/สลับ (${summary.activeCount}/${summary.totalCount})`}
                                        </span>
                                        <ChevronDown
                                          className={cn(
                                            "size-3.5 transition-transform duration-150",
                                            isExpanded && "rotate-180"
                                          )}
                                          aria-hidden="true"
                                        />
                                      </button>
                                    </div>
                                  )}
                                </TableCell>
                              ) : null}

                              {visibleColumns.staff ? (
                                <TableCell className="py-3">
                                  {staffName ? (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span
                                        className={cn(
                                          "font-secondary text-sm",
                                          facility.staffStatus === "suspended"
                                            ? "text-destructive"
                                            : "text-slate-700"
                                        )}
                                      >
                                        {staffName}
                                      </span>
                                      {facility.staffStatus === "suspended" ? (
                                        <StatusBadge
                                          surface="pill"
                                          variant="suspended"
                                          label="ถูกระงับ · เปลี่ยนผู้ดูแล"
                                        />
                                      ) : null}
                                    </div>
                                  ) : (
                                    <span className="font-secondary text-xs text-slate-400">
                                      ยังไม่กำหนด
                                    </span>
                                  )}
                                </TableCell>
                              ) : null}

                              {visibleColumns.status ? (
                                <TableCell className="py-3 whitespace-nowrap">
                                  <StatusBadge
                                    surface="pill"
                                    variant={isOpen ? "active" : "warning"}
                                    label={
                                      isOpen ? "เปิดให้บริการ" : "ปิดปรับปรุง"
                                    }
                                  />
                                </TableCell>
                              ) : null}

                              <TableCell className="py-3 pr-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleOpenEdit(facility.id)}
                                    className="h-8 rounded-md border-blue-200/80 bg-blue-50/60 px-2.5 font-secondary text-xs font-medium text-brand-blue hover:bg-blue-100/70"
                                  >
                                    <Pencil
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>แก้ไข</span>
                                  </Button>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <button
                                          type="button"
                                          aria-label={`ตัวเลือกเพิ่มเติมสำหรับ ${facility.name}`}
                                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                                        >
                                          <MoreHorizontal
                                            className="size-4"
                                            aria-hidden="true"
                                          />
                                        </button>
                                      }
                                    />
                                    <DropdownMenuContent
                                      align="end"
                                      className="w-48"
                                    >
                                      <DropdownMenuItem
                                        onClick={() =>
                                          handleOpenEdit(facility.id)
                                        }
                                      >
                                        <Pencil
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>แก้ไขข้อมูลและช่วงเวลา</span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() =>
                                          toggleExpandedFacility(facility.id)
                                        }
                                      >
                                        <Clock
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {isExpanded
                                            ? "ซ่อนแถบช่วงเวลา"
                                            : "กางดูช่วงเวลาทั้งหมด"}
                                        </span>
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() =>
                                          void handleToggleStatus(facility)
                                        }
                                      >
                                        {isOpen ? (
                                          <>
                                            <Wrench
                                              className="size-3.5"
                                              aria-hidden="true"
                                            />
                                            <span>ปิดปรับปรุงชั่วคราว</span>
                                          </>
                                        ) : (
                                          <>
                                            <CheckCircle2
                                              className="size-3.5"
                                              aria-hidden="true"
                                            />
                                            <span>เปิดให้บริการ</span>
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={() =>
                                          void handleDeleteFacility(facility)
                                        }
                                        className="text-destructive focus:text-destructive"
                                      >
                                        <Trash2
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>ลบสนาม</span>
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>

                            {/* Expandable Multi-Slot Inline Drawer Row */}
                            {isExpanded ? (
                              <TableRow className="border-b border-slate-200/80 bg-slate-50/75 hover:bg-slate-50/75">
                                <TableCell
                                  colSpan={visibleTableColCount}
                                  className="px-4 py-3.5"
                                >
                                  <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-primary text-xs font-semibold text-slate-800">
                                          ช่วงเวลาเปิดบริการของ {facility.name}
                                        </span>
                                        <span className="rounded bg-white px-2 py-0.5 font-secondary text-xs font-medium text-slate-600 ring-1 ring-slate-200/80 tabular-nums">
                                          เปิด {summary.activeCount} /{" "}
                                          {summary.totalCount} ช่วง
                                        </span>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleOpenEdit(facility.id)
                                        }
                                        className="cursor-pointer font-secondary text-xs font-medium text-brand-blue hover:underline"
                                      >
                                        แก้ไขหรือเพิ่มช่วงเวลา →
                                      </button>
                                    </div>

                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                      {facility.timeSlots.map((slot) => {
                                        const slotKey = `${facility.id}-${slot.id}`;
                                        const isPending =
                                          pendingSlotKeys.has(slotKey);
                                        const durationLabel =
                                          formatSlotDurationThai(
                                            slot.openTime,
                                            slot.closeTime
                                          );

                                        return (
                                          <div
                                            key={slot.id}
                                            className={cn(
                                              "flex items-center justify-between gap-2 rounded-lg border px-3 py-2",
                                              slot.isActive
                                                ? "border-slate-200 bg-white"
                                                : "border-slate-200/70 bg-slate-100/70"
                                            )}
                                          >
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-1.5">
                                                <span
                                                  className={cn(
                                                    "font-primary text-xs font-semibold tabular-nums",
                                                    slot.isActive
                                                      ? "text-slate-900"
                                                      : "text-slate-500 line-through"
                                                  )}
                                                >
                                                  {slot.openTime} –{" "}
                                                  {slot.closeTime}
                                                </span>
                                                {slot.hasBookings ? (
                                                  <span
                                                    title="ช่วงเวลานี้มีประวัติการจอง"
                                                    className="inline-flex text-gold-700"
                                                  >
                                                    <Lock
                                                      className="size-3"
                                                      aria-hidden="true"
                                                    />
                                                  </span>
                                                ) : null}
                                              </div>
                                              {durationLabel ? (
                                                <p className="font-secondary text-xs text-slate-400">
                                                  ระยะเวลา {durationLabel}
                                                </p>
                                              ) : null}
                                            </div>

                                            <button
                                              type="button"
                                              role="switch"
                                              aria-checked={slot.isActive}
                                              disabled={isPending}
                                              onClick={() =>
                                                void handleToggleTimeSlot(
                                                  facility,
                                                  slot
                                                )
                                              }
                                              aria-label={`${slot.isActive ? "ปิดชั่วคราว" : "เปิดรับจอง"}ช่วง ${slot.openTime} ถึง ${slot.closeTime}`}
                                              className={cn(
                                                "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 font-secondary text-xs font-medium transition-colors disabled:cursor-wait disabled:opacity-60",
                                                slot.isActive
                                                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/70"
                                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                              )}
                                            >
                                              {isPending ? (
                                                <Loader2
                                                  className="size-3 animate-spin"
                                                  aria-hidden="true"
                                                />
                                              ) : (
                                                <span
                                                  aria-hidden="true"
                                                  className={cn(
                                                    "size-1.5 rounded-full",
                                                    slot.isActive
                                                      ? "bg-emerald-500"
                                                      : "bg-slate-400"
                                                  )}
                                                />
                                              )}
                                              <span>
                                                {slot.isActive
                                                  ? "เปิดใช้"
                                                  : "ปิดอยู่"}
                                              </span>
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ) : null}
                          </React.Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Mobile List (in Table Mode) */}
                <div className="divide-y divide-slate-100 md:hidden">
                  {paginatedFacilities.map((facility) => {
                    const isOpen = facility.status === "open";
                    const staffName = resolveStaffName(facility);
                    const summary = summarizeFacilityTimeSlots(
                      facility.timeSlots
                    );

                    return (
                      <div key={facility.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-primary text-sm font-semibold text-slate-900">
                              {facility.name}
                            </p>
                            <p className="mt-0.5 font-secondary text-xs text-slate-500">
                              {facility.sportType} · สูงสุด{" "}
                              {facility.maxPlayers} คน
                            </p>
                          </div>
                          <StatusBadge
                            surface="pill"
                            variant={isOpen ? "active" : "warning"}
                            label={isOpen ? "เปิดให้บริการ" : "ปิดปรับปรุง"}
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-secondary text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock
                              className="size-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            เปิด {summary.activeCount}/{summary.totalCount} ช่วง
                            {summary.spanLabel ? ` (${summary.spanLabel})` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users
                              className="size-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            {staffName ?? "ยังไม่กำหนดเจ้าหน้าที่"}
                          </span>
                        </div>

                        {facility.timeSlots.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {facility.timeSlots.map((slot) => {
                              const slotKey = `${facility.id}-${slot.id}`;
                              const isPending = pendingSlotKeys.has(slotKey);
                              return (
                                <button
                                  key={slot.id}
                                  type="button"
                                  disabled={isPending}
                                  onClick={() =>
                                    void handleToggleTimeSlot(facility, slot)
                                  }
                                  className={cn(
                                    "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 font-primary text-xs font-medium tabular-nums disabled:opacity-60",
                                    slot.isActive
                                      ? "border-emerald-200 bg-emerald-50/75 text-emerald-800"
                                      : "border-slate-200 bg-slate-100 text-slate-500 line-through"
                                  )}
                                >
                                  <span>
                                    {slot.openTime}–{slot.closeTime}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}

                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(facility.id)}
                            className="h-8 flex-1 rounded-md border-blue-200/80 bg-blue-50/60 text-xs font-medium text-brand-blue hover:bg-blue-100/70"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            <span>แก้ไข</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void handleToggleStatus(facility)}
                            className="h-8 rounded-md border-slate-200 bg-white px-3 text-xs text-slate-700"
                          >
                            {isOpen ? "ปิดปรับปรุง" : "เปิดให้บริการ"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pagination Footer */}
            <div className="flex flex-col gap-3 rounded-lg border border-slate-200/90 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-secondary text-xs text-slate-500 tabular-nums">
                แสดง {rangeStart}–{rangeEnd} จาก {filteredFacilities.length}{" "}
                สนาม
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                <div className="flex items-center gap-2">
                  <span className="font-secondary text-xs text-slate-500">
                    รายการต่อหน้า
                  </span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => {
                      if (value) {
                        setPageSize(Number(value));
                        setCurrentPage(1);
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="จำนวนรายการต่อหน้า"
                      className="h-8 w-[70px] rounded-md border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAGE_SIZE_OPTIONS.map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentPage(1)}
                    disabled={safeCurrentPage <= 1}
                    aria-label="หน้าแรก"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronsLeft className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={safeCurrentPage <= 1}
                    aria-label="หน้าก่อนหน้า"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronLeft className="size-3.5" aria-hidden="true" />
                  </button>
                  <span className="px-2 font-secondary text-xs font-medium text-slate-700 tabular-nums">
                    {safeCurrentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    disabled={safeCurrentPage >= totalPages}
                    aria-label="หน้าถัดไป"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={safeCurrentPage >= totalPages}
                    aria-label="หน้าสุดท้าย"
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-40"
                  >
                    <ChevronsRight className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Edge-Docked Right Slide-Over Drawer (Reusable FacilityForm) */}
      <SlideOverSheet
        open={sheetOpen}
        onClose={handleCloseSheet}
        title={drawerTitle}
        description={drawerDescription}
        defaultWidth={560}
      >
        <FacilityForm
          key={
            drawerMode.kind === "edit"
              ? `edit-facility-${drawerMode.facilityId}`
              : "create-facility"
          }
          editingFacility={editingFacility}
          existingSportTypes={sportCategories}
          staffOptions={staffOptions}
          assignedFacilitiesByStaffId={assignedFacilitiesByStaffId}
          permissions={DEFAULT_ADMIN_FACILITY_PERMISSIONS}
          isSubmitting={isSubmitting}
          onSubmit={handleSaveFacility}
          onCancel={handleCloseSheet}
        />
      </SlideOverSheet>
    </div>
  );
}

export function FacilityManagementWorkspaceSkeleton() {
  // แสดงโครงร่างระหว่างรอโหลดหน้าจัดการสนามกีฬา
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าจัดการสนามกีฬา"
      className="flex min-h-full flex-col bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="w-full px-5 pt-6 pb-5 sm:px-6 sm:pt-7 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Skeleton className="h-8 w-44 rounded-md" />
              <Skeleton className="h-4 w-80 rounded-md" />
            </div>
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        </div>
      </div>

      <div className="w-full flex-1 px-5 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2.5">
            <Skeleton className="h-10 w-72 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-9 w-32 rounded-lg" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
        </div>
        <div className="mt-3.5 overflow-hidden rounded-lg border border-slate-200/90">
          <div className="divide-y divide-slate-100 px-4 py-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-3.5"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-md" />
                  <Skeleton className="h-4 w-44 rounded" />
                </div>
                <Skeleton className="hidden h-5 w-20 rounded-md md:block" />
                <Skeleton className="hidden h-4 w-16 rounded md:block" />
                <Skeleton className="hidden h-4 w-32 rounded lg:block" />
                <Skeleton className="h-5 w-20 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
