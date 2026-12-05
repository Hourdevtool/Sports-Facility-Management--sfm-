import { Suspense } from "react";
import type { Metadata } from "next";

import { AdminSettingsWorkspace } from "@/app/components/admin/settings/AdminSettingsWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ตั้งค่าปีงบประมาณ | SFM",
  description:
    "กำหนดปีงบประมาณ บันทึกก้อนงบประมาณพร้อมแหล่งที่มา และติดตามยอดคงเหลือสำหรับระบบจัดการสนามกีฬาชุมชน SFM",
};

async function AdminSettingsContainer() {
  let recordedByName = "คณะกรรมการบริหาร";

  try {
    const session = await getServerSession();
    if (session) {
      const profileResult = await getUserProfileById(session.sub);
      if (profileResult.ok) {
        recordedByName = profileResult.data.user.full_name;
      }
    }
  } catch (error: unknown) {
    console.error("[admin/settings] load_recorder_failed", error);
  }

  return <AdminSettingsWorkspace recordedByName={recordedByName} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminSettingsWorkspace />}>
      <AdminSettingsContainer />
    </Suspense>
  );
}
