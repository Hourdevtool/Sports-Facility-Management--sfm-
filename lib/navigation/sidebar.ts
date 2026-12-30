import type { UserRole } from "@/types/auth";

export type SidebarIconName =
  | "bar-chart"
  | "users"
  | "user-check"
  | "shield-check"
  | "settings"
  | "court"
  | "budget-approve"
  | "bell"
  | "qr-code"
  | "wrench"
  | "file-text"
  | "clipboard-list"
  | "target"
  | "calendar"
  | "home"
  | "flag";

export interface SidebarNavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly icon: SidebarIconName;
  readonly exact?: boolean;
}

export interface SidebarUserInfo {
  readonly fullName: string;
  readonly username: string;
  readonly role: UserRole;
}

export const SIDEBAR_ROLE_TITLES: Readonly<Record<UserRole, string>> = {
  admin: "คณะกรรมการบริหาร",
  staff: "เจ้าหน้าที่ดูแลสนาม",
  coach: "โค้ชผู้ฝึกสอน",
  user: "ผู้ใช้งานทั่วไป",
};

export const SIDEBAR_MENUS_BY_ROLE: Readonly<
  Record<UserRole, readonly SidebarNavItem[]>
> = {
  admin: [
    {
      id: "admin-overview",
      label: "ภาพรวม",
      href: "/admin",
      icon: "bar-chart",
      exact: true,
    },
    {
      id: "admin-staff",
      label: "จัดการเจ้าหน้าที่",
      href: "/admin/staff",
      icon: "users",
    },
    {
      id: "admin-coaches",
      label: "จัดการโค้ช",
      href: "/admin/coaches",
      icon: "user-check",
    },
    {
      id: "admin-committee",
      label: "จัดการคณะกรรมการ",
      href: "/admin/committee",
      icon: "shield-check",
    },
    {
      id: "admin-settings",
      label: "ตั้งค่า",
      href: "/admin/settings",
      icon: "settings",
    },
    {
      id: "admin-facilities",
      label: "จัดการสนาม",
      href: "/admin/facilities",
      icon: "court",
    },
    {
      id: "admin-budgets",
      label: "อนุมัติงบประมาณ",
      href: "/admin/budgets",
      icon: "budget-approve",
    },
    {
      id: "admin-announcements",
      label: "ประชาสัมพันธ์",
      href: "/announcements",
      icon: "bell",
    },
  ],
  staff: [
    {
      id: "staff-overview",
      label: "ภาพรวม",
      href: "/staff",
      icon: "bar-chart",
      exact: true,
    },
    {
      id: "staff-checkin",
      label: "เช็กอินสนาม",
      href: "/staff/checkin",
      icon: "qr-code",
    },
    {
      id: "staff-facilities",
      label: "จัดการสนาม",
      href: "/staff/facilities",
      icon: "court",
    },
    {
      id: "staff-maintenance",
      label: "แจ้งซ่อมบำรุง",
      href: "/staff/maintenance",
      icon: "wrench",
    },
    {
      id: "staff-budget-requests",
      label: "คำขอเบิกงบประมาณ",
      href: "/budget-requests",
      icon: "file-text",
    },
    {
      id: "staff-announcements",
      label: "ประชาสัมพันธ์",
      href: "/announcements",
      icon: "bell",
    },
  ],
  coach: [
    {
      id: "coach-overview",
      label: "ภาพรวม",
      href: "/coach",
      icon: "bar-chart",
      exact: true,
    },
    {
      id: "coach-athletes",
      label: "รายชื่อนักกีฬา",
      href: "/coach/athletes",
      icon: "users",
    },
    {
      id: "coach-training",
      label: "บันทึกการซ้อม",
      href: "/coach/training",
      icon: "clipboard-list",
    },
    {
      id: "coach-evaluations",
      label: "ประเมินและคัดตัว",
      href: "/coach/evaluations",
      icon: "target",
    },
    {
      id: "coach-schedule",
      label: "ตารางสนาม",
      href: "/coach/schedule",
      icon: "calendar",
    },
    {
      id: "coach-budget-requests",
      label: "คำขอเบิกงบประมาณ",
      href: "/budget-requests",
      icon: "file-text",
    },
    {
      id: "coach-announcements",
      label: "ประชาสัมพันธ์",
      href: "/announcements",
      icon: "bell",
    },
  ],
  user: [
    {
      id: "user-home",
      label: "หน้าหลัก",
      href: "/",
      icon: "home",
      exact: true,
    },
    {
      id: "user-booking",
      label: "จองสนาม",
      href: "/booking",
      icon: "calendar",
    },
    {
      id: "user-report",
      label: "แจ้งปัญหา",
      href: "/reportproplem",
      icon: "flag",
    },
    {
      id: "user-news",
      label: "ประชาสัมพันธ์",
      href: "/news",
      icon: "bell",
    },
  ],
};

export function getSidebarMenusByRole(
  role: UserRole
): readonly SidebarNavItem[] {
  // คืนค่ารายการเมนูแถบข้างตามบทบาทผู้ใช้
  return SIDEBAR_MENUS_BY_ROLE[role];
}

export function getSidebarRoleTitle(role: UserRole): string {
  // คืนค่าชื่อตำแหน่งภาษาไทยสำหรับแสดงในแถบข้าง
  return SIDEBAR_ROLE_TITLES[role];
}

export function isSidebarItemActive(
  pathname: string,
  item: SidebarNavItem
): boolean {
  // ตรวจว่าเมนูแถบข้างรายการนี้ตรงกับหน้าที่กำลังเปิดอยู่หรือไม่
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getThaiInitial(fullName: string): string {
  // ดึงตัวอักษรแรกของชื่อเต็มสำหรับแสดงในอวตารเริ่มต้น
  const trimmed = fullName.trim();
  if (!trimmed) return "ผ";
  return Array.from(trimmed)[0] ?? "ผ";
}
