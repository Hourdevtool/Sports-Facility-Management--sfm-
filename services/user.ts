import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_users } from "@/db/schema/users";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import type {
  ChangePasswordInput,
  ServiceResult,
  UpdateProfileInput,
  UserProfileDTO,
} from "@/types/auth";

const PHONE_REGEX = /^0[0-9]{8,9}$/;

function normalizePhoneNumber(value: string): string {
  // ตัดช่องว่างและขีดออกจากเบอร์โทรศัพท์
  return value.trim().replace(/[\s-]/g, "");
}

function parseUpdateProfileInput(
  raw: unknown
): { ok: true; data: UpdateProfileInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับแก้ไขโปรไฟล์
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.full_name !== "string" ||
    typeof obj.phone_number !== "string"
  ) {
    return { ok: false, message: "กรุณากรอกข้อมูลให้ครบถ้วน" };
  }

  const fullName = obj.full_name.trim();
  const phoneNumber = normalizePhoneNumber(obj.phone_number);

  if (fullName.length < 2 || fullName.length > 150) {
    return {
      ok: false,
      message: "ชื่อ - นามสกุลต้องมี 2–150 ตัวอักษร",
    };
  }

  if (!PHONE_REGEX.test(phoneNumber)) {
    return { ok: false, message: "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง" };
  }

  return { ok: true, data: { fullName, phoneNumber } };
}

function parseChangePasswordInput(
  raw: unknown
): { ok: true; data: ChangePasswordInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับเปลี่ยนรหัสผ่าน
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.current_password !== "string" ||
    typeof obj.new_password !== "string"
  ) {
    return { ok: false, message: "กรุณากรอกรหัสผ่านให้ครบถ้วน" };
  }

  const currentPassword = obj.current_password;
  const newPassword = obj.new_password;

  if (currentPassword.length === 0 || currentPassword.length > 72) {
    return { ok: false, message: "รหัสผ่านปัจจุบันไม่ถูกต้อง" };
  }

  if (newPassword.length < 8 ) {
    return { ok: false, message: "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร" };
  }


  if (currentPassword === newPassword) {
    return {
      ok: false,
      message: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน",
    };
  }

  return { ok: true, data: { currentPassword, newPassword } };
}

export async function getUserProfileById(
  userId: string
): Promise<ServiceResult<{ user: UserProfileDTO }>> {
  // ดึงข้อมูลโปรไฟล์ผู้ใช้งานตาม user_id พร้อมตรวจสถานะบัญชี
  const [user] = await db
    .select({
      user_id: tb_users.user_id,
      username: tb_users.username,
      full_name: tb_users.full_name,
      phone_number: tb_users.phone_number,
      role: tb_users.role,
      status: tb_users.status,
      created_at: tb_users.created_at,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, userId))
    .limit(1);

  if (!user) {
    return {
      ok: false,
      status: 401,
      message: "ไม่พบข้อมูลผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
    };
  }

  if (!user.status) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
    };
  }

  return {
    ok: true,
    data: {
      user: {
        user_id: user.user_id,
        username: user.username,
        full_name: user.full_name,
        phone_number: user.phone_number,
        role: user.role,
        status: user.status,
        created_at: user.created_at ? user.created_at.toISOString() : null,
      },
    },
  };
}

export async function updateUserProfile(
  userId: string,
  rawInput: unknown
): Promise<ServiceResult<{ user: UserProfileDTO }>> {
  // อัปเดตชื่อ-นามสกุลและเบอร์โทรศัพท์ของผู้ใช้งานโดยตรวจเบอร์ซ้ำก่อน
  const parsed = parseUpdateProfileInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const { fullName, phoneNumber } = parsed.data;

  const [duplicatePhone] = await db
    .select({ user_id: tb_users.user_id })
    .from(tb_users)
    .where(
      and(
        eq(tb_users.phone_number, phoneNumber),
        ne(tb_users.user_id, userId)
      )
    )
    .limit(1);

  if (duplicatePhone) {
    return {
      ok: false,
      status: 409,
      message: "เบอร์โทรศัพท์นี้ถูกใช้งานโดยบัญชีอื่นแล้ว",
    };
  }

  await db
    .update(tb_users)
    .set({
      full_name: fullName,
      phone_number: phoneNumber,
    })
    .where(eq(tb_users.user_id, userId));

  return getUserProfileById(userId);
}

export async function changeUserPassword(
  userId: string,
  rawInput: unknown
): Promise<ServiceResult<{ updated: true }>> {
  // ตรวจสอบรหัสผ่านเดิมและบันทึกการเปลี่ยนรหัสผ่านใหม่
  const parsed = parseChangePasswordInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const { currentPassword, newPassword } = parsed.data;

  const [user] = await db
    .select({
      user_id: tb_users.user_id,
      password: tb_users.password,
      status: tb_users.status,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, userId))
    .limit(1);

  if (!user) {
    return {
      ok: false,
      status: 401,
      message: "ไม่พบข้อมูลผู้ใช้งาน กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
    };
  }

  if (!user.status) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
    };
  }

  const isCurrentValid = await verifyPassword(currentPassword, user.password);
  if (!isCurrentValid) {
    return {
      ok: false,
      status: 400,
      message: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
    };
  }

  const hashedPassword = await hashPassword(newPassword);

  await db
    .update(tb_users)
    .set({ password: hashedPassword })
    .where(eq(tb_users.user_id, userId));

  return { ok: true, data: { updated: true } };
}
