import "server-only";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_facilties } from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import { hashPassword } from "@/lib/auth/password";
import type {
  AccountItemDTO,
  CreateAccountInput,
  ManagedAccountRole,
} from "@/types/account";
import type { ServiceResult } from "@/types/auth";

// ตัวแปรสำหรับเก็บ ค่าต่างๆ เช่นจำนวน csv username เบอร์
export const CSV_IMPORT_BATCH_SIZE = 150;
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const PHONE_REGEX = /^0[0-9]{8,9}$/;

function normalizePhone(raw: string): string {
  return raw.trim().replace(/[\s-]/g, "");
}

// รหัสผ่านเริ่มต้นอัตโนมัติ

function buildDefaultPassword(normalizedPhone: string): string {
  return normalizedPhone;
}

function toAccountDTO(row: {
  user_id: string;
  username: string;
  full_name: string;
  phone_number: string;
  status: boolean;
  role: string;
  created_at: Date | null;
}): AccountItemDTO {
  return {
    id: row.user_id,
    username: row.username,
    fullName: row.full_name,
    phoneNumber: row.phone_number,
    status: row.status ? "active" : "suspended",
    role: row.role === "coach" ? "coach" : "staff",
    createdAt: row.created_at
      ? row.created_at.toISOString()
      : new Date().toISOString(),
  };
}

function parseCreateAccount(
  raw: unknown,
): { ok: true; data: CreateAccountInput } | { ok: false; message: string } {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.fullName !== "string" ||
    typeof obj.phoneNumber !== "string" ||
    typeof obj.username !== "string"
  ) {
    return { ok: false, message: "กรุณากรอกข้อมูลให้ครบถ้วน" };
  }

  const fullName = obj.fullName.trim();
  const phoneNumber = normalizePhone(obj.phoneNumber);
  const username = obj.username.trim();

  if (fullName.length < 2 || fullName.length > 150) {
    return { ok: false, message: "ชื่อ-นามสกุลต้องมี 2–150 ตัวอักษร" };
  }
  if (!PHONE_REGEX.test(phoneNumber)) {
    return { ok: false, message: "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง" };
  }
  if (!USERNAME_REGEX.test(username)) {
    return { ok: false, message: "ชื่อผู้ใช้ไม่ถูกต้อง (3–50 ตัวอักษร)" };
  }

  return { ok: true, data: { fullName, phoneNumber, username } };
}

// ฟังก์ชันช่วยหั่น array เป็นชุดละ size รายการ
function chunkArray<T>(
  items: readonly T[],
  size: number,
): readonly (readonly T[])[] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

// ดึงรายชื่อ
export async function listAccountByRole(
  role: ManagedAccountRole,
  user_id: string,
): Promise<ServiceResult<readonly AccountItemDTO[]>> {
  const rows = await db
    .select({
      user_id: tb_users.user_id,
      username: tb_users.username,
      full_name: tb_users.full_name,
      phone_number: tb_users.phone_number,
      status: tb_users.status,
      role: tb_users.role,
      created_at: tb_users.created_at,
    })
    .from(tb_users)
    .where(and(eq(tb_users.role, role), ne(tb_users.user_id, user_id)))
    .orderBy(desc(tb_users.created_at));
  return { ok: true, data: rows.map(toAccountDTO) };
}

//  สร้างบัญชีเดี่ยว

