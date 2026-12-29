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

const NOT_FOUND_REWRITE_PATH = "/__not-found";

function rewriteToNotFound(
  req: NextRequest,
  clearStaleCookie: boolean,
): NextResponse {
  // แสดงหน้า 404 แทนเส้นทางที่ไม่มีสิทธิ์ และล้าง session cookie หากหมดอายุ
  const res = NextResponse.rewrite(new URL(NOT_FOUND_REWRITE_PATH, req.url), {
    status: 404,
  });
  if (clearStaleCookie) clearSessionCookie(res);
  return res;
}

export async function proxy(req: NextRequest): Promise<NextResponse> {
  // ตรวจสอบ session และสิทธิ์การเข้าถึงแต่ละเส้นทางก่อนส่งต่อ request
  const { pathname } = req.nextUrl;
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

  // 2. หน้าหลังบ้านที่จำกัดสิทธิ์ (/admin, /staff, /coach, /announcements)
  // ทั้งกรณีไม่ล็อกอินและไม่มีสิทธิ์ ให้แสดงหน้า 404 เพื่อไม่เปิดเผยการมีอยู่ของ route
  if (rule) {
    if (!session || !canAccessRoute(session.role, rule)) {
      return rewriteToNotFound(req, isStaleCookie);
    }

    return NextResponse.next();
  }

  // 3. หน้าหลักสาธารณะ (/): role ที่ไม่ใช่ user ให้กลับไปยังหน้าหลักของ role ตัวเอง
  if (
    session &&
    session.role !== "user" &&
    pathname === "/" &&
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
    "/announcements/:path*",
    {
      source:
        "/((?!api|_next/static|_next/image|favicon\\.ico|icon\\.svg|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|glb|woff2|css|js)$).*)",
      has: [{ type: "cookie", key: "sfm_session" }],
    },
  ],
};