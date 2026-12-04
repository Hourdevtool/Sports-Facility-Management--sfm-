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

// เส้นทางหลังบ้านที่ต้องล็อกอินและตรวจ role (หน้าใต้ app/(public) ปล่อยผ่านได้ทั้งหมด)
export const PROTECTED_ROUTE_RULES: readonly RouteRule[] = [
  { prefix: "/admin", allowedRoles: ["admin"] },
  { prefix: "/staff", allowedRoles: ["staff", "admin"] },
  { prefix: "/coach", allowedRoles: ["coach", "admin"] },
];

// ตรวจสอบ path แบบตรงตัวหรือเป็น subpath (กัน /admin แมตช์กับ /administrator)
export function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// เช็กว่าเป็นหน้าสำหรับคนที่ยังไม่ล็อกอินหรือไม่
export function isGuestOnlyPath(pathname: string): boolean {
  return GUEST_ONLY_PATHS.some((prefix) => matchesPrefix(pathname, prefix));
}

// เช็กว่าเป็นหน้ากลางที่ทุก role ที่ล็อกอินแล้วเข้าได้ (เช่น /profile)
export function isSharedAuthenticatedPath(pathname: string): boolean {
  return SHARED_AUTHENTICATED_PATHS.some((prefix) =>
    matchesPrefix(pathname, prefix),
  );
}

// หา rule ของเส้นทางที่ต้องตรวจสิทธิ์
export function findRouteRule(pathname: string): RouteRule | null {
  return (
    PROTECTED_ROUTE_RULES.find((rule) =>
      matchesPrefix(pathname, rule.prefix),
    ) ?? null
  );
}

export function canAccessRoute(role: UserRole, rule: RouteRule): boolean {
  return rule.allowedRoles.includes(role);
}

export function getDefaultRouteByRole(role: UserRole): string {
  return ROLE_HOME_PATHS[role];
}

// ตรวจปลายทางหลังล็อกอินฝั่ง server: กัน open-redirect และเช็กสิทธิ์ตาม role ในรอบเดียว
export function resolvePostLoginRedirect(
  role: UserRole,
  nextPath: unknown,
): string {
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
