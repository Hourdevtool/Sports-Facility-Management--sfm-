import "server-only";
import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_facilties } from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import { hashPassword } from "@/lib/auth/password";
import {
  COMMITTEE_POSITIONS,
  type AccountItemDTO,
  type AccountStatus,
  type CommitteePosition,
  type CreateAccountInput,
  type ManagedAccountRole,
} from "@/types/account";
import type { ServiceResult } from "@/types/auth";

export const CSV_IMPORT_BATCH_SIZE = 150;

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const PHONE_REGEX = /^0[0-9]{8,9}$/;
const MANAGED_ROLES: ReadonlySet<string> = new Set<ManagedAccountRole>([
  "coach",
  "staff",
  "admin",
]);
const ALLOWED_COMMITTEE_POSITIONS: ReadonlySet<string> = new Set<string>(
  COMMITTEE_POSITIONS
);

const GENERIC_INPUT_ERROR =
  "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";
const GENERIC_SAVE_ERROR =
  "ไม่สามารถบันทึกข้อมูลได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";

class AccountConflictError extends Error {
  constructor() {
    // สร้าง error สำหรับกรณีพบข้อมูลบัญชีซ้ำ
    super("account_conflict");
  }
}

export function parseManagedRole(raw: unknown): ManagedAccountRole | null {
  // ตรวจสอบและแปลงค่าบทบาทที่อนุญาตให้จัดการได้
  return typeof raw === "string" && MANAGED_ROLES.has(raw)
    ? (raw as ManagedAccountRole)
    : null;
}

export function parseCommitteePosition(raw: unknown): CommitteePosition | null {
  // ตรวจสอบและแปลงตำแหน่งคณะกรรมการให้ตรงกับรายการที่กำหนด
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return ALLOWED_COMMITTEE_POSITIONS.has(trimmed)
    ? (trimmed as CommitteePosition)
    : null;
}

function normalizePhone(raw: string): string {
  // ตัดช่องว่างและขีดออกจากเบอร์โทรศัพท์
  return raw.trim().replace(/[\s-]/g, "");
}

// รหัสผ่านเริ่มต้นอัตโนมัติ (เบอร์โทรศัพท์ที่ตัดขีดแล้ว)
function buildDefaultPassword(normalizedPhone: string): string {
  // คืนค่ารหัสผ่านเริ่มต้นจากเบอร์โทรศัพท์ที่จัดรูปแบบแล้ว
  return normalizedPhone;
}

function toAccountDTO(row: {
  readonly user_id: string;
  readonly username: string;
  readonly full_name: string;
  readonly phone_number: string;
  readonly status: boolean;
  readonly role: string;
  readonly committee_position: string | null;
  readonly created_at: Date | null;
}): AccountItemDTO {
  // แปลงข้อมูลแถวจากฐานข้อมูลให้อยู่ในรูป AccountItemDTO
  const mappedRole: ManagedAccountRole =
    row.role === "admin"
      ? "admin"
      : row.role === "coach"
        ? "coach"
        : "staff";

  return {
    id: row.user_id,
    username: row.username,
    fullName: row.full_name,
    phoneNumber: row.phone_number,
    status: row.status ? "active" : "suspended",
    role: mappedRole,
    committeePosition: parseCommitteePosition(row.committee_position),
    createdAt: row.created_at
      ? row.created_at.toISOString()
      : new Date().toISOString(),
  };
}

function parseCreateAccount(
  raw: unknown,
  role: ManagedAccountRole
): { ok: true; data: CreateAccountInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับสร้างบัญชีใหม่
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: GENERIC_INPUT_ERROR };
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.fullName !== "string" ||
    typeof obj.phoneNumber !== "string" ||
    typeof obj.username !== "string"
  ) {
    return { ok: false, message: GENERIC_INPUT_ERROR };
  }

  const fullName = obj.fullName.trim();
  const phoneNumber = normalizePhone(obj.phoneNumber);
  const username = obj.username.trim();

  if (
    fullName.length < 2 ||
    fullName.length > 150 ||
    !PHONE_REGEX.test(phoneNumber) ||
    !USERNAME_REGEX.test(username)
  ) {
    return { ok: false, message: GENERIC_INPUT_ERROR };
  }

  if (role === "admin") {
    const committeePosition = parseCommitteePosition(obj.committeePosition);
    if (!committeePosition) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    return {
      ok: true,
      data: { fullName, phoneNumber, username, committeePosition },
    };
  }

  return { ok: true, data: { fullName, phoneNumber, username } };
}

