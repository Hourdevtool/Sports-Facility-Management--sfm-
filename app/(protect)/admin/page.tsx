import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DashboardSkeleton } from "@/app/components/dashboard/DashboardSkeleton";
import { DashboardWorkspace } from "@/app/components/dashboard/DashboardWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getMockDashboardBundleByRole } from "@/lib/dashboard/mock-data";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ภาพรวมคณะกรรมการบริหาร | SFM",
  description:
    "ติดตามงบประมาณประจำปี คำขอเบิกจ่ายรออนุมัติ สถานะสนามกีฬา และประกาศล่าสุดสำหรับคณะกรรมการบริหาร",
};

async function AdminDashboardLoader() {
  // ตรวจสอบสิทธิ์แอดมินและโหลดข้อมูลภาพรวมสำหรับหน้า Dashboard คณะกรรมการบริหาร
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  let userFullName: string | undefined;
  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      userFullName = profileRes.data.user.full_name;
    }
  } catch (error: unknown) {
    console.error("[admin/dashboard] load_profile_failed", error);
  }

  const bundle = getMockDashboardBundleByRole("admin");

  return <DashboardWorkspace bundle={bundle} userFullName={userFullName} />;
}

export default function AdminDashboardPage() {
  // หน้าหลัก Dashboard ของคณะกรรมการบริหารพร้อม Suspense ระหว่างตรวจสอบสิทธิ์
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AdminDashboardLoader />
    </Suspense>
  );
}
