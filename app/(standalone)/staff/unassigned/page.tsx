import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffUnassignedFacilityView } from "@/app/components/staff/StaffUnassignedFacilityView";
import { Skeleton } from "@/app/components/ui/skeleton";
import { getServerSession } from "@/lib/auth/session";
import { hasAssignedFacilityForStaff } from "@/services/checkin";
import { getUserProfileById } from "@/services/user";

export const metadata: Metadata = {
  title: "ยังไม่มีสนามกีฬาที่ได้รับมอบหมาย | SFM",
  description:
    "บัญชีเจ้าหน้าที่ยังไม่ได้รับมอบหมายให้ดูแลสนามกีฬาในระบบ จึงยังไม่สามารถใช้งานระบบเจ้าหน้าที่ได้",
};

function UnassignedPageFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังตรวจสอบสิทธิ์การดูแลสนาม"
      className="flex min-h-dvh flex-col bg-slate-50/70"
    >
      <div className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-8 sm:px-6">
        <div className="w-full overflow-hidden rounded-[18px] border border-slate-200 bg-white">
          <div className="h-1.5 w-full bg-navy-surface" />
          <div className="space-y-4 px-6 py-7 sm:px-8">
            <Skeleton className="size-12 rounded-[10px]" />
            <Skeleton className="h-7 w-64 rounded-[6px]" />
            <Skeleton className="h-12 w-full rounded-[6px]" />
          </div>
          <div className="border-t border-slate-200/80 bg-slate-50/75 px-6 py-5 sm:px-8">
            <Skeleton className="h-12 w-full rounded-[6px]" />
          </div>
          <div className="flex flex-col gap-2.5 border-t border-slate-200/80 px-6 py-5 sm:flex-row sm:justify-between sm:px-8">
            <Skeleton className="h-11 w-full rounded-[10px] sm:w-44" />
            <Skeleton className="h-11 w-full rounded-[10px] sm:w-32" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function StaffUnassignedLoader() {
  // ตรวจเซสชันเจ้าหน้าที่ และหากได้รับมอบหมายสนามแล้วให้พาเข้าหน้าทำงานทันที
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  if (session.role === "staff") {
    try {
      const assigned = await hasAssignedFacilityForStaff(session.sub);
      if (assigned) {
        redirect("/staff/checkin");
      }
    } catch (error: unknown) {
      console.error("[staff/unassigned] check_facility_failed", error);
    }
  }

  let fullName: string | undefined;
  let username: string | undefined;

  try {
    const profileRes = await getUserProfileById(session.sub);
    if (profileRes.ok) {
      fullName = profileRes.data.user.full_name;
      username = profileRes.data.user.username;
    }
  } catch (error: unknown) {
    console.error("[staff/unassigned] load_profile_failed", error);
  }

  return (
    <StaffUnassignedFacilityView
      staffFullName={fullName}
      staffUsername={username}
    />
  );
}

export default function StaffUnassignedPage() {
  return (
    <Suspense fallback={<UnassignedPageFallback />}>
      <StaffUnassignedLoader />
    </Suspense>
  );
}
