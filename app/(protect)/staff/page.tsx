import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardSkeleton } from "@/app/components/dashboard/DashboardSkeleton";
import { DashboardWorkspace } from "@/app/components/dashboard/DashboardWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getMockDashboardBundleByRole } from "@/lib/dashboard/mock-data";
import { hasAssignedFacilityForStaff } from "@/services/checkin";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ภาพรวมเจ้าหน้าที่ดูแลสนาม | SFM",
  description:
    "ติดตามคิวเช็กอินสนามวันนี้ สถานะความพร้อมสนาม และใบงานซ่อมบำรุงสำหรับเจ้าหน้าที่ดูแลสนาม",
};

async function StaffDashboardLoader() {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่หรือแอดมิน และโหลดข้อมูลภาพรวมหน้าสนาม
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  if (session.role === "staff") {
    const assigned = await hasAssignedFacilityForStaff(session.sub);
    if (!assigned) {
      redirect("/staff/unassigned");
    }
  }

  let userFullName: string | undefined;
  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      userFullName = profileRes.data.user.full_name;
    }
  } catch (error: unknown) {
    console.error("[staff/dashboard] load_profile_failed", error);
  }

  const bundle = getMockDashboardBundleByRole("staff");

  return <DashboardWorkspace bundle={bundle} userFullName={userFullName} />;
}

export default function StaffDashboardPage() {
  // หน้าหลัก Dashboard ของเจ้าหน้าที่ดูแลสนามพร้อม Suspense ระหว่างตรวจสอบสิทธิ์
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <StaffDashboardLoader />
    </Suspense>
  );
}
