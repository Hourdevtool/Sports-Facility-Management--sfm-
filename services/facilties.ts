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

const GENERIC_FACILITY_ERROR =
  "ไม่สามารถดำเนินการได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

// มอบหมาย/เปลี่ยนเจ้าหน้าที่ผู้รับผิดชอบสนาม (body: { facilityId, staffId } หรือส่ง staffId มาจาก URL ก็ได้)
export async function assignStaffToFacility(
  rawInput: unknown,
  overrideStaffId?: string
): Promise<ServiceResult<FacilityOptionDTO>> {
  if (!isPlainObject(rawInput)) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const facilityId = parsePositiveIntId(rawInput.facilityId);
  const rawStaffId = overrideStaffId ?? rawInput.staffId;
  const staffId = typeof rawStaffId === "string" ? rawStaffId.trim() : "";

  if (!facilityId || !staffId) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const [staff] = await db
    .select({
      user_id: tb_users.user_id,
      status: tb_users.status,
    })
    .from(tb_users)
    .where(and(eq(tb_users.user_id, staffId), eq(tb_users.role, "staff")))
    .limit(1);

  if (!staff || !staff.status) {
    console.warn("[service/facilities][assign] invalid_or_suspended_staff", {
      staffId,
    });
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const [facility] = await db
    .select(FACILITY_OPTION_COLUMNS)
    .from(tb_facilties)
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!facility) {
    console.warn("[service/facilities][assign] facility_not_found", {
      facilityId,
    });
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  await db
    .update(tb_facilties)
    .set({ sfaff_id: staffId, update_at: new Date() })
    .where(eq(tb_facilties.facility_id, facilityId));

  return {
    ok: true,
    data: toFacilityOptionDTO({
      ...facility,
      sfaff_id: staffId,
    }),
  };
}
