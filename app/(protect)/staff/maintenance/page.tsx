import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffMaintenanceSkeleton } from "@/app/components/staff/maintenance/StaffMaintenanceSkeleton";
import { StaffMaintenanceWorkspace } from "@/app/components/staff/maintenance/StaffMaintenanceWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listStaffRepairs } from "@/services/report";

export const metadata: Metadata = {
  title: "รายการแจ้งซ่อม | SFM",
  description:
    "ติดตามและจัดการรายการแจ้งซ่อมบำรุงของสนามกีฬาที่เจ้าหน้าที่รับผิดชอบ",
};

async function StaffMaintenanceLoader() {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่ดูแลสนามและดึงรายการแจ้งซ่อมจากฐานข้อมูล
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  const isAdmin = session.role === "admin";
  const result = await listStaffRepairs(session.sub, isAdmin);
  const initialData = result.ok
    ? result.data
    : {
        facilityName: null,
        summary: {
          total: 0,
          reported: 0,
          pendingApproval: 0,
          inProgress: 0,
          completed: 0,
        },
        items: [],
      };
  const initialError = result.ok ? null : result.message;

  return (
    <main
      id="dashboard-main"
      className="mx-auto w-full max-w-[1140px] flex-1 px-5 py-6 sm:px-10 sm:py-8"
    >
      <StaffMaintenanceWorkspace
        initialData={initialData}
        initialError={initialError}
        isAdmin={isAdmin}
      />
    </main>
  );
}

export default function StaffMaintenancePage() {
  // หน้ารายการแจ้งซ่อมสำหรับเจ้าหน้าที่ดูแลสนามพร้อม Suspense ตามข้อกำหนด cacheComponents
  return (
    <Suspense fallback={<StaffMaintenanceSkeleton />}>
      <StaffMaintenanceLoader />
    </Suspense>
  );
}
