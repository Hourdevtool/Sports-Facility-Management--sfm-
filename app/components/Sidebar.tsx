"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  FileText,
  Flag,
  Home,
  Loader2,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Settings,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
  Volleyball,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";

import { notifyAuthChanged } from "@/lib/auth/client-events";
import {
  getSidebarMenusByRole,
  getSidebarRoleTitle,
  getThaiInitial,
  isSidebarItemActive,
  type SidebarIconName,
  type SidebarNavItem,
  type SidebarUserInfo,
} from "@/lib/navigation/sidebar";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";

const SIDEBAR_ICON_MAP: Readonly<Record<SidebarIconName, LucideIcon>> = {
  "bar-chart": BarChart3,
  users: Users,
  "user-check": UserCheck,
  "shield-check": ShieldCheck,
  settings: Settings,
  court: Volleyball,
  "budget-approve": CheckCircle2,
  bell: Bell,
  "qr-code": QrCode,
  wrench: Wrench,
  "file-text": FileText,
  "clipboard-list": ClipboardList,
  target: Target,
  calendar: Calendar,
  home: Home,
  flag: Flag,
};

export interface SidebarProps {
  readonly role: UserRole;
  readonly user: SidebarUserInfo;
  readonly items?: readonly SidebarNavItem[];
  readonly badges?: Readonly<Record<string, number>>;
  readonly activePath?: string;
  readonly collapsed?: boolean;
  readonly onToggleCollapse?: () => void;
  readonly onNavigate?: () => void;
  readonly onCloseMobile?: () => void;
  readonly className?: string;
}

function formatBadgeCount(count: number): string {
  return count > 99 ? "99+" : String(count);
}

