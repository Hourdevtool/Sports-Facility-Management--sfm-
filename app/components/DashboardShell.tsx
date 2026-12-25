"use client";

import * as React from "react";
import { Menu } from "lucide-react";

import { Sidebar } from "@/app/components/Sidebar";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/app/components/ui/sheet";
import {
  getSidebarRoleTitle,
  type SidebarUserInfo,
} from "@/lib/navigation/sidebar";
import {
  readSidebarCollapsed,
  subscribeSidebarCollapsed,
  writeSidebarCollapsed,
} from "@/lib/navigation/sidebar-storage";
import type { UserRole } from "@/types/auth";

export interface DashboardShellProps {
  readonly role: UserRole;
  readonly user: SidebarUserInfo;
  readonly children: React.ReactNode;
}

export function DashboardShell({ role, user, children }: DashboardShellProps) {
  // โครงร่างหลักสำหรับหน้าจัดการระบบพร้อมแถบด้านข้างที่ย่อ/ขยายได้และเมนูมือถือ
  const [mobileOpen, setMobileOpen] = React.useState<boolean>(false);
  const sidebarCollapsed = React.useSyncExternalStore(
    subscribeSidebarCollapsed,
    readSidebarCollapsed,
    () => false
  );
  const roleTitle = getSidebarRoleTitle(role);

  const handleToggleCollapse = React.useCallback(() => {
    // สลับสถานะการย่อแถบเมนูและบันทึกลง localStorage
    writeSidebarCollapsed(!sidebarCollapsed);
  }, [sidebarCollapsed]);

  return (
    <div className="flex min-h-dvh bg-white text-slate-900 selection:bg-brand-yellow/40 selection:text-slate-900">
      {/* Accessible Skip Link */}
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-navy-surface focus:px-4 focus:py-2.5 focus:font-primary focus:text-sm focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-brand-yellow"
      >
        ข้ามไปยังเนื้อหาหลัก
      </a>

      {/* Desktop Sticky Sidebar (Collapsible) */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:shrink-0">
        <Sidebar
          role={role}
          user={user}
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />
      </div>

      {/* Mobile Navigation Drawer (Accessible Sheet with Focus Trap & Scroll Lock) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          aria-label="เมนูนำทางระบบจัดการ"
          className="w-[248px] max-w-[85vw] border-r-0 bg-navy-surface p-0 lg:hidden"
        >
          <SheetTitle className="sr-only">
            เมนูนำทางระบบจัดการ {roleTitle}
          </SheetTitle>
          <Sidebar
            role={role}
            user={user}
            onNavigate={() => setMobileOpen(false)}
            onCloseMobile={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Navigation Trigger */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-2.5 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="เปิดแถบเมนู"
              aria-expanded={mobileOpen}
              className="flex size-11 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 transition-colors duration-150 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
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
