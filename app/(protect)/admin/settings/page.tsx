import type { Metadata } from "next";

import { AdminSettingsWorkspace } from "@/app/components/admin/settings/AdminSettingsWorkspace";

export const metadata: Metadata = {
  title: "ตั้งค่าปีงบประมาณ | SFM",
  description:
    "กำหนดปีงบประมาณ บันทึกก้อนงบประมาณพร้อมแหล่งที่มา และติดตามยอดคงเหลือสำหรับระบบจัดการสนามกีฬาชุมชน SFM",
};

export default function AdminSettingsPage() {
  return <AdminSettingsWorkspace />;
}
