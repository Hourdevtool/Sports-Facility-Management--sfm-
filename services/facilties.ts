import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_facilties } from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import type { FacilityOptionDTO } from "@/types/account";
import type { ServiceResult } from "@/types/auth";

const FACILITY_OPTION_COLUMNS = {
  facility_id: tb_facilties.facility_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  status: tb_facilties.status,
  sfaff_id: tb_facilties.sfaff_id,
} as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// แปลงและตรวจรหัสตัวเลขจำนวนเต็มบวก (รองรับทั้ง number จาก JSON body และ string จาก URL params)
function parsePositiveIntId(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) return null;
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function toFacilityOptionDTO(row: {
  readonly facility_id: number;
  readonly facility_name: string;
  readonly sport_type: string;
  readonly status: boolean;
  readonly sfaff_id: string | null;
}): FacilityOptionDTO {
  return {
    id: row.facility_id,
    name: row.facility_name,
    sportType: row.sport_type,
    status: row.status ? "open" : "maintenance",
    assignedStaffId: row.sfaff_id ?? null,
  };
}

// ดึงรายการสนามทั้งหมดในรูปแบบ FacilityOptionDTO (ใช้ซ้ำได้ทั้งหน้าจัดการเจ้าหน้าที่และหน้าจัดการสนาม)
export async function listFacilityOptions(): Promise<
  ServiceResult<readonly FacilityOptionDTO[]>
> {
  const rows = await db
    .select(FACILITY_OPTION_COLUMNS)
    .from(tb_facilties)
    .orderBy(asc(tb_facilties.facility_id));

  return { ok: true, data: rows.map(toFacilityOptionDTO) };
}

// Logic กลางสำหรับผูกเจ้าหน้าที่ (role = "staff") กับสนามกีฬา — เรียกใช้ซ้ำได้จากทุกเส้น API
export async function assignStaffToFacility(
  facilityId: number,
  staffId: string
): Promise<ServiceResult<FacilityOptionDTO>> {
  const trimmedStaffId = staffId.trim();
  if (!trimmedStaffId) {
    return { ok: false, status: 400, message: "รหัสเจ้าหน้าที่ไม่ถูกต้อง" };
  }

  // ตรวจว่า staff มีอยู่จริง เป็น role = "staff" และยังไม่ถูกระงับ
  const [staff] = await db
    .select({
      user_id: tb_users.user_id,
      status: tb_users.status,
    })
    .from(tb_users)
    .where(and(eq(tb_users.user_id, trimmedStaffId), eq(tb_users.role, "staff")))
    .limit(1);

  if (!staff) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลเจ้าหน้าที่" };
  }

  if (!staff.status) {
    return {
      ok: false,
      status: 400,
      message: "ไม่สามารถมอบหมายสนามให้เจ้าหน้าที่ที่ถูกระงับการใช้งานได้",
    };
  }

  // ตรวจว่าสนามมีอยู่จริง
  const [facility] = await db
    .select(FACILITY_OPTION_COLUMNS)
    .from(tb_facilties)
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!facility) {
    return { ok: false, status: 404, message: "ไม่พบสนามกีฬาที่เลือก" };
  }

  await db
    .update(tb_facilties)
    .set({ sfaff_id: trimmedStaffId, update_at: new Date() })
    .where(eq(tb_facilties.facility_id, facilityId));

  return {
    ok: true,
    data: toFacilityOptionDTO({
      ...facility,
      sfaff_id: trimmedStaffId,
    }),
  };
}

export async function assignFacilityStaff(
  rawFacilityId: string,
  rawInput: unknown
): Promise<ServiceResult<FacilityOptionDTO>> {
  const facilityId = parsePositiveIntId(rawFacilityId);
  if (!facilityId) {
    return { ok: false, status: 400, message: "รหัสสนามไม่ถูกต้อง" };
  }

  if (!isPlainObject(rawInput) || typeof rawInput.staffId !== "string") {
    return { ok: false, status: 400, message: "กรุณาระบุรหัสเจ้าหน้าที่" };
  }

  return assignStaffToFacility(facilityId, rawInput.staffId);
}