export async function createAccountByRole(
  role: ManagedAccountRole,
  rawInput: unknown,
): Promise<ServiceResult<AccountItemDTO>> {
  const parsed = parseCreateAccount(rawInput);
  if (!parsed.ok) return { ok: false, status: 400, message: parsed.message };

  const { fullName, phoneNumber, username } = parsed.data;

  const [conflict] = await db
    .select({ user_id: tb_users.user_id })
    .from(tb_users)
    .where(
      or(
        eq(tb_users.username, username),
        eq(tb_users.phone_number, phoneNumber),
      ),
    )
    .limit(1);

  if (conflict) {
    return {
      ok: false,
      status: 409,
      message: "เกิดข้อผิดพลาดในระบบกรุณาลองอีกครั้งภายหลัง",
    };
  }

  const userId = crypto.randomUUID();
  const hashedPassword = await hashPassword(buildDefaultPassword(phoneNumber));
  const now = new Date();

  await db.insert(tb_users).values({
    user_id: userId,
    username,
    password: hashedPassword,
    full_name: fullName,
    phone_number: phoneNumber,
    status: true,
    role,
    created_at: now,
  });

  return {
    ok: true,
    data: toAccountDTO({
      user_id: userId,
      username,
      full_name: fullName,
      phone_number: phoneNumber,
      status: true,
      role,
      created_at: now,
    }),
  };
}

// นำเข้าแบบกลุ่ม
export async function importAccountsBatchByRole(
  role: ManagedAccountRole,
  rawInput: unknown,
): Promise<ServiceResult<readonly AccountItemDTO[]>> {
  if (
    typeof rawInput !== "object" ||
    rawInput === null ||
    Array.isArray(rawInput)
  ) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const rawRows = (rawInput as Record<string, unknown>).rows;
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { ok: false, status: 400, message: "ไม่พบรายการสำหรับนำเข้า" };
  }

  // 1. Validate และกันซ้ำภายในไฟล์ทั้งหมดก่อน (ไม่จำกัด 150 แถว)
  const validated: CreateAccountInput[] = [];
  const seenUsernames = new Set<string>();
  const seenPhones = new Set<string>();

  for (let i = 0; i < rawRows.length; i += 1) {
    const parsed = parseCreateAccount(rawRows[i]);
    if (!parsed.ok) {
      return {
        ok: false,
        status: 400,
        message: `แถวที่ ${i + 1}: ${parsed.message}`,
      };
    }
    const { username, phoneNumber } = parsed.data;
    if (
      seenUsernames.has(username.toLowerCase()) ||
      seenPhones.has(phoneNumber)
    ) {
      return {
        ok: false,
        status: 400,
        message: `แถวที่ ${i + 1}: พบชื่อผู้ใช้หรือเบอร์โทรซ้ำในไฟล์`,
      };
    }
    seenUsernames.add(username.toLowerCase());
    seenPhones.add(phoneNumber);
    validated.push(parsed.data);
  }

  // 2. เตรียมข้อมูลและ hash รหัสผ่านเริ่มต้น "นอก transaction"
  const now = new Date();
  const preparedRows = await Promise.all(
    validated.map(async (item) => ({
      user_id: crypto.randomUUID(),
      username: item.username,
      password: await hashPassword(buildDefaultPassword(item.phoneNumber)),
      full_name: item.fullName,
      phone_number: item.phoneNumber,
      status: true,
      role,
      created_at: now,
    })),
  );

  //   insert Transaction
  const chunks = chunkArray(preparedRows, CSV_IMPORT_BATCH_SIZE);
  const txResult = await db.transaction(async (tx) => {
    for (const chunk of chunks) {
      const usernames = chunk.map((r) => r.username);
      const phones = chunk.map((r) => r.phone_number);
      // เช็กซ้ำใน DB ทีละ 150 รายการ (กัน IN (...) ยาวเกิน)
      const existing = await tx
        .select({
          username: tb_users.username,
          phone_number: tb_users.phone_number,
        })
        .from(tb_users)
        .where(
          or(
            inArray(tb_users.username, usernames),
            inArray(tb_users.phone_number, phones),
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        return {
          ok: false as const,
          status: 409,
          message: "เกิดข้อผิดพลาดกรุณาลองอึกครั้งภายหลัง",
        };
      }

      await tx.insert(tb_users).values([...chunk]);
    }

    return {
      ok: true as const,
      data: preparedRows.map(toAccountDTO),
    };
  });
  return txResult;
}
