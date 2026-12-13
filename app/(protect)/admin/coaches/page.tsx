import { Suspense } from "react";
import type { Metadata } from "next";

import {
  AccountManagementWorkspace,
  AccountManagementWorkspaceSkeleton,
} from "@/app/components/admin/accounts/AccountManagementWorkspace";
import type { AccountItemDTO, AccountWorkspaceConfig } from "@/types/account";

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

const INITIAL_SAMPLE_COACHES: readonly AccountItemDTO[] = [
  {
    id: "coach-1",
    username: "coach_5678",
    fullName: "สมชาย ใจดี",
    phoneNumber: "081-234-5678",
    status: "active",
    role: "coach",
    createdAt: "2026-10-12T08:30:00.000Z",
  },
  {
    id: "coach-2",
    username: "coach_6789",
    fullName: "วิภา สุขใจ",
    phoneNumber: "082-345-6789",
    status: "active",
    role: "coach",
    createdAt: "2026-10-18T09:15:00.000Z",
  },
  {
    id: "coach-3",
    username: "coach_7890",
    fullName: "ธีรพงษ์ มั่นคง",
    phoneNumber: "083-456-7890",
    status: "suspended",
    role: "coach",
    createdAt: "2026-09-25T10:00:00.000Z",
  },
  {
    id: "coach-4",
    username: "coach_8901",
    fullName: "นภา แสงทอง",
    phoneNumber: "084-567-8901",
    status: "active",
    role: "coach",
    createdAt: "2026-11-02T07:45:00.000Z",
  },
  {
    id: "coach-5",
    username: "coach_9012",
    fullName: "อนุชา พงษ์ไทย",
    phoneNumber: "085-678-9012",
    status: "suspended",
    role: "coach",
    createdAt: "2026-09-14T11:20:00.000Z",
  },
  {
    id: "coach-6",
    username: "coach_0123",
    fullName: "กัญญา รัตนโชติ",
    phoneNumber: "086-789-0123",
    status: "active",
    role: "coach",
    createdAt: "2026-11-10T14:10:00.000Z",
  },
  {
    id: "coach-7",
    username: "coach_1234",
    fullName: "ประวิทย์ วงศ์สุวรรณ",
    phoneNumber: "087-890-1234",
    status: "active",
    role: "coach",
    createdAt: "2026-11-19T16:00:00.000Z",
  },
  {
    id: "coach-8",
    username: "coach_2345",
    fullName: "ศิริพร วัฒนากุล",
    phoneNumber: "088-901-2345",
    status: "active",
    role: "coach",
    createdAt: "2026-12-01T08:00:00.000Z",
  },
];

export default function AdminCoachesPage() {
  return (
    <Suspense fallback={<AccountManagementWorkspaceSkeleton />}>
      <AccountManagementWorkspace
        config={COACH_WORKSPACE_CONFIG}
        initialAccounts={INITIAL_SAMPLE_COACHES}
      />
    </Suspense>
  );
}
