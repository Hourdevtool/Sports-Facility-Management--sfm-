import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountManagementClient } from "@/app/components/admin/accounts/AccountManagementClient";
import { AccountManagementWorkspaceSkeleton } from "@/app/components/admin/accounts/AccountManagementWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listAccountByRole } from "@/services/account";
import { listFacilityOptions } from "@/services/facilties";
import type { AccountWorkspaceConfig } from "@/types/account";

export const metadata: Metadata = {
  title: "จัดการเจ้าหน้าที่ | SFM",
  description:
    "จัดการรายชื่อเจ้าหน้าที่ดูแลสนาม มอบหมายสนามที่รับผิดชอบ และควบคุมสิทธิ์การใช้งานในระบบ SFM",
};

const STAFF_WORKSPACE_CONFIG: AccountWorkspaceConfig = {
  role: "staff",
  pageTitle: "จัดการเจ้าหน้าที่",
  pageSubtitle:
    "ดูแลบัญชีเจ้าหน้าที่ประจำสนาม มอบหมายสนามกีฬาที่รับผิดชอบ และควบคุมสิทธิ์การเช็กอินหน้าสนาม",
  entitySingular: "เจ้าหน้าที่",
  listTitle: "รายชื่อเจ้าหน้าที่",
  searchPlaceholder: "ค้นหาชื่อ, ชื่อผู้ใช้, เบอร์โทร หรือชื่อสนาม...",
  addPanelTitle: "เพิ่มเจ้าหน้าที่",
  editPanelTitle: "แก้ไขข้อมูลเจ้าหน้าที่",
  submitCreateLabel: "เพิ่มเจ้าหน้าที่",
  suspendImpactNote:
    "เจ้าหน้าที่จะเข้าสู่ระบบไม่ได้ชั่วคราว โดยประวัติเช็กอินและงานแจ้งซ่อมทั้งหมดยังคงอยู่",
  csvTemplateFileName: "sfm-staff-template.csv",
  csvSampleRows: [
    ["ธนพล ศรีสุข", "081-555-6677"],
    ["สุดารัตน์ บุญมี", "082-777-8899"],
  ],
  enableFacilityAssignment: true,
};

async function StaffWorkspaceLoader() {
  // ตรวจสอบสิทธิ์แอดมิน แล้วโหลดรายชื่อเจ้าหน้าที่และตัวเลือกสนามกีฬาพร้อมกัน
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const [accountsRes, facilitiesRes] = await Promise.all([
    listAccountByRole("staff"),
    listFacilityOptions(),
  ]);

  return (
    <AccountManagementClient
      config={STAFF_WORKSPACE_CONFIG}
      initialAccounts={accountsRes.ok ? accountsRes.data : []}
      initialFacilities={facilitiesRes.ok ? facilitiesRes.data : []}
      currentUserId={session.sub}
    />
  );
}

export default function AdminStaffPage() {
  // หน้าจัดการบัญชีเจ้าหน้าที่สำหรับแอดมิน พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<AccountManagementWorkspaceSkeleton />}>
      <StaffWorkspaceLoader />
    </Suspense>
  );
}
