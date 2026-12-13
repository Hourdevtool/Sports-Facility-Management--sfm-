import { Suspense } from "react";
import type { Metadata } from "next";

import {
  AccountManagementWorkspace,
  AccountManagementWorkspaceSkeleton,
} from "@/app/components/admin/accounts/AccountManagementWorkspace";
import type {
  AccountItemDTO,
  AccountWorkspaceConfig,
  FacilityOptionDTO,
} from "@/types/account";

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

const INITIAL_SAMPLE_STAFF: readonly AccountItemDTO[] = [
  {
    id: "staff-1",
    username: "staff_3344",
    fullName: "พงศกร ชัยชนะ",
    phoneNumber: "081-112-3344",
    status: "active",
    role: "staff",
    createdAt: "2026-10-05T08:00:00.000Z",
  },
  {
    id: "staff-2",
    username: "staff_4455",
    fullName: "วรรณา แก้วใส",
    phoneNumber: "082-223-4455",
    status: "active",
    role: "staff",
    createdAt: "2026-10-14T09:30:00.000Z",
  },
  {
    id: "staff-3",
    username: "staff_5566",
    fullName: "เกรียงไกร ทองดี",
    phoneNumber: "083-334-5566",
    status: "suspended",
    role: "staff",
    createdAt: "2026-09-20T10:15:00.000Z",
  },
  {
    id: "staff-4",
    username: "staff_6677",
    fullName: "ณัฐธิดา เจริญสุข",
    phoneNumber: "084-445-6677",
    status: "active",
    role: "staff",
    createdAt: "2026-11-08T13:20:00.000Z",
  },
];

const INITIAL_SAMPLE_FACILITIES: readonly FacilityOptionDTO[] = [
  {
    id: 1,
    name: "สนามฟุตซอลกลางแจ้ง 1",
    sportType: "ฟุตซอล",
    status: "open",
    assignedStaffId: "staff-4",
  },
  {
    id: 2,
    name: "สนามฟุตซอลกลางแจ้ง 2",
    sportType: "ฟุตซอล",
    status: "open",
    assignedStaffId: null,
  },
  {
    id: 3,
    name: "สนามแบดมินตันในร่ม A",
    sportType: "แบดมินตัน",
    status: "open",
    assignedStaffId: "staff-2",
  },
  {
    id: 4,
    name: "สนามแบดมินตันในร่ม B",
    sportType: "แบดมินตัน",
    status: "open",
    assignedStaffId: null,
  },
  {
    id: 5,
    name: "สนามบาสเกตบอลชุมชน",
    sportType: "บาสเกตบอล",
    status: "open",
    assignedStaffId: "staff-1",
  },
  {
    id: 6,
    name: "สนามเทนนิสกลางแจ้ง",
    sportType: "เทนนิส",
    status: "maintenance",
    assignedStaffId: null,
  },
];

export default function AdminStaffPage() {
  return (
    <Suspense fallback={<AccountManagementWorkspaceSkeleton />}>
      <AccountManagementWorkspace
        config={STAFF_WORKSPACE_CONFIG}
        initialAccounts={INITIAL_SAMPLE_STAFF}
        initialFacilities={INITIAL_SAMPLE_FACILITIES}
      />
    </Suspense>
  );
}
