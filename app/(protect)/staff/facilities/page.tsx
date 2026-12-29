import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";

import { StaffFacilitySkeleton } from "@/app/components/staff/facilities/StaffFacilitySkeleton";
import { StaffFacilityWorkspace } from "@/app/components/staff/facilities/StaffFacilityWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { getBangkokTodayKey } from "@/lib/facilities/calendar-helpers";
import { getStaffFacilityBootstrap } from "@/services/staff-facility";

export const metadata: Metadata = {
  title: "จัดการสนามกีฬา | เจ้าหน้าที่ดูแลสนาม | SFM",
  description:
    "ตรวจสอบปฏิทินการจองรายเดือน สลับเปิด–ปิดสถานะสนามและรอบเวลา และปรับตั้งค่าสนามกีฬาที่รับผิดชอบ",
};

interface StaffFacilitiesSearchParams {
  readonly facilityId?: string | readonly string[];
  readonly month?: string | readonly string[];
}

interface StaffFacilitiesPageProps {
  readonly searchParams: Promise<StaffFacilitiesSearchParams>;
}

function getSingleSearchParam(
  value: string | readonly string[] | undefined
): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

async function StaffFacilityLoader({
  searchParams,
}: {
  readonly searchParams: Promise<StaffFacilitiesSearchParams>;
}) {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่หรือคณะกรรมการและโหลดข้อมูลสนามพร้อมตารางเดือนตาม URL
  const [session, resolvedSearchParams] = await Promise.all([
    getServerSession(),
    searchParams,
  ]);
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  const preferredFacilityId = getSingleSearchParam(
    resolvedSearchParams.facilityId
  );
  const preferredMonthKey = getSingleSearchParam(resolvedSearchParams.month);

  const bootstrapRes = await getStaffFacilityBootstrap(
    session.sub,
    session.role,
    preferredFacilityId,
    preferredMonthKey
  );

  if (!bootstrapRes.ok) {
    if (bootstrapRes.status === 404 && session.role === "staff") {
      redirect("/staff/unassigned");
    }
    if (bootstrapRes.status === 403) {
      redirect("/login");
    }

    return (
      <main
        id="dashboard-main"
        tabIndex={-1}
        className="flex min-h-[calc(100dvh-2rem)] w-full flex-col items-center justify-center bg-white px-5 py-12 focus:outline-none sm:px-10"
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
          <div className="flex size-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-brand-blue">
            <Building2 className="size-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-primary text-xl font-bold text-slate-950">
            ยังไม่มีข้อมูลสนามกีฬาในระบบ
          </h1>
          <p className="mt-1.5 font-secondary text-sm text-slate-600">
            {session.role === "admin"
              ? "กรุณาเพิ่มสนามกีฬาในหน้าจัดการสนามฝั่งคณะกรรมการก่อนใช้งานมุมมองเจ้าหน้าที่"
              : bootstrapRes.message}
          </p>
          {session.role === "admin" ? (
            <Link
              href="/admin/facilities"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-[10px] bg-brand-blue px-5 font-primary text-sm font-semibold text-white transition-colors hover:bg-button-primary"
            >
              ไปหน้าจัดการสนามคณะกรรมการ
            </Link>
          ) : (
            <a
              href="/staff/facilities"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-[10px] bg-brand-blue px-5 font-primary text-sm font-semibold text-white transition-colors hover:bg-button-primary"
            >
              ลองโหลดใหม่
            </a>
          )}
        </div>
      </main>
    );
  }

  return (
    <StaffFacilityWorkspace
      initialBootstrap={bootstrapRes.data}
      todayKey={getBangkokTodayKey()}
    />
  );
}

export default function StaffFacilitiesPage({
  searchParams,
}: StaffFacilitiesPageProps) {
  // หน้าจัดการสนามของเจ้าหน้าที่พร้อม Suspense ตามข้อกำหนด Next.js 16 cacheComponents
  return (
    <Suspense fallback={<StaffFacilitySkeleton />}>
      <StaffFacilityLoader searchParams={searchParams} />
    </Suspense>
  );
}
