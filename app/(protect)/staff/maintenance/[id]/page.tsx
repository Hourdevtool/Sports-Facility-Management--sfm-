import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";

import { StaffMaintenanceDetailView } from "@/app/components/staff/maintenance/StaffMaintenanceDetailView";
import { Card } from "@/app/components/ui/Card";
import { Skeleton } from "@/app/components/ui/skeleton";
import { getServerSession } from "@/lib/auth/session";
import { parsePositiveIntId } from "@/services/facilties";
import { getStaffRepairById } from "@/services/report";

export const metadata: Metadata = {
  title: "รายละเอียดงานแจ้งซ่อม | SFM",
  description:
    "ตรวจสอบรายละเอียดข้อขัดข้องและอัปเดตสถานะการซ่อมบำรุงสำหรับเจ้าหน้าที่สนาม",
};

interface StaffMaintenanceDetailPageProps {
  readonly params: Promise<{
    readonly id: string;
  }>;
  readonly searchParams: Promise<{
    readonly back?: string | readonly string[];
  }>;
}

function DetailSkeleton() {
  // โครงร่างระหว่างโหลดหน้ารายละเอียดงานซ่อม (ตรงกับขนาด Full-Bleed Split Workbench)
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายละเอียดงานซ่อม"
      className="flex min-h-dvh flex-1 flex-col bg-white xl:flex-row"
    >
      <div className="flex-1 divide-y divide-slate-200/80">
        <div className="flex items-center justify-between px-6 py-4 sm:px-8">
          <Skeleton className="h-7 w-64 rounded-[6px]" />
          <Skeleton className="h-8 w-24 rounded-[6px]" />
        </div>
        <div className="grid grid-cols-2 gap-4 px-6 py-4 sm:grid-cols-4 sm:px-8">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-12 rounded-[6px]" />
          ))}
        </div>
        <div className="px-6 py-5 sm:px-8">
          <Skeleton className="h-14 w-full rounded-[8px]" />
        </div>
        <div className="space-y-4 px-6 py-6 sm:px-8">
          <Skeleton className="h-64 w-full rounded-[8px]" />
          <Skeleton className="h-24 w-full rounded-[6px]" />
        </div>
      </div>
      <div className="w-full shrink-0 border-t border-slate-200/80 bg-slate-50/40 p-6 xl:w-[440px] xl:border-t-0 xl:border-l 2xl:w-[480px]">
        <Skeleton className="h-96 w-full rounded-[8px]" />
      </div>
    </main>
  );
}

async function StaffMaintenanceDetailLoader({
  params,
  searchParams,
}: StaffMaintenanceDetailPageProps) {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่และดึงข้อมูลงานซ่อมตามรหัสที่ระบุ
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);
  const repairId = parsePositiveIntId(id);
  if (!repairId) {
    notFound();
  }

  const result = await getStaffRepairById(
    session.sub,
    repairId,
    session.role === "admin",
  );
  if (!result.ok) {
    if (result.status === 404) {
      notFound();
    }

    return (
      <main
        id="dashboard-main"
        className="mx-auto w-full max-w-[1140px] flex-1 px-5 py-6 sm:px-10 sm:py-8"
      >
        <Card
          variant="default"
          size="full"
          role="alert"
          className="select-auto space-y-4 rounded-[8px] border-red-200 bg-red-50/60 p-6 shadow-none"
        >
          <div className="flex items-start gap-3 text-destructive">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="font-primary text-lg font-bold">
                ไม่สามารถโหลดรายละเอียดงานซ่อมได้
              </h1>
              <p className="mt-1 font-secondary text-sm text-slate-700">
                {result.message}
              </p>
            </div>
          </div>
          <div>
            <Link
              href="/staff/maintenance"
              className="inline-flex h-10 items-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-4 font-secondary text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>กลับไปหน้ารายการแจ้งซ่อม</span>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const backQuery =
    typeof resolvedSearch.back === "string" ? resolvedSearch.back : "";

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <StaffMaintenanceDetailView
        key={`${result.data.repairId}-${result.data.status}-${result.data.budgetRequestId ?? "none"}`}
        initialRepair={result.data}
        backQuery={backQuery}
      />
    </main>
  );
}

export default function StaffMaintenanceDetailPage({
  params,
  searchParams,
}: StaffMaintenanceDetailPageProps) {
  // หน้ารายละเอียดงานซ่อมสำหรับเจ้าหน้าที่พร้อม Suspense ตามข้อกำหนด cacheComponents
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <StaffMaintenanceDetailLoader
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
