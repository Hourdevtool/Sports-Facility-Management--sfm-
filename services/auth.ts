import "server-only";
import { eq, or } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_users } from "@/db/schema/users";
import { verifyPassword } from "@/lib/auth/password";
import { signSession } from "@/lib/auth/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import type {
  AuthUserDTO,
  LoginInput,
  ServiceResult,
  UserRole,
  RegisterInput,
} from "@/types/auth";
import { hashPassword } from "@/lib/auth/password";

const DUMMY_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEeO7H0N8b1fV8R2P7F8c8cZ5c3q6lQ6wG.";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const PHONE_REGEX = /^0[0-9]{8,9}$/;
// ตรวจความถูกต้อง
function parseLoginInput(raw: unknown): LoginInput | null {
  // ตรวจสอบและแปลงข้อมูลสำหรับเข้าสู่ระบบ
  console.log(raw);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.identifier !== "string" || typeof obj.password !== "string") {
    return null;
  }

  const username = obj.identifier.trim();

  const password = obj.password;

  // bcryptjs ตัดที่ 72 bytes  CPU DoS
  if (
    !USERNAME_REGEX.test(username) ||
    password.length < 8 ||
    password.length > 72
  ) {
    return null;
  }

  return { username, password };
}

function parseRegisterInput(
  raw: unknown,
): { ok: true; data: RegisterInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสมัครสมาชิก
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const obj = raw as Record<string, unknown>;

  // check มีข้อมูลหรือไม่
  if (
    typeof obj.username !== "string" ||
    typeof obj.password !== "string" ||
    typeof obj.full_name !== "string" ||
    typeof obj.phone_number !== "string"
  ) {
    return { ok: false, message: "กรุณากรอกข้อมูลให้ครบถ้วน" };
  }

  const username = obj.username.trim();
  const password = obj.password;
  const fullName = obj.full_name.trim();
  const phoneNumber = obj.phone_number.trim();

  // ตรวจสอบความถูกต้องของข้อมูล
  if (!USERNAME_REGEX.test(username)) {
    return {
      ok: false,
      message: "ชื่อผู้ใช้ต้องยาว 3-50 ตัวอักษร (a-z, 0-9, ., _, -)",
    };
  }
  if (password.length < 8) {
    return { ok: false, message: "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร" };
  }

  if (!PHONE_REGEX.test(phoneNumber)) {
    return { ok: false, message: "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง" };
  }

  return { ok: true, data: { username, password, fullName, phoneNumber } };
}

// ฟังก์ชันหลักสำหรับล็อกอิน
export async function loginUser(
  rawInput: unknown,
  clientIp: string,
  allowedRoles?: readonly UserRole[],
): Promise<ServiceResult<{ token: string; user: AuthUserDTO }>> {
  // ตรวจสอบสิทธิ์และเข้าสู่ระบบพร้อมจำกัดความถี่ในการลองรหัสผ่าน
  // 1. ตรวจรูปแบบข้อมูล
  const input = parseLoginInput(rawInput);

  if (!input) {
    return {
      ok: false,
      status: 401,
      message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    };
  }

  // 2. จำกัดการเดารหัสต่อ username (5 ครั้ง / 15 นาที)
  const userKey = `login:user:${input.username.toLowerCase()}`;
  const userLimit = checkRateLimit(userKey, 5, 15 * 60_000);
  if (!userLimit.allowed) {
    return {
      ok: false,
      status: 429,
      message: "พยายามเข้าสู่ระบบผิดเกินกำหนด กรุณาลองใหม่ภายหลัง",
      retryAfterSeconds: userLimit.retryAfterSeconds,
    };
  }

  // 3. ค้นหาผู้ใช้ใน DB
  const [user] = await db
    .select({
      user_id: tb_users.user_id,
      username: tb_users.username,
      password: tb_users.password,
      full_name: tb_users.full_name,
      status: tb_users.status,
      role: tb_users.role,
    })
    .from(tb_users)
    .where(
      or(
        eq(tb_users.username, input.username),
        eq(tb_users.phone_number, input.username),
      ),
    )
    .limit(1);

  // 4. เช็ครหัสผ่าน
  const isPasswordValid = await verifyPassword(
    input.password,
    user ? user.password : DUMMY_HASH,
  );

  if (!user || !isPasswordValid) {
    console.warn("[service/auth] login_failed", {
      ip: clientIp,
      username: input.username,
    });
    return {
      ok: false,
      status: 401,
      message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    };
  }

  // 5. ตรวจสถานะบัญชี
  if (!user.status) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ไม่มีสิทธิ์เข้าใช้งานระบบส่วนนี้",
    };
  }

  // 6. สำเร็จ
  resetRateLimit(userKey);
  const token = await signSession({ sub: user.user_id, role: user.role });

  return {
    ok: true,
    data: {
      token,
      user: {
        user_id: user.user_id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
      },
    },
  };
}

// ฟังก์ชันสำหรับสมัครสมาชิก

export async function registerUser(
  rawInput: unknown,
): Promise<ServiceResult<{ token: string; user: AuthUserDTO }>> {
  // สมัครสมาชิกใหม่ เข้ารหัสรหัสผ่าน และออก session token
  // ตรวจความถูกต้องของข้อมูล
  const parsed = parseRegisterInput(rawInput);

  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const { username, password, fullName, phoneNumber } = parsed.data;

  // ตรวจข้อมูลซ้ำก่อน  insert
  const existing = await db
    // เลิอกข้อมูลที่จะดึง
    .select({
      username: tb_users.username,
      phone_number: tb_users.phone_number,
    })
    // เลือกตาราง
    .from(tb_users)
    // เงื่อนไขการดึงข้อมูล
    .where(
      or(
        eq(tb_users.username, username),
        eq(tb_users.phone_number, phoneNumber),
      ),
    )
    // เอามาแค่ตัวเดียว
    .limit(1);

  if (existing.length > 0) {
    const message = "พบข้อผิดพลาดกรุณาลองอึกครั้ง"
    return { ok: false, status: 409, message };
  }

  // เข้ารหัส
  const hashedPassword = await hashPassword(password);
  const userId = crypto.randomUUID();
  const role: UserRole = "user";

  // เอาข้อมูลเข้าฐานข้อมูล
  await db.insert(tb_users).values({
    user_id: userId,
    username,
    password: hashedPassword,
    full_name: fullName,
    phone_number: phoneNumber,
    status: true,
    role,
    created_at: new Date(),
  });

  const token = await signSession({ sub: userId, role });

  return {
    ok: true,
    data: {
      token,
      user: {
        user_id: userId,
        username,
        full_name: fullName,
        role,
      },
    },
  };
}
