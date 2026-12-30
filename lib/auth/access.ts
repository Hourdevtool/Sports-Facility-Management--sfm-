import type { UserRole } from "@/types/auth";

export interface RouteRule {
  readonly prefix: string;
  readonly allowedRoles: readonly UserRole[];
}

export const GUEST_ONLY_PATHS: readonly string[] = ["/login", "/register"];

// หน้าใต้ (public) ที่อนุญาตให้ทุก role ที่ล็อกอินแล้วเข้าได้
export const SHARED_AUTHENTICATED_PATHS: readonly string[] = ["/profile"];

export const ROLE_HOME_PATHS: Readonly<Record<UserRole, string>> = {
  user: "/",
  coach: "/coach",
  staff: "/staff",
  admin: "/admin",
};

export const ANNOUNCEMENT_ALLOWED_ROLES: readonly UserRole[] = [
  "admin",
  "staff",
  "coach",
];

export const BUDGET_REQUEST_ALLOWED_ROLES: readonly UserRole[] = [
  "admin",
  "staff",
  "coach",
];

// เส้นทางหลังบ้านที่ต้องล็อกอินและตรวจ role (หน้าใต้ app/(public) ปล่อยผ่านได้ทั้งหมด)
export const PROTECTED_ROUTE_RULES: readonly RouteRule[] = [
  { prefix: "/admin", allowedRoles: ["admin"] },
  { prefix: "/staff", allowedRoles: ["staff", "admin"] },
  { prefix: "/coach", allowedRoles: ["coach", "admin"] },
  { prefix: "/announcements", allowedRoles: ANNOUNCEMENT_ALLOWED_ROLES },
  { prefix: "/budget-requests", allowedRoles: BUDGET_REQUEST_ALLOWED_ROLES },
];

// ตรวจสอบ path แบบตรงตัวหรือเป็น subpath (กัน /admin แมตช์กับ /administrator)
export function matchesPrefix(pathname: string, prefix: string): boolean {
  // ตรวจว่า path ตรงกับ prefix หรือเป็น path ย่อยใต้ prefix นั้น
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// เช็กว่าเป็นหน้าสำหรับคนที่ยังไม่ล็อกอินหรือไม่
export function isGuestOnlyPath(pathname: string): boolean {
  // ตรวจว่าเป็นเส้นทางสำหรับผู้ที่ยังไม่เข้าสู่ระบบหรือไม่
  return GUEST_ONLY_PATHS.some((prefix) => matchesPrefix(pathname, prefix));
}

// เช็กว่าเป็นหน้ากลางที่ทุก role ที่ล็อกอินแล้วเข้าได้ (เช่น /profile)
export function isSharedAuthenticatedPath(pathname: string): boolean {
  // ตรวจว่าเป็นหน้ากลางที่ทุกบทบาทซึ่งล็อกอินแล้วเข้าถึงได้
  return SHARED_AUTHENTICATED_PATHS.some((prefix) =>
    matchesPrefix(pathname, prefix),
  );
}

// หา rule ของเส้นทางที่ต้องตรวจสิทธิ์
export function findRouteRule(pathname: string): RouteRule | null {
  // ค้นหากฎการเข้าถึงเส้นทางที่ตรงกับ pathname
  return (
    PROTECTED_ROUTE_RULES.find((rule) =>
      matchesPrefix(pathname, rule.prefix),
    ) ?? null
  );
}

export function canAccessRoute(role: UserRole, rule: RouteRule): boolean {
  // ตรวจว่าบทบาทผู้ใช้ได้รับอนุญาตในกฎเส้นทางนี้หรือไม่
  return rule.allowedRoles.includes(role);
}

export function getDefaultRouteByRole(role: UserRole): string {
  // คืนค่าเส้นทางหน้าแรกเริ่มต้นตามบทบาทผู้ใช้
  return ROLE_HOME_PATHS[role];
}

// ตรวจปลายทางหลังล็อกอินฝั่ง server: กัน open-redirect และเช็กสิทธิ์ตาม role ในรอบเดียว
export function resolvePostLoginRedirect(
  role: UserRole,
  nextPath: unknown,
): string {
  // ตรวจสอบและคำนวณปลายทางที่ปลอดภัยสำหรับพาผู้ใช้ไปหลังล็อกอิน
  const fallback = getDefaultRouteByRole(role);
  if (
    typeof nextPath !== "string" ||
    !nextPath.startsWith("/") ||
    nextPath.startsWith("//") ||
    nextPath.includes("\\")
  ) {
    return fallback;
  }

  const pathname = nextPath.split("?")[0] ?? "/";
  if (isGuestOnlyPath(pathname)) return fallback;
  if (isSharedAuthenticatedPath(pathname)) return nextPath;

  const rule = findRouteRule(pathname);
  if (rule) {
    return canAccessRoute(role, rule) ? nextPath : fallback;
  }

  // role ที่ไม่ใช่ user ไม่ให้กลับเข้าหน้าสาธารณะ
  return role === "user" ? nextPath : fallback;
}
