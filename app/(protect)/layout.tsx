import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";

import { DashboardShell } from "@/app/components/DashboardShell";
import { Skeleton } from "@/app/components/ui/skeleton";
import { getServerSession } from "@/lib/auth/session";
import {
  getSidebarRoleTitle,
  type SidebarUserInfo,
} from "@/lib/navigation/sidebar";
import { countAdminActionableBudgetApprovals } from "@/services/budget-approval";
import { countRequesterActionableBudgetRequests } from "@/services/budget-request";
import { countStaffActionableRepairs } from "@/services/report";
import { getUserProfileById } from "@/services/user";

function ProtectedLayoutFallback() {
  // แสดงโครงร่างระหว่างรอโหลดข้อมูลผู้ใช้ใน layout ของหน้าพื้นที่ทำงาน
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดพื้นที่ทำงาน"
      className="flex min-h-dvh bg-white"
    >
      <div className="hidden w-[248px] shrink-0 bg-navy-surface lg:block" />
      <div className="mx-auto w-full max-w-[1140px] flex-1 px-5 py-8 sm:px-10 sm:py-10">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="mt-8 h-24 w-full rounded-lg" />
        <Skeleton className="mt-8 h-64 w-full rounded-lg" />
      </div>
    </div>
  );
}

async function AuthenticatedDashboardShell({
  children,
}: Readonly<{ children: ReactNode }>) {
  // ตรวจสอบ session และดึงข้อมูลโปรไฟล์ผู้ใช้มาแสดงใน DashboardShell
  const session = await getServerSession();
  if (!session) {
    notFound();
  }

  let user: SidebarUserInfo = {
    fullName: getSidebarRoleTitle(session.role),
    username: session.sub,
    role: session.role,
  };

  let badges: Record<string, number> | undefined;

  try {
    const [
      profileResult,
      staffMaintenanceCount,
      adminBudgetCount,
      requesterBudgetCount,
    ] = await Promise.all([
      getUserProfileById(session.sub),
      session.role === "staff"
        ? countStaffActionableRepairs(session.sub).catch((error: unknown) => {
            console.error(
              "[protect/layout] load_maintenance_badge_failed",
              error,
            );
            return 0;
          })
        : Promise.resolve(0),
      session.role === "admin"
        ? countAdminActionableBudgetApprovals(session.sub).catch(
            (error: unknown) => {
              console.error(
                "[protect/layout] load_budget_approval_badge_failed",
                error,
              );
              return 0;
            },
          )
        : Promise.resolve(0),
      session.role === "staff" || session.role === "coach"
        ? countRequesterActionableBudgetRequests(session.sub).catch(
            (error: unknown) => {
              console.error(
                "[protect/layout] load_requester_budget_badge_failed",
                error,
              );
              return 0;
            },
          )
        : Promise.resolve(0),
    ]);

    if (profileResult.ok) {
      user = {
        fullName: profileResult.data.user.full_name,
        username: profileResult.data.user.username,
        role: profileResult.data.user.role,
      };
    }

    const nextBadges: Record<string, number> = {};
    if (user.role === "staff") {
      if (staffMaintenanceCount > 0) {
        nextBadges["staff-maintenance"] = staffMaintenanceCount;
      }
      if (requesterBudgetCount > 0) {
        nextBadges["staff-budget-requests"] = requesterBudgetCount;
      }
    } else if (user.role === "coach") {
      if (requesterBudgetCount > 0) {
        nextBadges["coach-budget-requests"] = requesterBudgetCount;
      }
    } else if (user.role === "admin" && adminBudgetCount > 0) {
      nextBadges["admin-budgets"] = adminBudgetCount;
    }

    if (Object.keys(nextBadges).length > 0) {
      badges = nextBadges;
    }
  } catch (error: unknown) {
    console.error("[protect/layout] load_profile_failed", error);
  }

  return (
    <DashboardShell role={user.role} user={user} badges={badges}>
      {children}
    </DashboardShell>
  );
}

export default function ProtectedLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // Layout หลักสำหรับหน้าที่ต้องเข้าสู่ระบบ พร้อม Suspense ระหว่างตรวจสอบสิทธิ์
  return (
    <Suspense fallback={<ProtectedLayoutFallback />}>
      <AuthenticatedDashboardShell>{children}</AuthenticatedDashboardShell>
    </Suspense>
  );
}
