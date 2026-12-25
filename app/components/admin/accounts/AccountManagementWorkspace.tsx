"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FileSpreadsheet,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";

import { AccountFormPanel } from "@/app/components/admin/accounts/AccountFormPanel";
import { StaffFacilityAssignmentPanel } from "@/app/components/admin/accounts/StaffFacilityAssignmentPanel";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import { Checkbox } from "@/app/components/ui/checkbox";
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
import { getThaiInitial } from "@/lib/navigation/sidebar";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  COMMITTEE_POSITIONS,
  type AccountFilterStatus,
  type AccountItemDTO,
  type AccountWorkspaceConfig,
  type CommitteePosition,
  type CreateAccountInput,
  type FacilityOptionDTO,
  type UpdateAccountInput,
} from "@/types/account";

type TableSortField = "createdAt" | "fullName" | "status";
type SortDirection = "asc" | "desc";

type ToggleableColumnKey =
  | "username"
  | "phoneNumber"
  | "committeePosition"
  | "facilities"
  | "status"
  | "createdAt";

const COMMITTEE_POSITION_BADGE_CLASS: Readonly<
  Record<CommitteePosition, string>
> = {
  ประธาน: "border-gold-300 bg-gold-50 text-gold-900",
  รองประธาน: "border-blue-200/90 bg-blue-50/75 text-brand-blue",
  เหรัญญิก: "border-emerald-200/90 bg-emerald-50/75 text-emerald-800",
};

type DrawerMode =
  | { readonly kind: "create"; readonly tab: "single" | "csv" }
  | { readonly kind: "edit"; readonly accountId: string }
  | { readonly kind: "facilities"; readonly staffId: string };

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

function formatThaiDateShort(isoDate: string): string {
  // แปลงวันที่ ISO เป็นรูปแบบย่อภาษาไทย
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  }).format(date);
}

export interface AccountManagementWorkspaceProps {
  readonly config: AccountWorkspaceConfig;
  readonly initialAccounts: readonly AccountItemDTO[];
  readonly initialFacilities?: readonly FacilityOptionDTO[];
  readonly currentUserId?: string;
  readonly onCreateAccount?: (
    input: CreateAccountInput,
  ) => Promise<AccountItemDTO | null>;
  readonly onUpdateAccount?: (
    input: UpdateAccountInput,
  ) => Promise<AccountItemDTO | null>;
  readonly onImportAccounts?: (
    rows: readonly CreateAccountInput[],
  ) => Promise<readonly AccountItemDTO[] | null>;
  readonly onToggleAccountStatus?: (
    account: AccountItemDTO,
    nextStatus: "active" | "suspended",
  ) => Promise<boolean>;
  readonly onAssignFacility?: (
    staffId: string,
    facilityId: number | null,
  ) => Promise<boolean>;
}

