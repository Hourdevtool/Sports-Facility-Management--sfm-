import { NextResponse, type NextRequest } from "next/server";
import {
  canAccessRoute,
  findRouteRule,
  getDefaultRouteByRole,
  isGuestOnlyPath,
  isSharedAuthenticatedPath,
} from "@/lib/auth/access";
import {
  clearSessionCookie,
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

export async function proxy(req: NextRequest): Promise<NextResponse> {
  const { pathname, search } = req.nextUrl;
  const isGuestPage = isGuestOnlyPath(pathname);
  const rule = isGuestPage ? null : findRouteRule(pathname);
  const hasCookie = Boolean(req.cookies.get(SESSION_COOKIE_NAME)?.value);

  // หน้า public ที่ไม่มี cookie ปล่อยผ่านทันทีโดยไม่ตรวจ JWT
  if (!isGuestPage && !rule && !hasCookie) {
    return NextResponse.next();
  }

  const session = hasCookie ? await getSessionFromRequest(req) : null;
  const isStaleCookie = hasCookie && session === null;

  // 1. หน้าสำหรับคนที่ยังไม่ล็อกอิน (/login, /register)
  if (isGuestPage) {
    if (session) {
      const target = getDefaultRouteByRole(session.role);
      return NextResponse.redirect(new URL(target, req.url));
    }
    const res = NextResponse.next();
    if (isStaleCookie) clearSessionCookie(res);
    return res;
  }

  // 2. หน้าหลังบ้านที่จำกัดสิทธิ์ (/admin, /staff, /coach)
  if (rule) {
    if (!session) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      const res = NextResponse.redirect(loginUrl);
      if (isStaleCookie) clearSessionCookie(res);
      return res;
    }

    if (!canAccessRoute(session.role, rule)) {
      const fallback = getDefaultRouteByRole(session.role);
      const safeTarget = fallback === pathname ? "/" : fallback;
      return NextResponse.redirect(new URL(safeTarget, req.url));
    }

    return NextResponse.next();
  }

  // 3. หน้าสาธารณะ: role ที่ไม่ใช่ user ห้ามเข้า (ยกเว้นหน้ากลางอย่าง /profile)
  if (
    session &&
    session.role !== "user" &&
    !isSharedAuthenticatedPath(pathname)
  ) {
    const target = getDefaultRouteByRole(session.role);
    return NextResponse.redirect(new URL(target, req.url));
  }

  const res = NextResponse.next();
  if (isStaleCookie) clearSessionCookie(res);
  return res;
}

// รัน proxy ตลอดเฉพาะหน้า auth/หลังบ้าน ส่วนหน้าสาธารณะรันเฉพาะเมื่อมี cookie sfm_session
export const config = {
  matcher: [
    "/login",
    "/register",
    "/admin/:path*",
    "/staff/:path*",
    "/coach/:path*",
    {
      source:
        "/((?!api|_next/static|_next/image|favicon\\.ico|icon\\.svg|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|glb|woff2|css|js)$).*)",
      has: [{ type: "cookie", key: "sfm_session" }],
    },
  ],
};