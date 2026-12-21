import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountManagementClient } from "@/app/components/admin/accounts/AccountManagementClient";
import { AccountManagementWorkspaceSkeleton } from "@/app/components/admin/accounts/AccountManagementWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listAccountByRole } from "@/services/account";
import type { AccountWorkspaceConfig } from "@/types/account";

export const metadata: Metadata = {
  title: "จัดการคณะกรรมการ | SFM",
  description:
    "จัดการรายชื่อคณะกรรมการบริหาร กำหนดตำแหน่งประธาน รองประธาน เหรัญญิก และควบคุมสิทธิ์การใช้งานในระบบ SFM",
};

const COMMITTEE_WORKSPACE_CONFIG: AccountWorkspaceConfig = {
  role: "admin",
  pageTitle: "จัดการคณะกรรมการ",
  pageSubtitle:
    "ดูแลบัญชีคณะกรรมการบริหารศูนย์กีฬา กำหนดตำแหน่งประธาน รองประธาน และเหรัญญิก พร้อมควบคุมสิทธิ์การเข้าใช้งาน",
  entitySingular: "คณะกรรมการ",
  listTitle: "รายชื่อคณะกรรมการ",
  searchPlaceholder: "ค้นหาชื่อ, ชื่อผู้ใช้, เบอร์โทร หรือตำแหน่ง...",
  addPanelTitle: "เพิ่มคณะกรรมการ",
  editPanelTitle: "แก้ไขข้อมูลคณะกรรมการ",
  submitCreateLabel: "เพิ่มคณะกรรมการ",
  suspendImpactNote:
    "คณะกรรมการจะเข้าสู่ระบบไม่ได้ชั่วคราว โดยประวัติการอนุมัติและการบันทึกข้อมูลยังคงอยู่",
  csvTemplateFileName: "sfm-committee-template.csv",
  csvSampleRows: [
    ["สมศักดิ์ บริหารดี", "081-222-3344", "ประธาน"],
    ["อรทัย ใจซื่อ", "082-333-4455", "รองประธาน"],
    ["วิชัย การเงินดี", "083-444-5566", "เหรัญญิก"],
  ],
  enableCommitteePosition: true,
};

async function CommitteeWorkspaceLoader() {
  // ตรวจสอบสิทธิ์แอดมินและโหลดรายชื่อบัญชีคณะกรรมการทั้งหมด
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const accountsRes = await listAccountByRole("admin");

  return (
    <AccountManagementClient
      config={COMMITTEE_WORKSPACE_CONFIG}
      initialAccounts={accountsRes.ok ? accountsRes.data : []}
      currentUserId={session.sub}
    />
  );
}

export default function AdminCommitteePage() {
  // หน้าจัดการบัญชีคณะกรรมการสำหรับแอดมิน พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<AccountManagementWorkspaceSkeleton />}>
      <CommitteeWorkspaceLoader />
    </Suspense>
  );
}
