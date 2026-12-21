"use client";

import * as React from "react";
import { AccountManagementWorkspace } from "@/app/components/admin/accounts/AccountManagementWorkspace";
import { notify } from "@/lib/notify";
import type {
  AccountItemDTO,
  AccountStatus,
  AccountWorkspaceConfig,
  CreateAccountInput,
  FacilityOptionDTO,
  UpdateAccountInput,
} from "@/types/account";

type ApiEnvelope<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly message: string };

export interface AccountManagementClientProps {
  readonly config: AccountWorkspaceConfig;
  readonly initialAccounts: readonly AccountItemDTO[];
  readonly initialFacilities?: readonly FacilityOptionDTO[];
  readonly currentUserId?: string;
}

async function requestJson<T>(
  url: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<ApiEnvelope<T>> {
  // ส่งคำขอ API แบบ JSON พร้อมจัดการข้อผิดพลาดและการเชื่อมต่อ
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        message: payload.ok
          ? "เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง"
          : payload.message,
      };
    }
    return payload;
  } catch {
    return {
      ok: false,
      message: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง",
    };
  }
}

export function AccountManagementClient({
  config,
  initialAccounts,
  initialFacilities,
  currentUserId,
}: AccountManagementClientProps) {
  // คอมโพเนนต์ฝั่ง Client สำหรับเชื่อมต่อการจัดการบัญชีและสนามกับ API
  const importLockRef = React.useRef(false);

  // เพิ่มบัญชีเดี่ยว → POST /api/admin/accounts
  const handleCreateAccount = React.useCallback(
    async (input: CreateAccountInput): Promise<AccountItemDTO | null> => {
      // เรียก API สร้างบัญชีผู้ใช้ใหม่
      const res = await requestJson<AccountItemDTO>(
        "/api/admin/accounts",
        "POST",
        { ...input, role: config.role },
      );
      if (!res.ok) {
        notify.error(res.message);
        return null;
      }
      return res.data;
    },
    [config.role],
  );

  // แก้ไขข้อมูลบัญชี / เปลี่ยนรหัสผ่าน → PATCH /api/admin/accounts/[id]
  const handleUpdateAccount = React.useCallback(
    async (input: UpdateAccountInput): Promise<AccountItemDTO | null> => {
      // เรียก API อัปเดตข้อมูลบัญชีหรือรหัสผ่านใหม่
      const res = await requestJson<AccountItemDTO>(
        `/api/admin/accounts/${encodeURIComponent(input.id)}`,
        "PATCH",
        {
          fullName: input.fullName,
          phoneNumber: input.phoneNumber,
          username: input.username,
          committeePosition: input.committeePosition,
          newPassword: input.newPassword,
        },
      );
      if (!res.ok) {
        notify.error(res.message);
        return null;
      }
      return res.data;
    },
    [],
  );

  // นำเข้า CSV ทั้งชุด (เบื้องหลังหั่นทีละ 150 ใน Transaction) + ref กันกดซ้ำ
  const handleImportAccounts = React.useCallback(
    async (
      rows: readonly CreateAccountInput[],
    ): Promise<readonly AccountItemDTO[] | null> => {
      // เรียก API นำเข้าบัญชีจาก CSV พร้อมล็อกกันการกดส่งซ้ำ
      if (importLockRef.current || rows.length === 0) return null;
      importLockRef.current = true;
      try {
        const res = await requestJson<readonly AccountItemDTO[]>(
          "/api/admin/accounts/import",
          "POST",
          { role: config.role, rows },
        );
        if (!res.ok) {
          notify.error(res.message);
          return null;
        }
        return res.data;
      } finally {
        importLockRef.current = false;
      }
    },
    [config.role],
  );

  // สลับสถานะ active / suspended → PATCH /api/admin/accounts/[id]
  const handleToggleAccountStatus = React.useCallback(
    async (
      account: AccountItemDTO,
      nextStatus: AccountStatus,
    ): Promise<boolean> => {
      // เรียก API ระงับหรือปลดระงับสิทธิ์การใช้งานของบัญชี
      const res = await requestJson<AccountItemDTO>(
        `/api/admin/accounts/${encodeURIComponent(account.id)}`,
        "PATCH",
        { status: nextStatus },
      );
      if (!res.ok) {
        notify.error(res.message);
        return false;
      }
      return true;
    },
    [],
  );

  // มอบหมายหรือปลดสนามให้เจ้าหน้าที่ → PATCH /api/admin/facilities/assign (รองรับ facilityId = null เพื่อปลดให้ว่าง)
  const handleAssignFacility = React.useCallback(
    async (staffId: string, facilityId: number | null): Promise<boolean> => {
      // เรียก API มอบหมายหรือปลดสนามที่ดูแลของเจ้าหน้าที่
      const res = await requestJson<FacilityOptionDTO | null>(
        "/api/admin/facilities/assign",
        "PATCH",
        { facilityId, staffId },
      );
      if (!res.ok) {
        notify.error(res.message);
        return false;
      }
      return true;
    },
    [],
  );

  return (
    <AccountManagementWorkspace
      config={config}
      initialAccounts={initialAccounts}
      initialFacilities={initialFacilities}
      currentUserId={currentUserId}
      onCreateAccount={handleCreateAccount}
      onUpdateAccount={handleUpdateAccount}
      onImportAccounts={handleImportAccounts}
      onToggleAccountStatus={handleToggleAccountStatus}
      onAssignFacility={
        config.enableFacilityAssignment ? handleAssignFacility : undefined
      }
    />
  );
}
