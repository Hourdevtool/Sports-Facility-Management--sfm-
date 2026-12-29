import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_facilties } from "@/db/schema/facilities";
import { tb_repairs } from "@/db/schema/report";
import type { ServiceResult } from "@/types/auth";
import type { CreatedRepairDTO, RepairSeverity } from "@/types/report";

const VALID_SEVERITIES: ReadonlySet<RepairSeverity> = new Set([
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// บันทึกเรื่องแจ้งปัญหา


export async function createRepairReport(
    reporterId:string|null,
    rawBody: unknown,
): Promise<ServiceResult<CreatedRepairDTO>> {

    if (!isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

//   กรณีที่ไม่ได้ล็อกอิน
  // กรณีไม่ได้ล็อกอิน ต้องยืนยันการส่งแบบไม่ระบุตัวตนก่อน
  if (reporterId === null && rawBody.confirmAnonymous !== true) {
    return {
      ok: false,
      status: 409,
      message:
        "ท่านส่งเรื่องแบบไม่ระบุตัวตน ระบบจะไม่สามารถแจ้งเตือนได้เมื่อเรื่องถูกดำเนินการเสร็จสิ้น",
    };
  }

   const facilityId =
    typeof rawBody.facilityId === "number" &&
    Number.isSafeInteger(rawBody.facilityId) &&
    rawBody.facilityId > 0
      ? rawBody.facilityId
      : null;

    if (!facilityId) {
    return { ok: false, status: 400, message: "กรุณาเลือกสถานที่สนามที่พบปัญหา" };
  }

  const title = typeof rawBody.title === "string" ? rawBody.title.trim() : "";
  const description =
    typeof rawBody.description === "string" ? rawBody.description.trim() : "";

   if (!title || title.length > 200) {
    return {
      ok: false,
      status: 400,
      message: "กรุณาระบุหัวข้อปัญหา (ไม่เกิน 200 ตัวอักษร)",
    };
  }

  if (!description) {
    return { ok: false, status: 400, message: "กรุณาระบุรายละเอียดปัญหา" };
  }

  const rawSeverity = rawBody.severityLevel;
  const severityLevel: RepairSeverity =
    typeof rawSeverity === "string" &&
    VALID_SEVERITIES.has(rawSeverity as RepairSeverity)
      ? (rawSeverity as RepairSeverity)
      : "MEDIUM";

  const imageUrl =
    typeof rawBody.imageUrl === "string" && rawBody.imageUrl.trim() !== ""
      ? rawBody.imageUrl.trim().slice(0, 500)
      : null;

  // ตรวจสอบว่ามี facility_id นี้ในฐานข้อมูลจริง
  const [facility] = await db
    .select({ facility_id: tb_facilties.facility_id })
    .from(tb_facilties)
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!facility) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลสนามที่เลือก" };
  }


   const [inserted] = await db
    .insert(tb_repairs)
    .values({
      reporter_id: reporterId, // ล็อกอิน = user_id จาก session, ไม่ล็อกอิน = null
      facility_id: facility.facility_id,
      title,
      description,
      severity_level: severityLevel,
      image_url: imageUrl,
      status: "REPORTED",
    })
    .$returningId();

     const repairId = inserted?.repair_id;
  if (!repairId) {
    return { ok: false, status: 500, message: "ไม่สามารถบันทึกข้อมูลได้" };
  }

  return {
    ok: true,
    data: {
      repair_id: repairId,
      facility_id: facility.facility_id,
      title,
      status: "REPORTED",
      is_anonymous: reporterId === null,
      created_at: new Date(),
    },
  };

}