function chunkArray<T>(
  items: readonly T[],
  size: number
): readonly (readonly T[])[] {
  // แบ่งอาร์เรย์ออกเป็นชุดย่อยตามขนาดที่กำหนด
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

// ดึงรายชื่อบัญชีตาม role ทั้งหมด
export async function listAccountByRole(
  role: ManagedAccountRole
): Promise<ServiceResult<readonly AccountItemDTO[]>> {
  // ดึงรายชื่อบัญชีทั้งหมดตามบทบาทที่ระบุ
  const rows = await db
    .select({
      user_id: tb_users.user_id,
      username: tb_users.username,
      full_name: tb_users.full_name,
      phone_number: tb_users.phone_number,
      status: tb_users.status,
      role: tb_users.role,
      committee_position: tb_users.committee_position,
      created_at: tb_users.created_at,
    })
    .from(tb_users)
    .where(eq(tb_users.role, role))
    .orderBy(desc(tb_users.created_at));

  return { ok: true, data: rows.map(toAccountDTO) };
}

// สร้างบัญชีเดี่ยว (ใช้รหัสผ่านเริ่มต้นอัตโนมัติ)
export async function createAccountByRole(
  role: ManagedAccountRole,
  rawInput: unknown
): Promise<ServiceResult<AccountItemDTO>> {
  // สร้างบัญชีใหม่ตามบทบาทพร้อมตั้งรหัสผ่านเริ่มต้น
  const parsed = parseCreateAccount(rawInput, role);
  if (!parsed.ok) return { ok: false, status: 400, message: parsed.message };

  const { fullName, phoneNumber, username, committeePosition } = parsed.data;

  const [conflict] = await db
    .select({ user_id: tb_users.user_id })
    .from(tb_users)
    .where(
      or(
        eq(tb_users.username, username),
        eq(tb_users.phone_number, phoneNumber)
      )
    )
    .limit(1);

  if (conflict) {
    console.warn("[service/account][create] duplicate_conflict", {
      role,
      username,
    });
    return {
      ok: false,
      status: 409,
      message: GENERIC_SAVE_ERROR,
    };
  }

  const userId = crypto.randomUUID();
  const hashedPassword = await hashPassword(buildDefaultPassword(phoneNumber));
  const now = new Date();
  const positionValue = role === "admin" ? (committeePosition ?? null) : null;

  await db.insert(tb_users).values({
    user_id: userId,
    username,
    password: hashedPassword,
    full_name: fullName,
    phone_number: phoneNumber,
    status: true,
    role,
    committee_position: positionValue,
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
      committee_position: positionValue,
      created_at: now,
    }),
  };
}

// นำเข้าแบบกลุ่ม CSV: รับกี่แถวก็ได้ แล้วหั่นนำเข้าทีละ 150 รายการใน Transaction เดียว (rollback ทั้งหมดถ้าเจอซ้ำ)
export async function importAccountsBatchByRole(
  role: ManagedAccountRole,
  rawInput: unknown
): Promise<ServiceResult<readonly AccountItemDTO[]>> {
  // นำเข้าบัญชีจำนวนมากจากไฟล์ CSV แบบแบ่งชุดใน transaction เดียว
  if (
    typeof rawInput !== "object" ||
    rawInput === null ||
    Array.isArray(rawInput)
  ) {
    return { ok: false, status: 400, message: GENERIC_INPUT_ERROR };
  }

  const rawRows = (rawInput as Record<string, unknown>).rows;
  if (!Array.isArray(rawRows) || rawRows.length === 0) {
    return { ok: false, status: 400, message: GENERIC_INPUT_ERROR };
  }

  const validated: CreateAccountInput[] = [];
  const seenUsernames = new Set<string>();
  const seenPhones = new Set<string>();

  for (let i = 0; i < rawRows.length; i += 1) {
    const parsed = parseCreateAccount(rawRows[i], role);
    if (!parsed.ok) {
      return {
        ok: false,
        status: 400,
        message: GENERIC_INPUT_ERROR,
      };
    }
    const { username, phoneNumber } = parsed.data;
    if (
      seenUsernames.has(username.toLowerCase()) ||
      seenPhones.has(phoneNumber)
    ) {
      console.warn("[service/account][import] duplicate_in_file", {
        role,
        row: i + 1,
      });
      return {
        ok: false,
        status: 400,
        message: GENERIC_SAVE_ERROR,
      };
    }
    seenUsernames.add(username.toLowerCase());
    seenPhones.add(phoneNumber);
    validated.push(parsed.data);
  }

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
      committee_position:
        role === "admin" ? (item.committeePosition ?? null) : null,
      created_at: now,
    }))
  );

  const chunks = chunkArray(preparedRows, CSV_IMPORT_BATCH_SIZE);

  try {
    const created = await db.transaction(async (tx) => {
      // ตรวจสอบข้อมูลซ้ำและบันทึกบัญชีทีละชุดใน transaction
      for (const chunk of chunks) {
        const usernames = chunk.map((r) => r.username);
        const phones = chunk.map((r) => r.phone_number);

        const existing = await tx
          .select({
            user_id: tb_users.user_id,
          })
          .from(tb_users)
          .where(
            or(
              inArray(tb_users.username, usernames),
              inArray(tb_users.phone_number, phones)
            )
          )
          .limit(1);

        if (existing.length > 0) {
          throw new AccountConflictError();
        }

        await tx.insert(tb_users).values([...chunk]);
      }

      return preparedRows.map(toAccountDTO);
    });

    return { ok: true, data: created };
  } catch (error: unknown) {
    if (error instanceof AccountConflictError) {
      console.warn("[service/account][import] duplicate_in_db", {
        role,
        totalRows: preparedRows.length,
      });
      return {
        ok: false,
        status: 409,
        message: GENERIC_SAVE_ERROR,
      };
    }
    throw error;
  }
}

