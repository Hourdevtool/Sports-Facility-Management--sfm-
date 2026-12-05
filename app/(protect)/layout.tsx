import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";

import { DashboardShell } from "@/app/components/DashboardShell";
import { getServerSession } from "@/lib/auth/session";
import {
  getSidebarRoleTitle,
  type SidebarUserInfo,
} from "@/lib/navigation/sidebar";
import { getUserProfileById } from "@/services/user";

function ProtectedLayoutFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดพื้นที่ทำงาน"
      className="flex min-h-dvh bg-white"
    >
      <div className="hidden w-[248px] shrink-0 bg-brand-blue lg:block" />
      <div className="mx-auto w-full max-w-[1140px] flex-1 px-5 py-8 sm:px-10 sm:py-10">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-100 motion-reduce:animate-none" />
        <div className="mt-8 h-24 animate-pulse border-y border-slate-100 bg-slate-50/50 motion-reduce:animate-none" />
        <div className="mt-8 h-64 animate-pulse bg-slate-50/40 motion-reduce:animate-none" />
      </div>
    </div>
  );
}

async function AuthenticatedDashboardShell({
  children,
}: Readonly<{ children: ReactNode }>) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  let user: SidebarUserInfo = {
    fullName: getSidebarRoleTitle(session.role),
    username: session.sub,
    role: session.role,
  };

  try {
    const profileResult = await getUserProfileById(session.sub);
    if (profileResult.ok) {
      user = {
        fullName: profileResult.data.user.full_name,
        username: profileResult.data.user.username,
        role: profileResult.data.user.role,
      };
    }
  } catch (error: unknown) {
    console.error("[protect/layout] load_profile_failed", error);
  }

  return (
    <DashboardShell role={user.role} user={user}>
      {children}
    </DashboardShell>
  );
}

export default function ProtectedLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense fallback={<ProtectedLayoutFallback />}>
      <AuthenticatedDashboardShell>{children}</AuthenticatedDashboardShell>
    </Suspense>
  );
}
