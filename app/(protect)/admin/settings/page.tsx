import { Suspense } from "react";
import type { Metadata } from "next";

import {
  AdminSettingsWorkspace,
  AdminSettingsWorkspaceSkeleton,
} from "@/app/components/admin/settings/AdminSettingsWorkspace";
import { listFiscalYears } from "@/services/budget";

export const metadata: Metadata = {
  title: "ตั้งค่าปีงบประมาณ | SFM",
  description:
    "กำหนดปีงบประมาณ บันทึกก้อนงบประมาณพร้อมแหล่งที่มา และติดตามยอดคงเหลือสำหรับระบบจัดการสนามกีฬาชุมชน SFM",
};

async function AdminSettingsContent() {
  // ดึงข้อมูลปีงบประมาณทั้งหมดมาแสดงในหน้าตั้งค่า
  const result = await listFiscalYears();
  const initialFiscalYears = result.ok ? result.data.fiscalYears : [];
  return <AdminSettingsWorkspace initialFiscalYears={initialFiscalYears} />;
}

export default function AdminSettingsPage() {
  // หน้าตั้งค่าปีงบประมาณสำหรับแอดมิน พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<AdminSettingsWorkspaceSkeleton />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