interface ParsedAccountPatch {
  readonly fullName?: string;
  readonly phoneNumber?: string;
  readonly username?: string;
  readonly committeePosition?: CommitteePosition;
  readonly newPassword?: string;
  readonly status?: AccountStatus;
}

function parseAccountPatchInput(
  raw: unknown
): { ok: true; data: ParsedAccountPatch } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับแก้ไขบัญชี
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: GENERIC_INPUT_ERROR };
  }

  const obj = raw as Record<string, unknown>;
  const hasFullName = obj.fullName !== undefined;
  const hasPhone = obj.phoneNumber !== undefined;
  const hasUsername = obj.username !== undefined;
  const hasCommitteePosition = obj.committeePosition !== undefined;
  const hasNewPassword =
    obj.newPassword !== undefined && obj.newPassword !== "";
  const hasStatus = obj.status !== undefined;

  if (
    !hasFullName &&
    !hasPhone &&
    !hasUsername &&
    !hasCommitteePosition &&
    !hasNewPassword &&
    !hasStatus
  ) {
    return { ok: false, message: GENERIC_INPUT_ERROR };
  }

  let fullName: string | undefined;
  if (hasFullName) {
    if (typeof obj.fullName !== "string") {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    const trimmed = obj.fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 150) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    fullName = trimmed;
  }

  let phoneNumber: string | undefined;
  if (hasPhone) {
    if (typeof obj.phoneNumber !== "string") {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    const normalized = normalizePhone(obj.phoneNumber);
    if (!PHONE_REGEX.test(normalized)) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    phoneNumber = normalized;
  }

  let username: string | undefined;
  if (hasUsername) {
    if (typeof obj.username !== "string") {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    const trimmed = obj.username.trim();
    if (!USERNAME_REGEX.test(trimmed)) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    username = trimmed;
  }

  let committeePosition: CommitteePosition | undefined;
  if (hasCommitteePosition) {
    const parsedPos = parseCommitteePosition(obj.committeePosition);
    if (!parsedPos) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    committeePosition = parsedPos;
  }

  let newPassword: string | undefined;
  if (hasNewPassword) {
    if (
      typeof obj.newPassword !== "string" ||
      obj.newPassword.length < 8 ||
      obj.newPassword.length > 72
    ) {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    newPassword = obj.newPassword;
  }

  let status: AccountStatus | undefined;
  if (hasStatus) {
    if (obj.status !== "active" && obj.status !== "suspended") {
      return { ok: false, message: GENERIC_INPUT_ERROR };
    }
    status = obj.status;
  }

  return {
    ok: true,
    data: {
      fullName,
      phoneNumber,
      username,
      committeePosition,
      newPassword,
      status,
    },
  };
}

// อัปเดตข้อมูลบัญชี / ตำแหน่งคณะกรรมการ / รหัสผ่าน / สลับสถานะ active-suspended
export async function updateManagedAccount(
  accountId: string,
  rawInput: unknown,
  actorUserId?: string
): Promise<ServiceResult<AccountItemDTO>> {
  // อัปเดตข้อมูลบัญชี รหัสผ่าน ตำแหน่ง หรือสถานะการใช้งาน
  const trimmedId = accountId.trim();
  if (!trimmedId) {
    return { ok: false, status: 400, message: GENERIC_INPUT_ERROR };
  }

  const parsed = parseAccountPatchInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  // ป้องกันการระงับสิทธิ์บัญชีที่กำลังใช้งานอยู่
  if (
    actorUserId &&
    trimmedId === actorUserId &&
    parsed.data.status === "suspended"
  ) {
    return {
      ok: false,
      status: 400,
      message: "ไม่สามารถระงับสิทธิ์บัญชีที่กำลังใช้งานอยู่ได้",
    };
  }

  const [existing] = await db
    .select({
      user_id: tb_users.user_id,
      username: tb_users.username,
      full_name: tb_users.full_name,
      phone_number: tb_users.phone_number,
      status: tb_users.status,
      role: tb_users.role,
      committee_position: tb_users.committee_position,
      created_at: tb_users.created_at,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, trimmedId))
    .limit(1);

  if (!existing || !MANAGED_ROLES.has(existing.role)) {
    return { ok: false, status: 404, message: GENERIC_SAVE_ERROR };
  }

  // หากกำลังระงับสิทธิ์เจ้าหน้าที่ที่ยังดูแลสนามอยู่ ให้แจ้งเตือนให้เปลี่ยนผู้ดูแลสนามก่อน
  if (existing.role === "staff" && parsed.data.status === "suspended") {
    const [assignedFacility] = await db
      .select({
        facility_id: tb_facilties.facility_id,
        facility_name: tb_facilties.facility_name,
      })
      .from(tb_facilties)
      .where(eq(tb_facilties.sfaff_id, trimmedId))
      .limit(1);

    if (assignedFacility) {
      return {
        ok: false,
        status: 409,
        message: `ไม่สามารถระงับสิทธิ์ได้ เนื่องจากเจ้าหน้าที่ยังดูแลสนาม "${assignedFacility.facility_name}" อยู่ กรุณาเปลี่ยนผู้ดูแลสนามเป็นเจ้าหน้าที่คนอื่นก่อน`,
      };
    }
  }

  const nextFullName = parsed.data.fullName ?? existing.full_name;
  const nextPhone = parsed.data.phoneNumber ?? existing.phone_number;
  const nextUsername = parsed.data.username ?? existing.username;
  const nextStatus =
    parsed.data.status !== undefined
      ? parsed.data.status === "active"
      : existing.status;
  const nextCommitteePosition =
    existing.role === "admin"
      ? (parsed.data.committeePosition ?? existing.committee_position)
      : existing.committee_position;

  if (nextUsername !== existing.username || nextPhone !== existing.phone_number) {
    const [conflict] = await db
      .select({ user_id: tb_users.user_id })
      .from(tb_users)
      .where(
        and(
          ne(tb_users.user_id, trimmedId),
          or(
            eq(tb_users.username, nextUsername),
            eq(tb_users.phone_number, nextPhone)
          )
        )
      )
      .limit(1);

    if (conflict) {
      console.warn("[service/account][update] duplicate_conflict", {
        accountId: trimmedId,
      });
      return { ok: false, status: 409, message: GENERIC_SAVE_ERROR };
    }
  }

  const updatePayload: {
    full_name: string;
    phone_number: string;
    username: string;
    status: boolean;
    committee_position: string | null;
    password?: string;
  } = {
    full_name: nextFullName,
    phone_number: nextPhone,
    username: nextUsername,
    status: nextStatus,
    committee_position: nextCommitteePosition,
  };

  if (parsed.data.newPassword) {
    updatePayload.password = await hashPassword(parsed.data.newPassword);
  }

  await db
    .update(tb_users)
    .set(updatePayload)
    .where(eq(tb_users.user_id, trimmedId));

  return {
    ok: true,
    data: toAccountDTO({
      user_id: existing.user_id,
      username: nextUsername,
      full_name: nextFullName,
      phone_number: nextPhone,
      status: nextStatus,
      role: existing.role,
      committee_position: nextCommitteePosition,
      created_at: existing.created_at,
    }),
  };
}
