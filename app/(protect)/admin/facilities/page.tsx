import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  FacilityManagementWorkspace,
  FacilityManagementWorkspaceSkeleton,
} from "@/app/components/admin/facilities/FacilityManagementWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listAccountByRole } from "@/services/account";
import { listFacilities } from "@/services/facilties";
import type { FacilityStaffMemberDTO } from "@/types/facility";

export const metadata: Metadata = {
  title: "จัดการสนามกีฬา | SFM",
  description:
    "เพิ่มและแก้ไขข้อมูลสนามกีฬา กำหนดจำนวนผู้ใช้สูงสุด เวลาเปิด–ปิด รูปภาพ และเจ้าหน้าที่ดูแลประจำสนามในระบบ SFM",
};

async function FacilitiesWorkspaceLoader() {
  // ตรวจสอบสิทธิ์แอดมิน แล้วโหลดข้อมูลสนามกีฬาและรายชื่อเจ้าหน้าที่พร้อมกัน
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const [facilitiesRes, staffRes] = await Promise.all([
    listFacilities(),
    listAccountByRole("staff"),
  ]);

  const initialFacilities = facilitiesRes.ok ? facilitiesRes.data : [];
  const staffOptions: readonly FacilityStaffMemberDTO[] = staffRes.ok
    ? staffRes.data
        // คัดเฉพาะเจ้าหน้าที่ที่ยังใช้งานอยู่มาเป็นตัวเลือกผู้ดูแลสนาม
        .filter((member) => member.status === "active")
        // แปลงข้อมูลเจ้าหน้าที่ให้อยู่ในรูปแบบตัวเลือกสำหรับฟอร์มจัดการสนาม
        .map((member) => ({
          id: member.id,
          fullName: member.fullName,
          username: member.username,
          phoneNumber: member.phoneNumber,
        }))
    : [];

  return (
    <FacilityManagementWorkspace
      initialFacilities={initialFacilities}
      staffOptions={staffOptions}
    />
  );
}

export default function AdminFacilitiesPage() {
  // หน้าจัดการสนามกีฬาสำหรับแอดมิน พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<FacilityManagementWorkspaceSkeleton />}>
      <FacilitiesWorkspaceLoader />
    </Suspense>
  );
}
