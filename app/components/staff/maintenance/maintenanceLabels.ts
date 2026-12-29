import type {
  RepairSeverity,
  RepairStatus,
  StaffRepairItemDTO,
} from "@/types/report";

export const REPAIR_STATUS_META: Readonly<
  Record<
    RepairStatus,
    {
      readonly label: string;
      readonly badgeClass: string;
    }
  >
> = {
  REPORTED: {
    label: "รอประเมินความเสียหาย",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-900",
  },
  PENDING_APPROVAL: {
    label: "รออนุมัติงบประมาณ",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-900",
  },
  IN_PROGRESS: {
    label: "อนุมัติแล้ว / กำลังซ่อม",
    badgeClass: "border-blue-200 bg-blue-50 text-brand-blue",
  },
  COMPLETED: {
    label: "ซ่อมเสร็จสิ้น",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
};

export const REPAIR_SEVERITY_META: Readonly<
  Record<
    RepairSeverity,
    {
      readonly label: string;
      readonly badgeClass: string;
      readonly priorityWeight: number;
    }
  >
> = {
  LOW: {
    label: "ต่ำ",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
    priorityWeight: 1,
  },
  MEDIUM: {
    label: "ปานกลาง",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-900",
    priorityWeight: 2,
  },
  HIGH: {
    label: "สูง",
    badgeClass: "border-orange-200 bg-orange-50 text-orange-900",
    priorityWeight: 3,
  },
  URGENT: {
    label: "ด่วนมาก",
    badgeClass: "border-red-200 bg-red-50 text-destructive",
    priorityWeight: 4,
  },
};

export interface WorkflowStepDefinition {
  readonly step: number;
  readonly shortLabel: string;
  readonly detailLabel: string;
}

export const REPAIR_WORKFLOW_STEPS: readonly WorkflowStepDefinition[] = [
  { step: 1, shortLabel: "รับแจ้งปัญหา", detailLabel: "บันทึกเรื่องแจ้งซ่อมเข้าระบบ" },
  { step: 2, shortLabel: "ประเมินความเสียหาย", detailLabel: "เจ้าหน้าที่ประเมินและประมาณการงบ" },
  { step: 3, shortLabel: "รออนุมัติงบประมาณ", detailLabel: "เหรัญญิกตรวจงบและผู้มีอำนาจอนุมัติ" },
  { step: 4, shortLabel: "อนุมัติแล้ว / กำลังซ่อม", detailLabel: "ดำเนินการซ่อมแซมหน้าสนาม" },
  { step: 5, shortLabel: "ซ่อมเสร็จสิ้น", detailLabel: "ปิดงานและแนบหลักฐานภายใน 7 วัน" },
];

export interface RepairProgressInfo {
  readonly currentStep: number;
  readonly percent: number;
  readonly label: string;
  readonly isRejected: boolean;
}

export function getEffectiveRepairStatus(
  item: Pick<StaffRepairItemDTO, "status" | "budgetRequestStatus">,
): RepairStatus {
  // ซิงก์สถานะจริงของงานซ่อมให้ตรงกันทั้งหน้ารวมและหน้ารายละเอียด
  if (item.status === "COMPLETED") return "COMPLETED";
  if (item.budgetRequestStatus === "REJECTED") return "REPORTED";
  if (item.budgetRequestStatus === "APPROVED") return "IN_PROGRESS";
  return item.status;
}

export function getRepairProgressInfo(
  item: Pick<StaffRepairItemDTO, "status" | "budgetRequestStatus">,
): RepairProgressInfo {
  // คำนวณขั้นตอนปัจจุบันและเปอร์เซ็นต์สำหรับ shadcn Progress Indicator
  if (item.status === "COMPLETED") {
    return {
      currentStep: 5,
      percent: 100,
      label: "ขั้น 5/5 · ซ่อมเสร็จสิ้น",
      isRejected: false,
    };
  }
  if (
    item.status === "IN_PROGRESS" ||
    item.budgetRequestStatus === "APPROVED"
  ) {
    return {
      currentStep: 4,
      percent: 80,
      label: "ขั้น 4/5 · อนุมัติแล้ว / กำลังซ่อม",
      isRejected: false,
    };
  }
  if (item.budgetRequestStatus === "REJECTED") {
    return {
      currentStep: 2,
      percent: 40,
      label: "ขั้น 2/5 · คำขอใช้งบถูกตีกลับ (ประเมินใหม่)",
      isRejected: true,
    };
  }
  if (item.status === "PENDING_APPROVAL") {
    return {
      currentStep: 3,
      percent: 60,
      label: "ขั้น 3/5 · รออนุมัติงบประมาณ",
      isRejected: false,
    };
  }
  return {
    currentStep: 2,
    percent: 40,
    label: "ขั้น 2/5 · รอเจ้าหน้าที่ประเมินความเสียหาย",
    isRejected: false,
  };
}

export interface ApprovalTierRule {
  readonly tierLabel: string;
  readonly rangeLabel: string;
  readonly preCheck: string;
  readonly approver: string;
  readonly requiredEvidence: string;
}

export function getApprovalTierByAmount(amount: number): ApprovalTierRule {
  // เกณฑ์อำนาจอนุมัติ 4 ระดับตามระเบียบข้อ 11
  if (amount <= 500) {
    return {
      tierLabel: "ระดับที่ 1",
      rangeLabel: "ไม่เกิน 500 บาท",
      preCheck: "เหรัญญิกตรวจงบและเสนอเรื่อง (เป้า ≤ 24 ชม.)",
      approver: "ประธานชมรม",
      requiredEvidence: "ใบขอเบิก + ภาพ/ใบเสร็จภายใน 7 วัน",
    };
  }
  if (amount <= 2000) {
    return {
      tierLabel: "ระดับที่ 2",
      rangeLabel: "501 – 2,000 บาท",
      preCheck: "เหรัญญิกตรวจงบ",
      approver: "ประธานชมรม",
      requiredEvidence: "ใบขอเบิก + ภาพ/ใบเสร็จภายใน 7 วัน",
    };
  }
  if (amount <= 5000) {
    return {
      tierLabel: "ระดับที่ 3",
      rangeLabel: "2,001 – 5,000 บาท",
      preCheck: "เหรัญญิกตรวจงบ",
      approver: "ประธานชมรม + กรรมการที่ได้รับมอบหมาย (ร่วมกัน 2 คน)",
      requiredEvidence:
        "ใบขอเบิก + ลายเซ็น/บัญชีอนุมัติ 2 คน + หลักฐานภายใน 7 วัน",
    };
  }
  return {
    tierLabel: "ระดับที่ 4",
    rangeLabel: "มากกว่า 5,000 บาท",
    preCheck: "เหรัญญิกตรวจงบ",
    approver: "มติคณะกรรมการบริหาร",
    requiredEvidence:
      "ระบุเลขที่มติคณะกรรมการ + หลักฐานภายใน 7 วัน",
  };
}

export function formatThaiDateTime(isoString: string): string {
  // แปลงวันที่ ISO เป็นรูปแบบภาษาไทยที่อ่านง่ายตามเวลาท้องถิ่น
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(date);
}

export function getEvidenceDeadlineInfo(
  completedAtIso: string | null,
  nowMs?: number,
): {
  readonly deadlineLabel: string;
  readonly isOverdue: boolean;
} | null {
  // คำนวณวันครบกำหนดแนบหลักฐานหลังปิดงาน (+7 วันจากวันที่ปิดงาน)
  if (!completedAtIso) return null;
  const completedDate = new Date(completedAtIso);
  if (Number.isNaN(completedDate.getTime())) return null;
  const deadline = new Date(completedDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    deadlineLabel: new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeZone: "Asia/Bangkok",
    }).format(deadline),
    isOverdue: nowMs !== undefined ? nowMs > deadline.getTime() : false,
  };
}

export function formatCurrencyTHB(amount: number): string {
  // จัดรูปแบบจำนวนเงินบาทแบบมีตัวคั่นหลักพัน
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function stripHtmlTags(raw: string): string {
  // แปลงข้อความ HTML จาก RichTextEditor ให้เป็นข้อความธรรมดาอย่างปลอดภัย
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
