import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountManagementClient } from "@/app/components/admin/accounts/AccountManagementClient";
import { AccountManagementWorkspaceSkeleton } from "@/app/components/admin/accounts/AccountManagementWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listAccountByRole } from "@/services/account";
import type { AccountWorkspaceConfig } from "@/types/account";

export const metadata: Metadata = {
  title: "จัดการโค้ช | SFM",
  description: "จัดการรายชื่อและสิทธิ์การใช้งานบัญชีโค้ชในระบบ SFM",
};

const COACH_WORKSPACE_CONFIG: AccountWorkspaceConfig = {
  role: "coach",
  pageTitle: "จัดการโค้ช",
  pageSubtitle:
    "ดูแลบัญชีผู้ฝึกสอนประจำศูนย์กีฬา สร้างบัญชีใหม่พร้อมชื่อผู้ใช้อัตโนมัติ และควบคุมสิทธิ์การเข้าใช้งาน",
  entitySingular: "โค้ช",
  listTitle: "รายชื่อโค้ช",
  searchPlaceholder: "ค้นหาชื่อ, ชื่อผู้ใช้ หรือเบอร์โทร...",
  addPanelTitle: "เพิ่มโค้ช",
  editPanelTitle: "แก้ไขข้อมูลโค้ช",
  submitCreateLabel: "เพิ่มโค้ช",
  suspendImpactNote:
    "โค้ชจะเข้าสู่ระบบไม่ได้ชั่วคราว โดยประวัติการซ้อมและผลประเมินนักกีฬายังคงอยู่",
  csvTemplateFileName: "sfm-coaches-template.csv",
  csvSampleRows: [
    ["กิตติพงษ์ แสงดาว", "089-111-2233"],
    ["ปิยะดา วัฒนากุล", "086-444-5566"],
  ],
};

async function CoachesWorkspaceLoader() {
  // ตรวจสอบสิทธิ์แอดมินและโหลดรายชื่อบัญชีโค้ชทั้งหมด
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const accountsRes = await listAccountByRole("coach");

  return (
    <AccountManagementClient
      config={COACH_WORKSPACE_CONFIG}
      initialAccounts={accountsRes.ok ? accountsRes.data : []}
      currentUserId={session.sub}
    />
  );
}

export default function AdminCoachesPage() {
  // หน้าจัดการบัญชีโค้ชสำหรับแอดมิน พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<AccountManagementWorkspaceSkeleton />}>
      <CoachesWorkspaceLoader />
    </Suspense>
  );
}
