"use client";

import * as React from "react";
import { Menu } from "lucide-react";

import { Sidebar } from "@/app/components/Sidebar";
import {
  getSidebarRoleTitle,
  type SidebarUserInfo,
} from "@/lib/navigation/sidebar";
import type { UserRole } from "@/types/auth";

export interface DashboardShellProps {
  readonly role: UserRole;
  readonly user: SidebarUserInfo;
  readonly children: React.ReactNode;
}

export function DashboardShell({ role, user, children }: DashboardShellProps) {
  // โครงร่างหลักสำหรับหน้าจัดการระบบพร้อมแถบด้านข้างที่ย่อ/ขยายได้และเมนูมือถือ
  const [mobileOpen, setMobileOpen] = React.useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState<boolean>(false);
  const roleTitle = getSidebarRoleTitle(role);

  React.useEffect(() => {
    // ปิดเมนูด้านข้างบนมือถือเมื่อผู้ใช้กดปุ่ม Escape
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      // ตรวจสอบการกดปุ่ม Escape เพื่อปิดลิ้นชักเมนู
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className="flex min-h-dvh bg-white text-slate-900 selection:bg-brand-yellow/40 selection:text-slate-900">
      {/* Desktop Sticky Sidebar (Collapsible) */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:shrink-0">
        <Sidebar
          role={role}
          user={user}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="เมนูนำทางระบบจัดการ"
        >
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-slate-950/50 transition-opacity duration-200"
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full max-w-[85vw]">
            <Sidebar
              role={role}
              user={user}
              onNavigate={() => setMobileOpen(false)}
              onCloseMobile={() => setMobileOpen(false)}
            />
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Navigation Trigger */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="เปิดแถบเมนู"
              aria-expanded={mobileOpen}
              className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <span className="font-primary text-sm font-bold text-slate-900">
              {roleTitle}
            </span>
          </div>
          <span className="truncate font-secondary text-xs text-slate-600">
            {user.fullName}
          </span>
        </div>

        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}

export default DashboardShell;
