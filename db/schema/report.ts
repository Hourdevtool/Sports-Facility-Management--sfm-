import {
  mysqlTable,
  int,
  varchar,
  decimal,
  datetime,
  text,
  index,
} from "drizzle-orm/mysql-core";
import { tb_budgets } from "./budgets";
import { tb_users } from "./users";
import { tb_facilties } from "./facilities";

/**
 * ตารางหลักคำขอเบิก/อนุมัติงบประมาณ
 * เก็บข้อมูลสรุปของคำขอ สถานะล่าสุด และเอกสารอ้างอิง
 * ส่วนประวัติการตรวจงบและลงนามอนุมัติทุกขั้น/ทุกรอบแยกเก็บใน tb_budget_request_approvals
 * เพื่อให้รองรับผู้ร่วมอนุมัติกี่คนก็ได้ และเก็บ Audit Trail ย้อนหลังได้ครบทุกรอบที่ส่งใหม่
 */
export const tb_budget_requests = mysqlTable("tb_budget_requests", {
  /** รหัสคำขอเบิกงบประมาณ (PK) */
  request_id: int().primaryKey().autoincrement(),
  /** อ้างอิงปีงบประมาณที่ผูกกับคำขอนี้ */
  budget_id: int()
    .notNull()
    .references(() => tb_budgets.budget_id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
  /** ผู้ยื่นคำขอเบิกงบประมาณ */
  requester_id: varchar({ length: 36 })
    .notNull()
    .references(() => tb_users.user_id, { onDelete: "restrict" }),
  /** ประธานชมรมผู้ลงนามอนุมัติหลัก (บันทึกรายละเอียด/ผู้ร่วมลงนามทั้งหมดใน tb_budget_request_approvals) */
  approved_by: varchar({ length: 36 }).references(() => tb_users.user_id, {
    onDelete: "set null",
  }),
  /** หัวข้อคำขอเบิกงบประมาณ */
  title: varchar({ length: 200 }).notNull(),
  /** ยอดเงินประมาณการรวมจากรายการย่อยทั้งหมด */
  total_estimated_amount: decimal({ precision: 10, scale: 2, mode: "number" })
    .default(0)
    .notNull(),
  /** สถานะล่าสุดของคำขอ: PENDING | TREASURER_VERIFIED | PENDING_CO_APPROVAL | APPROVED | REJECTED */
  status: varchar({ length: 30 }).default("PENDING").notNull(),
  /** รอบการยื่นปัจจุบัน (เริ่มที่ 1 และเพิ่มขึ้นเมื่อคำขอที่ถูกตีกลับถูกแก้ไขส่งใหม่) */
  current_round: int().default(1).notNull(),
  /** ยอดจ่ายจริงหลังอนุมัติ (หักจาก tb_budgets.remaining_amout เมื่อบันทึกครั้งแรกเท่านั้น) */
  actual_paid_amount: decimal({ precision: 10, scale: 2, mode: "number" }),
  /** วันที่ได้รับการอนุมัติครบถ้วนตามเกณฑ์ข้อ 11 (ใช้เริ่มนับกำหนดแนบหลักฐาน +7 วัน) */
  approved_date: datetime(),
  /** วันเวลาที่ยื่นคำขอเข้าระบบ */
  created_at: datetime().$defaultFn(() => new Date()),
  /** ไฟล์หลักฐานใบเสร็จ/สลิปหลังอนุมัติ (ต้องแนบภายใน 7 วัน) */
  docs_url: varchar({ length: 500 }),
  /** เลขอ้างอิงมติคณะกรรมการบริหาร (บังคับสำหรับวงเงินมากกว่า 5,000 บาท ตามข้อ 11) */
  resolution_ref: varchar({ length: 120 }),
  /** ไฟล์เอกสารประกอบการอนุมัติหรือสำเนามติ (ไม่บังคับ) */
  approval_docs_url: varchar({ length: 500 }),
});

/**
 * ตารางประวัติการตรวจงบและลงนามอนุมัติ (Audit Trail แบบแยกตาราง)
 * รองรับ:
 * 1. กำหนดผู้ร่วมอนุมัติ (CO_APPROVER) ได้กี่คนก็ได้ โดยไม่จำกัดจำนวนคอลัมน์
 * 2. เก็บประวัติการตรวจ/ลงนาม/ตีกลับครบทุกรอบผ่านคอลัมน์ round_no (ข้อมูลรอบเก่าไม่สูญหาย)
 * 3. ใช้เป็นด่านกั้นเหรัญญิก (SQL EXISTS): ประธาน/กรรมการอื่นจะเห็นคำขอเฉพาะเมื่อมีแถว
 *    step_type = 'TREASURER_CHECK' และ decision = 'APPROVED' ในรอบ current_round แล้วเท่านั้น
 */
export const tb_budget_request_approvals = mysqlTable(
  "tb_budget_request_approvals",
  {
    /** รหัสแถวประวัติการตรวจ/อนุมัติ (PK) */
    approval_id: int().primaryKey().autoincrement(),
    /** อ้างอิงคำขอเบิกงบประมาณที่เกี่ยวข้อง (ลบตาม cascade เมื่อลบคำขอ) */
    request_id: int()
      .notNull()
      .references(() => tb_budget_requests.request_id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    /** หมายเลขรอบการพิจารณา (1, 2, ...) ตรงกับ tb_budget_requests.current_round */
    round_no: int().default(1).notNull(),
    /** ขั้นตอนการอนุมัติ: TREASURER_CHECK | PRESIDENT_APPROVE | CO_APPROVER */
    step_type: varchar({ length: 30 }).notNull(),
    /** ลำดับขั้นในรอบเดียวกัน (1=เหรัญญิก, 2=ประธาน, 3+=ผู้ร่วมอนุมัติ) */
    step_order: int().default(1).notNull(),
    /** ผู้ที่ได้รับมอบหมายให้ตรวจ/ลงนามในขั้นนี้ (ใช้ระบุรายชื่อผู้ร่วมอนุมัติหลายคนได้) */
    assigned_user_id: varchar({ length: 36 }).references(
      () => tb_users.user_id,
      { onDelete: "set null" },
    ),
    /** ผู้ดำเนินการจริงในขั้นนี้ (null เมื่อยังเป็น PENDING) */
    acted_by: varchar({ length: 36 }).references(() => tb_users.user_id, {
      onDelete: "set null",
    }),
    /** ผลการพิจารณาในขั้นนี้: PENDING | APPROVED | REJECTED */
    decision: varchar({ length: 20 }).default("PENDING").notNull(),
    /** หมายเหตุการตรวจงบ เลขที่มติ หรือเหตุผลที่ตีกลับ/ไม่อนุมัติ */
    note: text(),
    /** วันเวลาที่ผู้มีอำนาจกดดำเนินการจริง */
    acted_at: datetime(),
    /** วันเวลาที่สร้างรายการขั้นตอนอนุมัตินี้ */
    created_at: datetime()
      .$defaultFn(() => new Date())
      .notNull(),
  },
  (table) => [
    /** ดัชนีสำหรับตรวจด่านกั้นเหรัญญิกและดึงประวัติตามคำขอ+รอบได้รวดเร็ว */
    index("idx_budget_approvals_req_round").on(
      table.request_id,
      table.round_no,
      table.step_type,
    ),
    /** ดัชนีสำหรับนับคิวและดึงรายการที่รอผู้ร่วมอนุมัติแต่ละคนลงนาม */
    index("idx_budget_approvals_assigned").on(
      table.assigned_user_id,
      table.decision,
    ),
  ],
);

/**
 * ตารางรายการสิ่งของย่อยภายในคำขอเบิกงบประมาณ
 */
export const tb_budget_request_items = mysqlTable("tb_budget_request_items", {
  /** รหัสรายการย่อย (PK) */
  item_id: int().primaryKey().autoincrement(),
  /** อ้างอิงคำขอเบิกงบประมาณหลัก */
  request_id: int()
    .notNull()
    .references(() => tb_budget_requests.request_id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  /** ชื่อรายการวัสดุหรืออุปกรณ์ที่ขอเบิก */
  item_name: varchar({ length: 200 }).notNull(),
  /** จำนวนที่ขอเบิก */
  quantity: int().default(1).notNull(),
  /** ราคาประมาณการต่อหน่วย */
  unit_price: decimal({ precision: 10, scale: 2, mode: "number" })
    .default(0)
    .notNull(),
  /** ราคารวมของรายการย่อย (quantity * unit_price) */
  total_price: decimal({ precision: 10, scale: 2, mode: "number" })
    .default(0)
    .notNull(),
});

/**
 * ตารางแจ้งปัญหาและติดตามงานซ่อมบำรุงสนาม
 */
export const tb_repairs = mysqlTable("tb_repairs", {
  /** รหัสงานแจ้งซ่อม (PK) */
  repair_id: int().primaryKey().autoincrement(),
  /** ผู้แจ้งปัญหา (null ได้กรณีแจ้งแบบไม่ระบุตัวตน) */
  reporter_id: varchar({ length: 36 }).references(() => tb_users.user_id, {
    onDelete: "restrict",
  }),
  /** สนามที่พบปัญหา */
  facility_id: int()
    .notNull()
    .references(() => tb_facilties.facility_id, { onDelete: "restrict" }),
  /** หัวข้อปัญหาที่แจ้ง */
  title: varchar({ length: 200 }).notNull(),
  /** รายละเอียดปัญหาที่พบ */
  description: text().notNull(),
  /** ระดับความเสียหาย: LOW | MEDIUM | HIGH | URGENT */
  severity_level: varchar({ length: 20 }).default("MEDIUM").notNull(),
  /** รหัสคำขอเบิกงบประมาณที่เชื่อมโยงกับงานซ่อมนี้ */
  budget_request_id: int().references(() => tb_budget_requests.request_id, {
    onDelete: "set null",
  }),
  /** ค่าใช้จ่ายจริงหลังซ่อมเสร็จสิ้น */
  actual_cost: decimal({ precision: 10, scale: 2, mode: "number" })
    .default(0)
    .notNull(),
  /** รูปภาพความเสียหายตอนแจ้งปัญหา */
  image_url: varchar({ length: 500 }),
  /** ไฟล์หลักฐานหลังซ่อมเสร็จสิ้น */
  completion_docs_url: varchar({ length: 500 }),
  /** หมายเหตุการปิดงานซ่อม */
  completion_note: text(),
  /** สถานะงานซ่อม: REPORTED | PENDING_APPROVAL | IN_PROGRESS | COMPLETED */
  status: varchar({ length: 20 }).default("REPORTED").notNull(),
  /** วันเวลาที่แจ้งซ่อม */
  created_at: datetime()
    .$defaultFn(() => new Date())
    .notNull(),
  /** วันเวลาที่ปิดงานซ่อม */
  completed_at: datetime(),
});
