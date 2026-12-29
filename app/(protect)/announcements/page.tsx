import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  AnnouncementWorkspace,
  AnnouncementWorkspaceSkeleton,
} from "@/app/components/admin/announcements/AnnouncementWorkspace";
import { ANNOUNCEMENT_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import { listAnnouncements } from "@/services/announcement";

export const metadata: Metadata = {
  title: "ประชาสัมพันธ์ | SFM",
  description:
    "สร้าง แก้ไข และจัดการข่าวสารประชาสัมพันธ์พร้อมรูปภาพและเอกสารแนบสำหรับโค้ช เจ้าหน้าที่ดูแลสนาม และคณะกรรมการบริหารในระบบ SFM",
};

async function AnnouncementsLoader() {
  // ตรวจสอบสิทธิ์ผู้ใช้งาน (admin, staff, coach) และโหลดรายการประกาศทั้งหมดสำหรับหน้าจัดการประชาสัมพันธ์
  const session = await getServerSession();
  if (!session || !ANNOUNCEMENT_ALLOWED_ROLES.includes(session.role)) {
    redirect("/login");
  }

  const result = await listAnnouncements();
  const initialAnnouncements = result.ok ? result.data : [];
  const initialError = result.ok ? null : result.message;

  return (
    <AnnouncementWorkspace
      initialAnnouncements={initialAnnouncements}
      initialError={initialError}
    />
  );
}

export default function AnnouncementsPage() {
  // หน้าจัดการข่าวสารประชาสัมพันธ์สำหรับโค้ช เจ้าหน้าที่ดูแลสนาม และคณะกรรมการบริหาร พร้อม Suspense ระหว่างโหลดข้อมูล
  return (
    <Suspense fallback={<AnnouncementWorkspaceSkeleton />}>
      <AnnouncementsLoader />
    </Suspense>
  );
}
