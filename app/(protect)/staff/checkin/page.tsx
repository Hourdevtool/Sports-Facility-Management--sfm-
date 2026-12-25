import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffCheckinSkeleton } from "@/app/components/staff/checkin/StaffCheckinSkeleton";
import { StaffCheckinWorkspace } from "@/app/components/staff/checkin/StaffCheckinWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ตรวจสอบการจองและเช็กอินสนาม | SFM",
  description:
    "ตรวจสอบรหัสการจอง ยืนยันการเช็กอิน และลงทะเบียนผู้เข้าใช้งานหน้าสนามเฉพาะสนามที่เจ้าหน้าที่รับผิดชอบ",
};

async function StaffCheckinLoader() {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่ดูแลสนามหรือผู้ดูแลระบบก่อนแสดงพื้นที่ตรวจสอบการจอง
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  let username: string | undefined;
  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      username = profileRes.data.user.username;
    }
  } catch (error: unknown) {
    console.error("[staff/checkin] load_profile_failed", error);
  }

  return <StaffCheckinWorkspace initialStaffUsername={username} />;
}

export default function StaffCheckinPage() {
  // หน้าตรวจสอบการจองและเช็กอินสนามของเจ้าหน้าที่พร้อม Suspense ตามข้อกำหนด cacheComponents
  return (
    <Suspense fallback={<StaffCheckinSkeleton />}>
      <StaffCheckinLoader />
    </Suspense>
  );
}
