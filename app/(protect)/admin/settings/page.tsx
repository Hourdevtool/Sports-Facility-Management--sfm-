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
  const result = await listFiscalYears();
  const initialFiscalYears = result.ok ? result.data.fiscalYears : [];
  return <AdminSettingsWorkspace initialFiscalYears={initialFiscalYears} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminSettingsWorkspaceSkeleton />}>
      <AdminSettingsContent />
    </Suspense>
  );
}
