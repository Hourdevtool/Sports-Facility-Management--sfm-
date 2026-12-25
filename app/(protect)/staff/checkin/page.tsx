import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffCheckinSkeleton } from "@/app/components/staff/checkin/StaffCheckinSkeleton";
import { StaffCheckinWorkspace } from "@/app/components/staff/checkin/StaffCheckinWorkspace";
import { getServerSession } from "@/lib/auth/session";
import {
  formatBangkokDateLabel,
  getBangkokMinutes,
} from "@/lib/checkin/helpers";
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

  const initialDateLabel = formatBangkokDateLabel();
  const initialReferenceMinutes = getBangkokMinutes();

  let username: string | undefined;
  let profileLoadWarning = false;
  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      username = profileRes.data.user.username;
    } else {
      profileLoadWarning = true;
    }
  } catch (error: unknown) {
    console.error("[staff/checkin] load_profile_failed", error);
    profileLoadWarning = true;
  }

  return (
    <StaffCheckinWorkspace
      initialStaffUsername={username}
      initialDateLabel={initialDateLabel}
      initialReferenceMinutes={initialReferenceMinutes}
      profileLoadWarning={profileLoadWarning}
    />
  );
}

export default function StaffCheckinPage() {
  // หน้าตรวจสอบการจองและเช็กอินสนามของเจ้าหน้าที่พร้อม Suspense ตามข้อกำหนด cacheComponents
  return (
    <Suspense fallback={<StaffCheckinSkeleton />}>
      <StaffCheckinLoader />
    </Suspense>
  );
}