export function Sidebar({
  role,
  user,
  items,
  badges,
  activePath,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  onCloseMobile,
  className,
}: SidebarProps) {
  // แถบนำทางด้านข้างสำหรับผู้ใช้งานแต่ละบทบาทพร้อมปุ่มย่อ/ขยายและออกจากระบบ
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = React.useState<boolean>(false);

  const currentPath = activePath ?? pathname;
  const menuItems = items ?? getSidebarMenusByRole(role);
  const roleTitle = getSidebarRoleTitle(role);
  const avatarInitial = getThaiInitial(user.fullName);

  const handleLogout = async () => {
    // ขอยืนยันก่อนออกจากระบบ ตรวจสอบผลตอบกลับจากเซิร์ฟเวอร์ และจัดการข้อผิดพลาดอย่างปลอดภัย
    if (isLoggingOut) return;

    const confirmed = await notify.confirm({
      title: "ยืนยันการออกจากระบบ?",
      description:
        "คุณต้องการออกจากระบบและกลับไปยังหน้าเข้าสู่ระบบใช่หรือไม่",
      confirmText: "ออกจากระบบ",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });

    if (!confirmed) return;

    setIsLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("logout_failed");
      }

      notifyAuthChanged();
      notify.success("ออกจากระบบเรียบร้อยแล้ว");
      onNavigate?.();
      router.push("/login");
      router.refresh();
    } catch {
      notify.error("ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <aside
      aria-label="แถบนำทางด้านข้าง"
      className={cn(
        "flex h-full shrink-0 flex-col bg-navy-surface text-white transition-[width] duration-200 ease-out motion-reduce:transition-none select-none",
        collapsed ? "w-[72px]" : "w-[248px]",
        className
      )}
    >
      {/* Refined Brand & Role Header + Collapse Toggle */}
      <div
        className={cn(
          "flex items-center pt-5 pb-4",
          collapsed ? "flex-col gap-3 px-2" : "justify-between gap-2 px-4"
        )}
      >
        <Link
          href={menuItems[0]?.href ?? "/"}
          onClick={onNavigate}
          title={collapsed ? roleTitle : undefined}
          className="group flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 transition-transform duration-200 group-hover:scale-[1.03]">
            <Image
              src="/icon.svg"
              width={24}
              height={24}
              alt="โลโก้ระบบ SFM"
              className="object-contain"
              priority
            />
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <span className="block truncate font-primary text-sm font-bold tracking-tight text-white">
                {roleTitle}
              </span>
              <span className="block truncate font-secondary text-xs text-blue-100">
                SFM
              </span>
            </div>
          ) : null}
        </Link>

        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "ขยายแถบเมนู" : "ย่อแถบเมนู"}
            title={collapsed ? "ขยายแถบเมนู" : "ย่อแถบเมนู"}
            className="hidden size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-blue-100 transition-colors duration-150 hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <PanelLeftClose
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
          </button>
        ) : null}

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="ปิดแถบเมนู"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-blue-100 transition-colors duration-150 hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow lg:hidden"
          >
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Role-Specific Navigation */}
      <nav
        aria-label={`เมนูสำหรับ${roleTitle}`}
        className={cn(
          "flex-1 overflow-y-auto py-2",
          collapsed ? "px-2" : "px-3"
        )}
      >
        <ul className="space-y-0.5">
          {menuItems.map((item) => {
            const IconComponent = SIDEBAR_ICON_MAP[item.icon];
            const isActive = isSidebarItemActive(currentPath, item);
            const rawBadgeCount = badges?.[item.id] ?? 0;
            const badgeCount = rawBadgeCount > 0 ? rawBadgeCount : 0;
            const badgeLabel =
              badgeCount > 0 ? formatBadgeCount(badgeCount) : null;

            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  title={
                    collapsed
                      ? badgeCount > 0
                        ? `${item.label} (${badgeCount} รายการรอดำเนินการ)`
                        : item.label
                      : undefined
                  }
                  aria-label={
                    collapsed
                      ? badgeCount > 0
                        ? `${item.label} มี ${badgeCount} รายการรอดำเนินการ`
                        : item.label
                      : undefined
                  }
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group relative flex min-h-11 items-center rounded-[10px] font-primary text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow lg:h-10 lg:min-h-0",
                    collapsed ? "justify-center px-0" : "gap-3 px-3",
                    isActive
                      ? "bg-white/16 font-semibold text-white"
                      : "font-medium text-blue-100 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <span className="relative inline-flex shrink-0">
                    <IconComponent
                      className={cn(
                        "size-[18px] shrink-0 transition-colors duration-150",
                        isActive
                          ? "text-brand-yellow"
                          : "text-blue-100 group-hover:text-white"
                      )}
                      strokeWidth={isActive ? 2 : 1.65}
                      aria-hidden="true"
                    />
                    {collapsed && badgeLabel ? (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2 -right-2.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 font-primary text-[10px] leading-none font-bold text-white ring-2 ring-navy-surface tabular-nums"
                      >
                        {badgeLabel}
                      </span>
                    ) : null}
                  </span>
                  {!collapsed ? (
                    <>
                      <span className="min-w-0 flex-1 truncate">
                        {item.label}
                      </span>
                      {badgeLabel ? (
                        <span
                          aria-label={`${badgeCount} รายการรอดำเนินการ`}
                          className="ml-auto flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-red-500 px-1.5 font-primary text-[11px] leading-none font-bold text-white tabular-nums"
                        >
                          {badgeLabel}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Quiet Bottom User Row */}
      <div
        className={cn(
          "border-t border-white/12 py-4",
          collapsed ? "px-2" : "px-4"
        )}
      >
        <div
          className={cn(
            "flex items-center",
            collapsed ? "flex-col gap-2.5" : "gap-2.5"
          )}
        >
          <Link
            href="/profile"
            onClick={onNavigate}
            title={collapsed ? `${user.fullName} (${roleTitle})` : undefined}
            aria-label={collapsed ? `จัดการโปรไฟล์ ${user.fullName}` : undefined}
            className={cn(
              "group flex min-w-0 items-center rounded-lg py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow",
              collapsed ? "justify-center" : "flex-1 gap-2.5"
            )}
          >
            <div
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-yellow font-primary text-sm font-bold text-black"
            >
              {avatarInitial}
            </div>
            {!collapsed ? (
              <div className="min-w-0 flex-1">
                <p className="truncate font-primary text-sm font-semibold text-white transition-colors group-hover:text-brand-yellow">
                  {user.fullName}
                </p>
                <p className="truncate font-secondary text-xs text-blue-100">
                  {roleTitle}
                </p>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            aria-label="ออกจากระบบ"
            title="ออกจากระบบ"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-blue-100 transition-colors duration-150 hover:bg-white/12 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow disabled:pointer-events-none disabled:opacity-50 lg:size-9"
          >
            {isLoggingOut ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" strokeWidth={1.65} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