export function AccountManagementWorkspace({
  config,
  initialAccounts,
  initialFacilities = [],
  currentUserId,
  onCreateAccount,
  onUpdateAccount,
  onImportAccounts,
  onToggleAccountStatus,
  onAssignFacility,
}: AccountManagementWorkspaceProps) {
  // พื้นที่ทำงานหลักสำหรับค้นหา กรอง เรียงลำดับ และจัดการบัญชีผู้ใช้
  const router = useRouter();
  const [accounts, setAccounts] =
    React.useState<readonly AccountItemDTO[]>(initialAccounts);
  const [facilities, setFacilities] =
    React.useState<readonly FacilityOptionDTO[]>(initialFacilities);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [statusFilter, setStatusFilter] =
    React.useState<AccountFilterStatus>("all");
  const [positionFilter, setPositionFilter] = React.useState<
    "all" | CommitteePosition
  >("all");
  const [sortField, setSortField] = React.useState<TableSortField>("createdAt");
  const [sortDirection, setSortDirection] =
    React.useState<SortDirection>("desc");
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [visibleColumns, setVisibleColumns] = React.useState<
    Readonly<Record<ToggleableColumnKey, boolean>>
  >({
    username: true,
    phoneNumber: true,
    committeePosition: true,
    facilities: true,
    status: true,
    createdAt: true,
  });

  const [sheetOpen, setSheetOpen] = React.useState<boolean>(false);
  const [drawerMode, setDrawerMode] = React.useState<DrawerMode>({
    kind: "create",
    tab: "single",
  });
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  const showFacilities = Boolean(config.enableFacilityAssignment);
  const showCommitteePosition = Boolean(config.enableCommitteePosition);

  const committeeSummary = React.useMemo(() => {
    return COMMITTEE_POSITIONS.map((position) => {
      const members = accounts.filter(
        (item) => item.committeePosition === position,
      );
      const activeMembers = members.filter((item) => item.status === "active");
      return {
        position,
        total: members.length,
        activeCount: activeMembers.length,
        holderPreview:
          activeMembers.length > 0
            ? activeMembers
                .map((m) => m.fullName)
                .slice(0, 2)
                .join(", ")
            : "ว่าง",
      };
    });
  }, [accounts]);

  const activeCount = React.useMemo(
    () => accounts.filter((item) => item.status === "active").length,
    [accounts],
  );
  const suspendedCount = accounts.length - activeCount;

  const assignedFacilitiesCount = React.useMemo(
    () => facilities.filter((item) => item.assignedStaffId !== null).length,
    [facilities],
  );

  const facilityByStaffId = React.useMemo(() => {
    const map = new Map<string, FacilityOptionDTO>();
    for (const facility of facilities) {
      if (!facility.assignedStaffId) continue;
      if (!map.has(facility.assignedStaffId)) {
        map.set(facility.assignedStaffId, facility);
      }
    }
    return map;
  }, [facilities]);

  const editingAccount = React.useMemo(() => {
    if (drawerMode.kind !== "edit") return null;
    return accounts.find((item) => item.id === drawerMode.accountId) ?? null;
  }, [accounts, drawerMode]);

  const assigningStaff = React.useMemo(() => {
    if (drawerMode.kind !== "facilities") return null;
    return accounts.find((item) => item.id === drawerMode.staffId) ?? null;
  }, [accounts, drawerMode]);

  const filteredAccounts = React.useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const keywordDigits = keyword.replace(/\D/g, "");

    const matched = accounts.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }
      if (
        showCommitteePosition &&
        positionFilter !== "all" &&
        item.committeePosition !== positionFilter
      ) {
        return false;
      }
      if (!keyword) return true;

      const phoneDigits = item.phoneNumber.replace(/\D/g, "");
      const staffFacility = facilityByStaffId.get(item.id) ?? null;
      const matchesFacility = staffFacility
        ? staffFacility.name.toLowerCase().includes(keyword)
        : false;
      const matchesPosition = item.committeePosition
        ? item.committeePosition.toLowerCase().includes(keyword)
        : false;

      return (
        item.fullName.toLowerCase().includes(keyword) ||
        item.username.toLowerCase().includes(keyword) ||
        item.phoneNumber.toLowerCase().includes(keyword) ||
        (keywordDigits.length > 0 && phoneDigits.includes(keywordDigits)) ||
        matchesFacility ||
        matchesPosition
      );
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      let comparison = 0;
      if (sortField === "createdAt") {
        comparison =
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      } else if (sortField === "fullName") {
        comparison = a.fullName.localeCompare(b.fullName, "th");
      } else {
        comparison = a.status.localeCompare(b.status);
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });

    return sorted;
  }, [
    accounts,
    searchQuery,
    statusFilter,
    positionFilter,
    showCommitteePosition,
    sortField,
    sortDirection,
    facilityByStaffId,
  ]);

  const searchSuggestions = React.useMemo<readonly GuidedSearchSuggestion[]>(
    () =>
      filteredAccounts.map((account) => ({
        id: account.id,
        title: account.fullName,
        subtitle: `@${account.username}`,
        meta: account.phoneNumber,
        badge: (
          <StatusBadge
            variant={account.status === "active" ? "active" : "suspended"}
            label={account.status === "active" ? "ใช้งาน" : "ถูกระงับ"}
          />
        ),
      })),
    [filteredAccounts],
  );

  const searchHints = React.useMemo<readonly string[]>(() => {
    const hints: string[] = [];
    const first = accounts[0];
    const second = accounts[1];
    if (first) hints.push(first.fullName.split(" ")[0] ?? first.fullName);
    if (second) hints.push(second.phoneNumber.slice(0, 3));
    if (first) hints.push(first.username);
    return hints;
  }, [accounts]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedAccounts = React.useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, safeCurrentPage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== "all";

  // Selection helpers (scoped to visible/existing accounts)
  const validSelectedIds = React.useMemo(() => {
    const existingSet = new Set(accounts.map((a) => a.id));
    const next = new Set<string>();
    selectedIds.forEach((id) => {
      if (existingSet.has(id)) next.add(id);
    });
    return next;
  }, [accounts, selectedIds]);

  const allPageSelected =
    paginatedAccounts.length > 0 &&
    paginatedAccounts.every((item) => validSelectedIds.has(item.id));
  const somePageSelected =
    paginatedAccounts.some((item) => validSelectedIds.has(item.id)) &&
    !allPageSelected;

  const handleToggleSelectAllPage = () => {
    // เลือกหรือยกเลิกการเลือกบัญชีทั้งหมดในหน้าปัจจุบัน
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedAccounts.forEach((item) => next.delete(item.id));
      } else {
        paginatedAccounts.forEach((item) => next.add(item.id));
      }
      return next;
    });
  };

  const handleToggleSelectRow = (accountId: string) => {
    // สลับการเลือกบัญชีรายแถวสำหรับจัดการแบบกลุ่ม
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(accountId)) {
        next.delete(accountId);
      } else {
        next.add(accountId);
      }
      return next;
    });
  };

  const handleColumnSort = (field: TableSortField) => {
    // สลับทิศทางหรือเปลี่ยนคอลัมน์ที่ใช้เรียงลำดับตาราง
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "createdAt" ? "desc" : "asc");
    }
  };

  const toggleColumnVisibility = (key: ToggleableColumnKey) => {
    // สลับการแสดงหรือซ่อนคอลัมน์ในตาราง
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSearchChange = (value: string) => {
    // อัปเดตคำค้นหาและรีเซ็ตกลับไปหน้าแรก
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (filter: AccountFilterStatus) => {
    // เปลี่ยนตัวกรองสถานะบัญชีและรีเซ็ตกลับไปหน้าแรก
    setStatusFilter(filter);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    // ล้างคำค้นหาและตัวกรองทั้งหมดกลับเป็นค่าเริ่มต้น
    setSearchQuery("");
    setStatusFilter("all");
    setPositionFilter("all");
    setCurrentPage(1);
  };

  const handleCloseSheet = () => {
    // ปิดลิ้นชักด้านข้าง
    setSheetOpen(false);
  };

  const handleSheetCloseComplete = () => {
    // รีเซ็ตโหมดลิ้นชักหลังปิดสนิทแล้ว
    setDrawerMode({ kind: "create", tab: "single" });
  };

  const handleOpenCreate = (tab: "single" | "csv" = "single") => {
    // เปิดลิ้นชักเพิ่มบัญชีใหม่หรือนำเข้า CSV
    setDrawerMode({ kind: "create", tab });
    setSheetOpen(true);
  };

  const handleOpenEdit = (account: AccountItemDTO) => {
    // เปิดลิ้นชักแก้ไขข้อมูลบัญชีที่เลือก
    setDrawerMode({ kind: "edit", accountId: account.id });
    setSheetOpen(true);
  };

  const handleOpenFacilities = (staff: AccountItemDTO) => {
    // เปิดลิ้นชักมอบหมายสนามให้เจ้าหน้าที่ที่เลือก
    setDrawerMode({ kind: "facilities", staffId: staff.id });
    setSheetOpen(true);
  };

  const handleCreate = async (input: CreateAccountInput): Promise<boolean> => {
    // บันทึกบัญชีใหม่เข้าระบบและอัปเดตรายการในตาราง
    setIsSubmitting(true);
    try {
      let createdUsername = input.username;
      if (onCreateAccount) {
        const created = await onCreateAccount(input);
        if (!created) return false;
        createdUsername = created.username;
        setAccounts((prev) => [created, ...prev]);
      } else {
        const created: AccountItemDTO = {
          id: `${config.role}-${crypto.randomUUID()}`,
          username: input.username,
          fullName: input.fullName,
          phoneNumber: input.phoneNumber,
          status: "active",
          role: config.role,
          createdAt: new Date().toISOString(),
        };
        setAccounts((prev) => [created, ...prev]);
      }

      setCurrentPage(1);
      handleCloseSheet();
      notify.success(`เพิ่ม ${input.fullName} เรียบร้อยแล้ว`, {
        description: `ชื่อผู้ใช้ที่สร้างอัตโนมัติ: @${createdUsername}`,
      });
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdate = async (input: UpdateAccountInput): Promise<boolean> => {
    // บันทึกการแก้ไขข้อมูลบัญชีและอัปเดตรายการในตาราง
    setIsSubmitting(true);
    try {
      if (onUpdateAccount) {
        const updated = await onUpdateAccount(input);
        if (!updated) return false;
        setAccounts((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
      } else {
        setAccounts((prev) =>
          prev.map((item) =>
            item.id === input.id
              ? {
                  ...item,
                  fullName: input.fullName,
                  phoneNumber: input.phoneNumber,
                  username: input.username,
                }
              : item,
          ),
        );
      }

      handleCloseSheet();
      notify.success(
        input.newPassword
          ? "บันทึกการแก้ไขและอัปเดตรหัสผ่านใหม่แล้ว"
          : "บันทึกการแก้ไขแล้ว",
      );
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImportCsv = async (
    rows: readonly CreateAccountInput[],
  ): Promise<boolean> => {
    // นำเข้าบัญชีหลายรายการจากไฟล์ CSV และอัปเดตตาราง
    setIsSubmitting(true);
    try {
      let importedCount = rows.length;
      if (onImportAccounts) {
        const imported = await onImportAccounts(rows);
        if (!imported) return false;
        importedCount = imported.length;
        setAccounts((prev) => [...imported, ...prev]);
      } else {
        const now = Date.now();
        const imported: AccountItemDTO[] = rows.map((row, idx) => ({
          id: `${config.role}-${crypto.randomUUID()}`,
          username: row.username,
          fullName: row.fullName,
          phoneNumber: row.phoneNumber,
          status: "active",
          role: config.role,
          createdAt: new Date(now - idx * 1000).toISOString(),
        }));
        setAccounts((prev) => [...imported, ...prev]);
      }

      setCurrentPage(1);
      handleCloseSheet();
      notify.success(
        `นำเข้า${config.entitySingular}สำเร็จ ${importedCount} คน`,
        {
          description:
            "ระบบสร้างชื่อผู้ใช้ (Username) ให้อัตโนมัติครบทุกรายการ",
        },
      );
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveFacility = async (
    staffId: string,
    selectedFacilityId: number | null,
  ): Promise<boolean> => {
    // บันทึกการมอบหมายสนามให้เจ้าหน้าที่และอัปเดตสถานะสนามในหน้าจอ
    setIsSubmitting(true);
    try {
      if (onAssignFacility) {
        const ok = await onAssignFacility(staffId, selectedFacilityId);
        if (!ok) return false;
      }

      setFacilities((prev) =>
        prev.map((facility) => {
          if (
            selectedFacilityId !== null &&
            facility.id === selectedFacilityId
          ) {
            return { ...facility, assignedStaffId: staffId };
          }
          if (facility.assignedStaffId === staffId) {
            return { ...facility, assignedStaffId: null };
          }
          return facility;
        }),
      );

      const targetStaff = accounts.find((a) => a.id === staffId);
      const assignedFacility =
        selectedFacilityId !== null
          ? (facilities.find((f) => f.id === selectedFacilityId) ?? null)
          : null;
      handleCloseSheet();
      notify.success(
        `อัปเดตสนามที่ดูแลของ ${targetStaff?.fullName ?? "เจ้าหน้าที่"} แล้ว`,
        {
          description: assignedFacility
            ? `ดูแลสนาม: ${assignedFacility.name}`
            : "ยกเลิกการมอบหมายสนามแล้ว",
        },
      );
      return true;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (account: AccountItemDTO) => {
    // ตรวจสอบเงื่อนไขผู้ดูแลสนาม ถามยืนยัน และสลับสถานะใช้งาน/ระงับสิทธิ์
    const isSuspending = account.status === "active";
    const nextStatus = isSuspending ? "suspended" : "active";

    if (showFacilities && isSuspending) {
      const assignedFacility = facilityByStaffId.get(account.id) ?? null;
      if (assignedFacility) {
        const goToFacilities = await notify.confirm({
          title: `ต้องเปลี่ยนผู้ดูแลสนามก่อนระงับสิทธิ์`,
          description: `${account.fullName} กำลังดูแล "${assignedFacility.name}" อยู่ กรุณาเปลี่ยนผู้ดูแลสนามนี้เป็นเจ้าหน้าที่คนอื่นในหน้าจัดการสนามก่อน จึงจะระงับสิทธิ์ได้`,
          confirmText: "ไปหน้าจัดการสนาม",
          cancelText: "ปิด",
          tone: "warning",
        });
        if (goToFacilities) {
          router.push("/admin/facilities");
        }
        return;
      }
    }

    const confirmed = await notify.confirm({
      title: isSuspending
        ? `ระงับสิทธิ์ ${account.fullName}?`
        : `ปลดระงับสิทธิ์ ${account.fullName}?`,
      description: isSuspending
        ? config.suspendImpactNote
        : `${account.fullName} จะกลับมาใช้งานระบบได้ตามปกติ`,
      confirmText: isSuspending ? "ระงับสิทธิ์" : "ปลดระงับ",
      cancelText: "ยกเลิก",
      tone: isSuspending ? "destructive" : "primary",
    });

    if (!confirmed) return;

    if (onToggleAccountStatus) {
      const ok = await onToggleAccountStatus(account, nextStatus);
      if (!ok) return;
    }

    setAccounts((prev) =>
      prev.map((item) =>
        item.id === account.id ? { ...item, status: nextStatus } : item,
      ),
    );

    if (isSuspending) {
      notify.info(`ระงับสิทธิ์ ${account.fullName} แล้ว`);
    } else {
      notify.success(`ปลดระงับสิทธิ์ ${account.fullName} แล้ว`);
    }
  };

  const handleBulkStatusChange = async (nextStatus: "active" | "suspended") => {
    // เปลี่ยนสถานะใช้งาน/ระงับสิทธิ์พร้อมกันหลายบัญชีที่เลือกไว้
    const targetAccounts = accounts.filter(
      (item) => validSelectedIds.has(item.id) && item.status !== nextStatus,
    );
    if (targetAccounts.length === 0) {
      notify.info(
        nextStatus === "suspended"
          ? "รายการที่เลือกถูกระงับอยู่แล้วทั้งหมด"
          : "รายการที่เลือกใช้งานอยู่แล้วทั้งหมด",
      );
      return;
    }

    const isSuspending = nextStatus === "suspended";

    if (showFacilities && isSuspending) {
      const busyStaff = targetAccounts.filter((item) =>
        facilityByStaffId.has(item.id)
      );
      if (busyStaff.length > 0) {
        const details = busyStaff
          .map((item) => {
            const fac = facilityByStaffId.get(item.id);
            return `${item.fullName} (${fac?.name ?? "มีสนามดูแล"})`;
          })
          .join(", ");
        const goToFacilities = await notify.confirm({
          title: "ต้องเปลี่ยนผู้ดูแลสนามก่อนระงับสิทธิ์",
          description: `มีเจ้าหน้าที่ที่ยังดูแลสนามอยู่: ${details} กรุณาเปลี่ยนผู้ดูแลสนามเป็นเจ้าหน้าที่คนอื่นในหน้าจัดการสนามก่อน`,
          confirmText: "ไปหน้าจัดการสนาม",
          cancelText: "ปิด",
          tone: "warning",
        });
        if (goToFacilities) {
          router.push("/admin/facilities");
        }
        return;
      }
    }

    const confirmed = await notify.confirm({
      title: isSuspending
        ? `ระงับสิทธิ์ ${targetAccounts.length} บัญชีที่เลือก?`
        : `ปลดระงับสิทธิ์ ${targetAccounts.length} บัญชีที่เลือก?`,
      description: isSuspending
        ? config.suspendImpactNote
        : "บัญชีที่เลือกทั้งหมดจะกลับมาใช้งานระบบได้ตามปกติ",
      confirmText: isSuspending
        ? `ระงับ ${targetAccounts.length} บัญชี`
        : `ปลดระงับ ${targetAccounts.length} บัญชี`,
      cancelText: "ยกเลิก",
      tone: isSuspending ? "destructive" : "primary",
    });

    if (!confirmed) return;

    if (onToggleAccountStatus) {
      for (const account of targetAccounts) {
        const ok = await onToggleAccountStatus(account, nextStatus);
        if (!ok) return;
      }
    }

    const updatedSet = new Set(targetAccounts.map((a) => a.id));
    setAccounts((prev) =>
      prev.map((item) =>
        updatedSet.has(item.id) ? { ...item, status: nextStatus } : item,
      ),
    );
    setSelectedIds(new Set());

    if (isSuspending) {
      notify.info(`ระงับสิทธิ์ ${targetAccounts.length} บัญชีเรียบร้อยแล้ว`);
    } else {
      notify.success(
        `ปลดระงับสิทธิ์ ${targetAccounts.length} บัญชีเรียบร้อยแล้ว`,
      );
    }
  };

  const renderSortIcon = (field: TableSortField) => {
    // แสดงไอคอนลูกศรเรียงลำดับตามคอลัมน์และทิศทางปัจจุบัน
    if (sortField !== field) {
      return (
        <ArrowUpDown className="size-3.5 text-slate-400" aria-hidden="true" />
      );
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="size-3.5 text-brand-blue" aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3.5 text-brand-blue" aria-hidden="true" />
    );
  };

  const drawerTitle =
    drawerMode.kind === "facilities"
      ? "มอบหมายสนามที่ดูแล"
      : drawerMode.kind === "edit"
        ? config.editPanelTitle
        : config.addPanelTitle;

  const drawerDescription =
    drawerMode.kind === "facilities"
      ? assigningStaff
        ? `เลือกสนามกีฬาที่อยู่ในความรับผิดชอบของ ${assigningStaff.fullName}`
        : undefined
      : drawerMode.kind === "edit"
        ? editingAccount?.fullName
        : undefined;

  return (
    <div className="flex min-h-full flex-col bg-white">
      {/* Grounded Header & Summary Band */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="w-full px-5 pt-6 pb-5 sm:px-6 sm:pt-7 lg:px-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-primary text-2xl font-bold tracking-[-0.02em] text-slate-950 sm:text-3xl">
                {config.pageTitle}
              </h1>
              <p className="mt-1 font-secondary text-sm text-slate-500">
                {config.pageSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => handleOpenCreate("csv")}
                className="h-9 rounded-lg border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              >
                <FileSpreadsheet className="size-3.5" aria-hidden="true" />
                <span>นำเข้า CSV</span>
              </Button>

              <Button
                type="button"
                variant="primary"
                size="default"
                onClick={() => handleOpenCreate("single")}
                className="h-9 rounded-lg px-3.5 text-xs font-semibold"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>{config.submitCreateLabel}</span>
              </Button>
            </div>
          </header>

          {/* Interactive Summary Strip */}
          <section
            aria-label={`สรุปจำนวน${config.entitySingular}`}
            className={cn(
              "mt-5 grid grid-cols-1 divide-y divide-slate-200/80 overflow-hidden rounded-lg border border-slate-200/80 bg-white sm:divide-x sm:divide-y-0",
              showFacilities ? "sm:grid-cols-4" : "sm:grid-cols-3",
            )}
          >
            <button
              type="button"
              aria-pressed={statusFilter === "all"}
              onClick={() => handleStatusFilterChange("all")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/35",
                statusFilter === "all" && "bg-blue-50/30",
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  {config.entitySingular}ทั้งหมด
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {accounts.length}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    คน
                  </span>
                </p>
              </div>
              <Users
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
              aria-pressed={statusFilter === "active"}
              onClick={() => handleStatusFilterChange("active")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600/35",
                statusFilter === "active" && "bg-emerald-50/30",
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  ใช้งานอยู่
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {activeCount}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    คน
                  </span>
                </p>
              </div>
              <UserCheck
                className="size-5 text-emerald-600/80"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {statusFilter === "active" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-600"
                />
              ) : null}
            </button>

            <button
              type="button"
              aria-pressed={statusFilter === "suspended"}
              onClick={() => handleStatusFilterChange("suspended")}
              className={cn(
                "relative flex cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-destructive/35",
                statusFilter === "suspended" && "bg-red-50/30",
              )}
            >
              <div>
                <p className="font-secondary text-xs font-medium text-slate-500">
                  ถูกระงับสิทธิ์
                </p>
                <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                  {suspendedCount}{" "}
                  <span className="font-secondary text-xs font-normal text-slate-400">
                    คน
                  </span>
                </p>
              </div>
              <UserX
                className="size-5 text-destructive/80"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {statusFilter === "suspended" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-destructive"
                />
              ) : null}
            </button>

            {showFacilities ? (
              <div className="flex items-center justify-between px-4 py-3.5">
                <div>
                  <p className="font-secondary text-xs font-medium text-slate-500">
                    สนามที่มอบหมายแล้ว
                  </p>
                  <p className="mt-1 font-primary text-2xl font-bold tracking-tight text-slate-950 tabular-nums">
                    {assignedFacilitiesCount}
                    <span className="font-secondary text-xs font-normal text-slate-400">
                      /{facilities.length} สนาม
                    </span>
                  </p>
                </div>
                <Building2
                  className="size-5 text-slate-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
            ) : null}
          </section>

          {/* Distilled Committee Position Filter Strip */}
          {showCommitteePosition ? (
            <section
              aria-label="กรองตามตำแหน่งคณะกรรมการ"
              className="mt-3 grid grid-cols-1 divide-y divide-slate-200/80 overflow-hidden rounded-lg border border-slate-200/80 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
            >
              {committeeSummary.map((item) => {
                const isActivePos = positionFilter === item.position;
                const hasHolder = item.activeCount > 0;

                return (
                  <button
                    key={item.position}
                    type="button"
                    aria-pressed={isActivePos}
                    onClick={() => {
                      setPositionFilter((prev) =>
                        prev === item.position ? "all" : item.position,
                      );
                      setCurrentPage(1);
                    }}
                    className={cn(
                      "relative flex cursor-pointer flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/35",
                      isActivePos && "bg-blue-50/35",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-primary text-xs font-semibold text-slate-900">
                        {item.position}
                      </span>
                      <span className="font-primary text-base font-bold text-slate-950 tabular-nums">
                        {item.total}{" "}
                        <span className="font-secondary text-xs font-normal text-slate-400">
                          คน
                        </span>
                      </span>
                    </div>
                    <p
                      className={cn(
                        "truncate font-secondary text-xs",
                        hasHolder ? "text-slate-600" : "text-slate-400",
                      )}
                    >
                      {item.holderPreview}
                    </p>
                    {isActivePos ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-brand-blue"
                      />
                    ) : null}
                  </button>
                );
              })}
            </section>
          ) : null}
        </div>
      </div>

      {/* Main shadcn Full Data Table Section */}
      <main className="w-full flex-1 px-5 py-6 sm:px-6 lg:px-8">
        {/* Data Table Toolbar: Guided Search + Bulk Bar + View Columns */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="w-full sm:max-w-sm">
              <GuidedSearchInput
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder={config.searchPlaceholder}
                ariaLabel={config.searchPlaceholder}
                hints={searchHints}
                quickFilters={[
                  {
                    id: "all",
                    label: `ทั้งหมด (${accounts.length})`,
                    active: statusFilter === "all",
                    onSelect: () => handleStatusFilterChange("all"),
                  },
                  {
                    id: "active",
                    label: `ใช้งานอยู่ (${activeCount})`,
                    active: statusFilter === "active",
                    onSelect: () => handleStatusFilterChange("active"),
                  },
                  {
                    id: "suspended",
                    label: `ถูกระงับ (${suspendedCount})`,
                    active: statusFilter === "suspended",
                    onSelect: () => handleStatusFilterChange("suspended"),
                  },
                ]}
                suggestions={searchSuggestions}
                onSelectSuggestion={(suggestion) => {
                  handleSearchChange(suggestion.title);
                }}
              />
            </div>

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

          {/* Right Toolbar Controls: View Columns Toggle */}
          <div className="flex items-center justify-end gap-2">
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
                  checked={visibleColumns.username}
                  onCheckedChange={() => toggleColumnVisibility("username")}
                >
                  ชื่อผู้ใช้
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.phoneNumber}
                  onCheckedChange={() => toggleColumnVisibility("phoneNumber")}
                >
                  เบอร์โทร
                </DropdownMenuCheckboxItem>
                {showCommitteePosition ? (
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.committeePosition}
                    onCheckedChange={() =>
                      toggleColumnVisibility("committeePosition")
                    }
                  >
                    ตำแหน่ง
                  </DropdownMenuCheckboxItem>
                ) : null}
                {showFacilities ? (
                  <DropdownMenuCheckboxItem
                    checked={visibleColumns.facilities}
                    onCheckedChange={() => toggleColumnVisibility("facilities")}
                  >
                    สนามที่ดูแล
                  </DropdownMenuCheckboxItem>
                ) : null}
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.status}
                  onCheckedChange={() => toggleColumnVisibility("status")}
                >
                  สถานะ
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem
                  checked={visibleColumns.createdAt}
                  onCheckedChange={() => toggleColumnVisibility("createdAt")}
                >
                  วันที่เพิ่ม
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Contextual Bulk Selection Action Bar */}
        {validSelectedIds.size > 0 ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200/80 bg-blue-50/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="border-brand-blue/30 bg-white font-primary text-xs font-semibold text-brand-blue tabular-nums"
              >
                เลือกแล้ว {validSelectedIds.size} รายการ
              </Badge>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="cursor-pointer font-secondary text-xs text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
              >
                ยกเลิกการเลือก
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBulkStatusChange("active")}
                className="h-8 rounded-md border-blue-200 bg-white px-3 text-xs font-medium text-brand-blue hover:bg-blue-50"
              >
                <UserCheck className="size-3.5" aria-hidden="true" />
                <span>ปลดระงับที่เลือก</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleBulkStatusChange("suspended")}
                className="h-8 rounded-md border-red-200 bg-white px-3 text-xs font-medium text-destructive hover:bg-red-50"
              >
                <UserX className="size-3.5" aria-hidden="true" />
                <span>ระงับที่เลือก</span>
              </Button>
            </div>
          </div>
        ) : null}

        {/* shadcn Data Table Container */}
        <section
          aria-label={config.listTitle}
          className="mt-3.5 overflow-hidden rounded-lg border border-slate-200/90 bg-white"
        >
          {paginatedAccounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex size-10 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-slate-400">
                <Users
                  className="size-5"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-3 font-primary text-sm font-semibold text-slate-900">
                {hasActiveFilters
                  ? `ไม่พบ${config.entitySingular}ที่ตรงกับเงื่อนไข`
                  : `ยังไม่มีรายชื่อ${config.entitySingular}`}
              </p>
              <p className="mt-1 font-secondary text-xs text-slate-500">
                {hasActiveFilters
                  ? "ลองเปลี่ยนคำค้นหาหรือรีเซ็ตตัวกรองเพื่อดูรายการทั้งหมด"
                  : `เพิ่ม${config.entitySingular}คนแรกหรือนำเข้าจากไฟล์ CSV ได้ทันที`}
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
                    onClick={() => handleOpenCreate("single")}
                    className="h-9 rounded-lg font-semibold"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>{config.submitCreateLabel}</span>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Desktop shadcn Full Data Table (md+) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-200/90 bg-slate-50/80 hover:bg-slate-50/80">
                      <TableHead className="w-11 pl-4">
                        <Checkbox
                          checked={allPageSelected}
                          indeterminate={somePageSelected}
                          onCheckedChange={handleToggleSelectAllPage}
                          aria-label="เลือกทั้งหมดในหน้านี้"
                        />
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          onClick={() => handleColumnSort("fullName")}
                          className="-ml-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                        >
                          <span>ชื่อ{config.entitySingular}</span>
                          {renderSortIcon("fullName")}
                        </button>
                      </TableHead>
                      {visibleColumns.username ? (
                        <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                          ชื่อผู้ใช้
                        </TableHead>
                      ) : null}
                      {visibleColumns.phoneNumber ? (
                        <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                          เบอร์โทร
                        </TableHead>
                      ) : null}
                      {showCommitteePosition &&
                      visibleColumns.committeePosition ? (
                        <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                          ตำแหน่ง
                        </TableHead>
                      ) : null}
                      {showFacilities && visibleColumns.facilities ? (
                        <TableHead className="font-secondary text-xs font-semibold text-slate-600">
                          สนามที่ดูแล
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
                      {visibleColumns.createdAt ? (
                        <TableHead className="hidden lg:table-cell">
                          <button
                            type="button"
                            onClick={() => handleColumnSort("createdAt")}
                            className="-ml-2 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-950"
                          >
                            <span>วันที่เพิ่ม</span>
                            {renderSortIcon("createdAt")}
                          </button>
                        </TableHead>
                      ) : null}
                      <TableHead className="w-[140px] pr-4 text-right font-secondary text-xs font-semibold text-slate-600">
                        จัดการ
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedAccounts.map((account) => {
                      const isActive = account.status === "active";
                      const isSelected = validSelectedIds.has(account.id);
                      const staffFacility =
                        facilityByStaffId.get(account.id) ?? null;

                      return (
                        <TableRow
                          key={account.id}
                          data-state={isSelected ? "selected" : undefined}
                          className={cn(
                            "border-b border-slate-100 last:border-b-0 transition-colors",
                            isSelected
                              ? "bg-blue-50/45 hover:bg-blue-50/60"
                              : "hover:bg-slate-50/80",
                          )}
                        >
                          <TableCell className="w-11 py-3 pl-4">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() =>
                                handleToggleSelectRow(account.id)
                              }
                              aria-label={`เลือก ${account.fullName}`}
                            />
                          </TableCell>

                          <TableCell className="py-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "inline-flex size-8 shrink-0 items-center justify-center rounded-md border font-primary text-xs font-bold",
                                  isActive
                                    ? "border-blue-200/80 bg-blue-50/70 text-brand-blue"
                                    : "border-slate-200 bg-slate-100 text-slate-400",
                                )}
                              >
                                {getThaiInitial(account.fullName)}
                              </span>
                              <span
                                className={cn(
                                  "font-secondary text-sm font-medium",
                                  isActive
                                    ? "text-slate-900"
                                    : "text-slate-500",
                                )}
                              >
                                {account.fullName}
                              </span>
                              {currentUserId && account.id === currentUserId ? (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-secondary text-xs font-medium text-slate-600">
                                  คุณ
                                </span>
                              ) : null}
                            </div>
                          </TableCell>

                          {visibleColumns.username ? (
                            <TableCell className="py-3">
                              <Badge
                                variant="default"
                                className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-mono text-xs font-normal text-slate-700"
                              >
                                @{account.username}
                              </Badge>
                            </TableCell>
                          ) : null}

                          {visibleColumns.phoneNumber ? (
                            <TableCell className="py-3 font-secondary text-sm text-slate-700 tabular-nums whitespace-nowrap">
                              {account.phoneNumber}
                            </TableCell>
                          ) : null}

                          {showCommitteePosition &&
                          visibleColumns.committeePosition ? (
                            <TableCell className="py-3 whitespace-nowrap">
                              {account.committeePosition ? (
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "rounded-md px-2 py-0.5 font-primary text-xs font-semibold",
                                    COMMITTEE_POSITION_BADGE_CLASS[
                                      account.committeePosition
                                    ],
                                  )}
                                >
                                  {account.committeePosition}
                                </Badge>
                              ) : (
                                <span className="font-secondary text-xs text-slate-400">
                                  ไม่ระบุ
                                </span>
                              )}
                            </TableCell>
                          ) : null}

                          {showFacilities && visibleColumns.facilities ? (
                            <TableCell className="py-3">
                              {staffFacility ? (
                                <Badge
                                  variant="outline"
                                  className="gap-1 rounded-md border-slate-200 bg-white px-2 py-0.5 font-secondary text-xs font-normal text-slate-700"
                                >
                                  <MapPin
                                    className="size-3 shrink-0 text-brand-blue"
                                    aria-hidden="true"
                                  />
                                  <span className="max-w-[160px] truncate">
                                    {staffFacility.name}
                                  </span>
                                </Badge>
                              ) : (
                                <span className="font-secondary text-xs text-slate-400">
                                  ยังไม่กำหนด
                                </span>
                              )}
                            </TableCell>
                          ) : null}

                          {visibleColumns.status ? (
                            <TableCell className="py-3 whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={cn(
                                  "gap-1.5 rounded-md px-2 py-0.5 font-secondary text-xs font-medium",
                                  isActive
                                    ? "border-emerald-200/90 bg-emerald-50/75 text-emerald-800"
                                    : "border-red-200/90 bg-red-50/75 text-destructive",
                                )}
                              >
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-1.5 rounded-full",
                                    isActive
                                      ? "bg-emerald-500"
                                      : "bg-destructive",
                                  )}
                                />
                                {isActive ? "ใช้งานอยู่" : "ถูกระงับ"}
                              </Badge>
                            </TableCell>
                          ) : null}

                          {visibleColumns.createdAt ? (
                            <TableCell className="hidden py-3 font-secondary text-xs text-slate-500 tabular-nums whitespace-nowrap lg:table-cell">
                              {formatThaiDateShort(account.createdAt)}
                            </TableCell>
                          ) : null}

                          <TableCell className="py-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {showFacilities ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenFacilities(account)}
                                  aria-label={`จัดการสนามที่ดูแลของ ${account.fullName}`}
                                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 font-primary text-xs font-medium text-slate-700 transition-colors hover:border-brand-blue/40 hover:bg-blue-50/50 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/35"
                                >
                                  <Building2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>สนามที่ดูแล</span>
                                </button>
                              ) : null}

                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <button
                                      type="button"
                                      aria-label={`เมนูจัดการ ${account.fullName}`}
                                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-transparent text-slate-500 transition-colors hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/35"
                                    >
                                      <MoreHorizontal
                                        className="size-4"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  }
                                />
                                <DropdownMenuContent align="end">
                                  <DropdownMenuLabel>
                                    จัดการบัญชี
                                  </DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleOpenEdit(account)}
                                  >
                                    <Pencil
                                      className="size-3.5 text-slate-500"
                                      aria-hidden="true"
                                    />
                                    <span>แก้ไขข้อมูล</span>
                                  </DropdownMenuItem>
                                  {showFacilities ? (
                                    <DropdownMenuItem
                                      onClick={() =>
                                        handleOpenFacilities(account)
                                      }
                                    >
                                      <Building2
                                        className="size-3.5 text-slate-500"
                                        aria-hidden="true"
                                      />
                                      <span>มอบหมายสนามที่ดูแล</span>
                                    </DropdownMenuItem>
                                  ) : null}
                                  {!(
                                    currentUserId &&
                                    account.id === currentUserId &&
                                    isActive
                                  ) ? (
                                    <>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        variant={
                                          isActive ? "destructive" : "default"
                                        }
                                        onClick={() =>
                                          handleToggleStatus(account)
                                        }
                                      >
                                        {isActive ? (
                                          <>
                                            <UserX
                                              className="size-3.5"
                                              aria-hidden="true"
                                            />
                                            <span>ระงับสิทธิ์</span>
                                          </>
                                        ) : (
                                          <>
                                            <RotateCcw
                                              className="size-3.5 text-brand-blue"
                                              aria-hidden="true"
                                            />
                                            <span className="text-brand-blue">
                                              ปลดระงับสิทธิ์
                                            </span>
                                          </>
                                        )}
                                      </DropdownMenuItem>
                                    </>
                                  ) : null}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Touch-Friendly List (< md) */}
              <div className="divide-y divide-slate-100 md:hidden">
                {paginatedAccounts.map((account) => {
                  const isActive = account.status === "active";
                  const isSelected = validSelectedIds.has(account.id);
                  const staffFacility =
                    facilityByStaffId.get(account.id) ?? null;

                  return (
                    <article
                      key={account.id}
                      className={cn(
                        "p-4 transition-colors",
                        isSelected ? "bg-blue-50/40" : "bg-white",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() =>
                              handleToggleSelectRow(account.id)
                            }
                            aria-label={`เลือก ${account.fullName}`}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-secondary text-sm font-medium text-slate-900">
                              {account.fullName}
                            </p>
                            {showCommitteePosition &&
                            account.committeePosition ? (
                              <Badge
                                variant="outline"
                                className={cn(
                                  "mt-1 rounded-md px-2 py-0.5 font-primary text-xs font-semibold",
                                  COMMITTEE_POSITION_BADGE_CLASS[
                                    account.committeePosition
                                  ],
                                )}
                              >
                                {account.committeePosition}
                              </Badge>
                            ) : null}
                            <p className="truncate font-secondary text-xs text-slate-500">
                              <span className="font-mono">
                                @{account.username}
                              </span>{" "}
                              ·{" "}
                              <span className="tabular-nums">
                                {account.phoneNumber}
                              </span>
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant="outline"
                          className={cn(
                            "shrink-0 gap-1.5 rounded-md px-2 py-0.5 font-secondary text-xs font-medium",
                            isActive
                              ? "border-emerald-200/90 bg-emerald-50/75 text-emerald-800"
                              : "border-red-200/90 bg-red-50/75 text-destructive",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 rounded-full",
                              isActive ? "bg-emerald-500" : "bg-destructive",
                            )}
                          />
                          {isActive ? "ใช้งานอยู่" : "ถูกระงับ"}
                        </Badge>
                      </div>

                      {showFacilities ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 pl-7">
                          {staffFacility ? (
                            <Badge
                              variant="outline"
                              className="gap-1 rounded-md border-slate-200 bg-slate-50 px-2 py-0.5 font-secondary text-xs font-normal text-slate-700"
                            >
                              <MapPin
                                className="size-3 text-brand-blue"
                                aria-hidden="true"
                              />
                              {staffFacility.name}
                            </Badge>
                          ) : (
                            <span className="font-secondary text-xs text-slate-400">
                              สนามที่ดูแล: ยังไม่กำหนด
                            </span>
                          )}
                        </div>
                      ) : null}

                      <div
                        className={cn(
                          "mt-3 grid gap-2",
                          showFacilities ? "grid-cols-3" : "grid-cols-2",
                        )}
                      >
                        {showFacilities ? (
                          <button
                            type="button"
                            onClick={() => handleOpenFacilities(account)}
                            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50/50 px-2 font-primary text-xs font-semibold text-brand-blue active:bg-blue-100"
                          >
                            <Building2
                              className="size-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>สนาม</span>
                          </button>
                        ) : null}

                        <Button
                          type="button"
                          variant="outline"
                          size="default"
                          onClick={() => handleOpenEdit(account)}
                          className="min-h-[44px] w-full rounded-lg border-slate-200 text-xs"
                        >
                          แก้ไข
                        </Button>

                        <button
                          type="button"
                          disabled={Boolean(
                            currentUserId &&
                            account.id === currentUserId &&
                            isActive,
                          )}
                          onClick={() => handleToggleStatus(account)}
                          className={cn(
                            "inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-lg border px-2 font-primary text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40",
                            isActive
                              ? "border-red-200/90 bg-red-50/70 text-destructive active:bg-red-100"
                              : "border-blue-200/90 bg-blue-50/70 text-brand-blue active:bg-blue-100",
                          )}
                        >
                          {isActive ? "ระงับ" : "ปลดระงับ"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Full shadcn Data Table Pagination Footer */}
              <div className="flex flex-col gap-3 border-t border-slate-200/90 bg-slate-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-secondary text-xs text-slate-500 tabular-nums">
                  เลือกแล้ว{" "}
                  <span className="font-semibold text-slate-800">
                    {validSelectedIds.size}
                  </span>{" "}
                  จาก{" "}
                  <span className="font-semibold text-slate-800">
                    {filteredAccounts.length}
                  </span>{" "}
                  แถว
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                  {/* Rows per page */}
                  <div className="flex items-center gap-2">
                    <span className="font-secondary text-xs text-slate-500">
                      แถวต่อหน้า
                    </span>
                    <Select
                      value={String(pageSize)}
                      onValueChange={(value) => {
                        const parsed = Number(value);
                        if (!Number.isNaN(parsed) && parsed > 0) {
                          setPageSize(parsed);
                          setCurrentPage(1);
                        }
                      }}
                    >
                      <SelectTrigger
                        aria-label="จำนวนแถวต่อหน้า"
                        className="h-8 w-[68px] rounded-md border-slate-200 bg-white px-2.5 text-xs tabular-nums"
                      >
                        <SelectValue>{pageSize}</SelectValue>
                      </SelectTrigger>
                      <SelectContent align="end">
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Page indicator + First / Prev / Next / Last */}
                  <div className="flex items-center gap-3">
                    <span className="font-secondary text-xs font-medium text-slate-700 tabular-nums">
                      หน้า {safeCurrentPage} จาก {totalPages}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={safeCurrentPage <= 1}
                        onClick={() => setCurrentPage(1)}
                        aria-label="ไปหน้าแรก"
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-45"
                      >
                        <ChevronsLeft className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={safeCurrentPage <= 1}
                        onClick={() => setCurrentPage(safeCurrentPage - 1)}
                        aria-label="หน้าก่อนหน้า"
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-45"
                      >
                        <ChevronLeft className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={safeCurrentPage >= totalPages}
                        onClick={() => setCurrentPage(safeCurrentPage + 1)}
                        aria-label="หน้าถัดไป"
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-45"
                      >
                        <ChevronRight className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={safeCurrentPage >= totalPages}
                        onClick={() => setCurrentPage(totalPages)}
                        aria-label="ไปหน้าสุดท้าย"
                        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-45"
                      >
                        <ChevronsRight
                          className="size-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      {/* Edge-Docked Right Slide-Over Drawer (Add / CSV / Edit / Staff Facilities) */}
      <SlideOverSheet
        open={sheetOpen}
        onClose={handleCloseSheet}
        onCloseComplete={handleSheetCloseComplete}
        title={drawerTitle}
        description={drawerDescription}
      >
        {drawerMode.kind === "facilities" && assigningStaff ? (
          <StaffFacilityAssignmentPanel
            key={`facilities-${assigningStaff.id}`}
            staff={assigningStaff}
            allAccounts={accounts}
            facilities={facilities}
            isSubmitting={isSubmitting}
            onSave={handleSaveFacility}
            onCancel={handleCloseSheet}
          />
        ) : (
          <AccountFormPanel
            key={
              drawerMode.kind === "edit"
                ? `edit-${drawerMode.accountId}`
                : `create-${drawerMode.kind === "create" ? drawerMode.tab : "single"}`
            }
            config={config}
            existingAccounts={accounts}
            editingAccount={editingAccount}
            initialMode={
              drawerMode.kind === "create" ? drawerMode.tab : "single"
            }
            isSubmitting={isSubmitting}
            onCreateAccount={handleCreate}
            onUpdateAccount={handleUpdate}
            onImportCsv={handleImportCsv}
            onCancelEdit={handleCloseSheet}
            embedded
          />
        )}
      </SlideOverSheet>
    </div>
  );
}

export function AccountManagementWorkspaceSkeleton() {
  // แสดงโครงร่างระหว่างรอโหลดหน้าจัดการบัญชีผู้ใช้
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าจัดการบัญชี"
      className="flex min-h-full flex-col bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="w-full px-5 pt-6 pb-5 sm:px-6 sm:pt-7 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5">
              <Skeleton className="h-8 w-44 rounded-md" />
              <Skeleton className="h-4 w-72 rounded-md" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
            <Skeleton className="h-16 w-full rounded-lg" />
          </div>
        </div>
      </div>

      <div className="w-full flex-1 px-5 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-10 w-full rounded-lg sm:max-w-sm" />
          <Skeleton className="h-9 w-32 rounded-lg" />
        </div>
        <div className="mt-3.5 overflow-hidden rounded-lg border border-slate-200/90">
          <div className="divide-y divide-slate-100 px-4 py-2">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between py-3.5"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="size-4 rounded" />
                  <Skeleton className="size-8 rounded-md" />
                  <Skeleton className="h-4 w-36 rounded" />
                </div>
                <Skeleton className="hidden h-5 w-24 rounded-md md:block" />
                <Skeleton className="hidden h-4 w-28 rounded md:block" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
