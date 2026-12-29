import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardSkeleton } from "@/app/components/dashboard/DashboardSkeleton";
import { DashboardWorkspace } from "@/app/components/dashboard/DashboardWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getMockDashboardBundleByRole } from "@/lib/dashboard/mock-data";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ภาพรวมโค้ชผู้ฝึกสอน | SFM",
  description:
    "ติดตามตารางซ้อมวันนี้ สถิติการเข้าซ้อมของนักกีฬา ความคืบหน้าการประเมิน และสถานะความยินยอม",
};

async function CoachDashboardLoader() {
  // ตรวจสอบสิทธิ์โค้ชหรือแอดมิน และโหลดข้อมูลภาพรวมการฝึกซ้อมและนักกีฬา
  const session = await getServerSession();
  if (!session || (session.role !== "coach" && session.role !== "admin")) {
    redirect("/login");
  }

  let userFullName: string | undefined;
  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      userFullName = profileRes.data.user.full_name;
    }
  } catch (error: unknown) {
    console.error("[coach/dashboard] load_profile_failed", error);
  }

  const bundle = getMockDashboardBundleByRole("coach");

  return <DashboardWorkspace bundle={bundle} userFullName={userFullName} />;
}

export default function CoachDashboardPage() {
  // หน้าหลัก Dashboard ของโค้ชผู้ฝึกสอนพร้อม Suspense ระหว่างตรวจสอบสิทธิ์
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <CoachDashboardLoader />
    </Suspense>
  );
}
