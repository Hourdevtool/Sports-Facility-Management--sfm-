"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  FileCheck2,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
  X,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getApprovalTierByAmount,
  getRepairProgressInfo,
  REPAIR_SEVERITY_META,
  REPAIR_STATUS_META,
  REPAIR_WORKFLOW_STEPS,
  stripHtmlTags,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import { Card } from "@/app/components/ui/Card";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { RepairSeverity, StaffRepairItemDTO } from "@/types/report";

interface StaffMaintenanceDetailViewProps {
  readonly initialRepair: StaffRepairItemDTO;
  readonly backQuery?: string;
}

const SEVERITY_OPTIONS: readonly {
  readonly value: RepairSeverity;
  readonly label: string;
  readonly hint: string;
}[] = [
  { value: "LOW", label: "ต่ำ", hint: "ใช้งานต่อได้ รอซ่อมตามรอบ" },
  { value: "MEDIUM", label: "ปานกลาง", hint: "กระทบการใช้งานบางส่วน" },
  { value: "HIGH", label: "สูง", hint: "กระทบการใช้งานหลัก ควรเร่งซ่อม" },
  { value: "URGENT", label: "ด่วนมาก", hint: "เสี่ยงอันตราย/ใช้งานไม่ได้" },
];

export function StaffMaintenanceDetailView({
  initialRepair,
  backQuery = "",
}: StaffMaintenanceDetailViewProps) {
  // หน้ารายละเอียดงานซ่อมพร้อม shadcn Progress Indicator และฟอร์มประเมินความเสียหายส่งขออนุมัติงบ
  const router = useRouter();
  const [repair, setRepair] = useState<StaffRepairItemDTO>(initialRepair);

  // ฟอร์มประเมินความเสียหายและประมาณการงบ (ขั้นที่ 2 -> 3)
  const [severityLevel, setSeverityLevel] = useState<RepairSeverity>(
    initialRepair.severityLevel,
  );
  const [estimatedAmountText, setEstimatedAmountText] = useState<string>(
    initialRepair.estimatedAmount !== null
      ? String(initialRepair.estimatedAmount)
      : "",
  );
  const [estimatedError, setEstimatedError] = useState<string | null>(null);

  // ฟอร์มปิดงานหลังได้รับอนุมัติงบแล้ว (ขั้นที่ 4 -> 5)
  const [actualCostText, setActualCostText] = useState<string>(
    initialRepair.actualCost > 0
      ? String(initialRepair.actualCost)
      : initialRepair.estimatedAmount !== null
        ? String(initialRepair.estimatedAmount)
        : "",
  );
  const [actualCostError, setActualCostError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshingDetail, setIsRefreshingDetail] = useState(false);
  const [isImageExpanded, setIsImageExpanded] = useState(false);

  const statusMeta = REPAIR_STATUS_META[repair.status];
  const severityMeta = REPAIR_SEVERITY_META[repair.severityLevel];
  const progress = getRepairProgressInfo(repair);
  const plainDescription = stripHtmlTags(repair.description);
  const backHref = backQuery
    ? `/staff/maintenance?${backQuery}`
    : "/staff/maintenance";

  const canAssessAndRequest =
    repair.status === "REPORTED" || repair.budgetRequestStatus === "REJECTED";
  const isAwaitingApproval =
    repair.status === "PENDING_APPROVAL" &&
    repair.budgetRequestStatus !== "REJECTED";
  const canCompleteRepair =
    repair.status === "IN_PROGRESS" ||
    repair.budgetRequestStatus === "APPROVED";

  const parsedEstimated =
    estimatedAmountText.trim() === ""
      ? null
      : Number(estimatedAmountText.trim());
  const previewAmount =
    parsedEstimated !== null &&
    Number.isFinite(parsedEstimated) &&
    parsedEstimated > 0
      ? parsedEstimated
      : (repair.estimatedAmount ?? null);
  const approvalTier =
    previewAmount !== null ? getApprovalTierByAmount(previewAmount) : null;

  const isAssessmentDirty =
    canAssessAndRequest &&
    (severityLevel !== repair.severityLevel ||
      estimatedAmountText.trim() !==
        (repair.estimatedAmount !== null
          ? String(repair.estimatedAmount)
          : ""));

  useEffect(() => {
    if (!isAssessmentDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isAssessmentDirty]);

  const parsedActualCost =
    actualCostText.trim() === "" ? null : Number(actualCostText.trim());
  const overBudgetDelta =
    parsedActualCost !== null &&
    Number.isFinite(parsedActualCost) &&
    repair.estimatedAmount !== null &&
    parsedActualCost > repair.estimatedAmount
      ? Number((parsedActualCost - repair.estimatedAmount).toFixed(2))
      : 0;

  const handleBackNavigation = async (
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    // ป้องกันการออกจากหน้าโดยไม่ตั้งใจขณะมีข้อมูลประเมินค้างบันทึก
    if (!isAssessmentDirty) return;
    event.preventDefault();
    const confirmed = await notify.confirm({
      title: "ยังไม่ได้บันทึกผลการประเมิน",
      description:
        "ข้อมูลระดับความเสียหายหรือวงเงินประมาณการที่แก้ไขไว้จะหายไป ต้องการออกจากหน้านี้หรือไม่?",
      confirmText: "ออกจากหน้านี้",
      cancelText: "อยู่แก้ไขต่อ",
      tone: "warning",
    });
    if (confirmed) {
      router.push(backHref);
    }
  };

  const handleRefreshDetail = async () => {
    // เช็กสถานะการอนุมัติล่าสุดจากเซิร์ฟเวอร์โดยไม่ต้องรีโหลดทั้งหน้า
    setIsRefreshingDetail(true);
    try {
      const response = await fetch(`/api/staff/maintenance/${repair.repairId}`, {
        method: "GET",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;
      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถตรวจสอบสถานะล่าสุดได้");
        return;
      }
      setRepair(body.data);
      notify.success("อัปเดตสถานะงานซ่อมล่าสุดแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsRefreshingDetail(false);
    }
  };

  const handleResetAssessment = () => {
    setSeverityLevel(repair.severityLevel);
    setEstimatedAmountText(
      repair.estimatedAmount !== null ? String(repair.estimatedAmount) : "",
    );
    setEstimatedError(null);
  };

  const handleSubmitAssessment = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    // บันทึกผลการประเมินความเสียหายและสร้างคำขอใช้งบประมาณส่งให้คณะกรรมการพิจารณา
    event.preventDefault();

    const trimmed = estimatedAmountText.trim();
    const amount = Number(trimmed);
    if (
      trimmed === "" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 10_000_000
    ) {
      setEstimatedError(
        "กรุณาระบุวงเงินประมาณการมากกว่า 0 บาท (ไม่เกิน 10,000,000 บาท)",
      );
      return;
    }

    const tier = getApprovalTierByAmount(amount);
    const confirmed = await notify.confirm({
      title: "ยืนยันส่งผลประเมินและคำขอใช้งบประมาณ",
      description: `วงเงินประมาณการ ${formatCurrencyTHB(amount)} (${tier.tierLabel}: ${tier.approver}) เรื่องจะถูกส่งให้เหรัญญิกตรวจงบและรออนุมัติตามระเบียบ`,
      confirmText: "ส่งขออนุมัติงบประมาณ",
      cancelText: "กลับไปตรวจสอบ",
      tone: "primary",
    });
    if (!confirmed) return;

    setEstimatedError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/staff/maintenance/${repair.repairId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "assess_and_request_budget",
            severityLevel,
            estimatedAmount: amount,
          }),
        },
      );

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถส่งคำขอใช้งบประมาณได้");
        return;
      }

      setRepair(body.data);
      setSeverityLevel(body.data.severityLevel);
      setEstimatedAmountText(
        body.data.estimatedAmount !== null
          ? String(body.data.estimatedAmount)
          : "",
      );
      notify.success("ส่งผลประเมินและคำขอใช้งบประมาณเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompleteRepair = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    // บันทึกค่าใช้จ่ายจริงและปิดงานซ่อมหลังได้รับอนุมัติงบประมาณแล้วเท่านั้น
    event.preventDefault();

    const trimmed = actualCostText.trim();
    const cost = Number(trimmed);
    if (
      trimmed === "" ||
      !Number.isFinite(cost) ||
      cost < 0 ||
      cost > 10_000_000
    ) {
      setActualCostError("กรุณากรอกค่าใช้จ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      return;
    }

    const isOverApprovedBudget =
      repair.estimatedAmount !== null && cost > repair.estimatedAmount;
    const overDelta = isOverApprovedBudget
      ? Number((cost - (repair.estimatedAmount ?? 0)).toFixed(2))
      : 0;

    const confirmed = await notify.confirm({
      title: isOverApprovedBudget
        ? "ยืนยันปิดงานซ่อม (ใช้จ่ายเกินวงเงินอนุมัติ)"
        : "ยืนยันบันทึกซ่อมเสร็จสิ้น",
      description: isOverApprovedBudget
        ? `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)} เกินวงเงินที่ได้รับอนุมัติ +${formatCurrencyTHB(overDelta)} กรุณาตรวจสอบความถูกต้องและแนบหลักฐานชี้แจงพร้อมใบเสร็จภายใน 7 วัน`
        : `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)} (อย่าลืมส่งภาพและใบเสร็จตัวจริงภายใน 7 วันตามระเบียบ)`,
      confirmText: "ยืนยันปิดงานซ่อม",
      cancelText: "ยกเลิก",
      tone: isOverApprovedBudget ? "warning" : "primary",
    });
    if (!confirmed) return;

    setActualCostError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/staff/maintenance/${repair.repairId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete_repair",
            actualCost: cost,
          }),
        },
      );

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถบันทึกปิดงานซ่อมได้");
        return;
      }

      setRepair(body.data);
      notify.success("บันทึกซ่อมเสร็จสิ้นเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="maintenance-detail-heading" className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Link
            href={backHref}
            onClick={(event) => void handleBackNavigation(event)}
            className="inline-flex items-center gap-1.5 font-secondary text-sm font-medium text-slate-600 transition-colors hover:text-brand-blue"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>กลับไปหน้ารายการแจ้งซ่อม</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              id="maintenance-detail-heading"
              className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
            >
              {repair.title}
            </h1>
            <span className="rounded-[6px] border border-slate-200 bg-slate-100 px-2 py-0.5 font-secondary text-xs font-semibold text-slate-700 tabular-nums">
              #{repair.repairId}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-[6px] border px-2.5 py-1 font-secondary text-xs font-semibold",
              severityMeta.badgeClass,
            )}
          >
            ความเสียหาย: {severityMeta.label}
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-[6px] border px-2.5 py-1 font-secondary text-xs font-semibold",
              progress.isRejected
                ? "border-red-200 bg-red-50 text-destructive"
                : statusMeta.badgeClass,
            )}
          >
            {progress.isRejected ? "คำขอใช้งบถูกตีกลับ" : statusMeta.label}
          </span>
        </div>
      </div>

      {/* Workflow Progress Indicator (shadcn Progress) */}
      <Card
        variant="default"
        size="full"
        className="select-auto space-y-4 rounded-[8px] border-slate-200 p-4 shadow-none sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-primary text-sm font-bold text-slate-900">
              ความคืบหน้าขั้นตอนการแจ้งซ่อมและขออนุมัติงบประมาณ
            </h2>
            <p
              className={cn(
                "mt-0.5 font-secondary text-xs font-medium",
                progress.isRejected ? "text-destructive" : "text-slate-600",
              )}
            >
              {progress.label}
              {repair.budgetRequestId
                ? ` · เลขที่คำขอใช้งบ #${repair.budgetRequestId}`
                : ""}
            </p>
          </div>
          <span className="font-primary text-sm font-bold text-navy-surface tabular-nums">
            {progress.percent}%
          </span>
        </div>

        <Progress
          value={progress.percent}
          aria-label={`ความคืบหน้าการดำเนินงาน: ${progress.label}`}
          className="gap-0"
        >
          <ProgressTrack className="h-2 bg-slate-100">
            <ProgressIndicator
              className={cn(
                progress.isRejected
                  ? "bg-destructive"
                  : repair.status === "COMPLETED"
                    ? "bg-emerald-600"
                    : "bg-brand-blue",
              )}
            />
          </ProgressTrack>
        </Progress>

        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-5">
          {REPAIR_WORKFLOW_STEPS.map((item) => {
            const isCompleted = progress.currentStep > item.step;
            const isCurrent = progress.currentStep === item.step;
            return (
              <li
                key={item.step}
                className={cn(
                  "flex items-start gap-2 rounded-[6px] border p-2.5",
                  isCurrent
                    ? progress.isRejected
                      ? "border-red-200 bg-red-50/70"
                      : "border-brand-blue/40 bg-blue-50/60"
                    : isCompleted
                      ? "border-emerald-200/80 bg-emerald-50/40"
                      : "border-slate-100 bg-slate-50/60",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                    isCompleted
                      ? "bg-emerald-600 text-white"
                      : isCurrent
                        ? progress.isRejected
                          ? "bg-destructive text-white"
                          : "bg-brand-blue text-white"
                        : "bg-slate-200 text-slate-600",
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    item.step
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={cn(
                      "font-secondary text-xs font-semibold leading-tight",
                      isCurrent
                        ? "text-slate-900"
                        : isCompleted
                          ? "text-emerald-900"
                          : "text-slate-500",
                    )}
                  >
                    {item.shortLabel}
                  </p>
                  <p className="mt-0.5 font-secondary text-xs leading-snug text-slate-500">
                    {item.detailLabel}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      {/* Two-Column Content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Evidence Photo & Details */}
        <div className="space-y-5 lg:col-span-7">
          <Card
            variant="default"
            size="full"
            className="select-auto overflow-hidden rounded-[8px] border-slate-200 p-0 shadow-none sm:p-0"
          >
            {repair.imageUrl ? (
              <div className="relative aspect-[16/10] w-full border-b border-slate-200 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={repair.imageUrl}
                  alt={repair.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setIsImageExpanded(true)}
                  aria-label="ขยายดูรูปถ่ายความเสียหายแบบเต็มภาพ"
                  className="absolute right-3 bottom-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white/95 px-3 font-secondary text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ดูภาพเต็ม</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50 px-5 py-3.5 text-slate-500">
                <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-secondary text-xs font-medium">
                  ผู้แจ้งไม่ได้แนบรูปถ่ายความเสียหาย
                </span>
              </div>
            )}

            <div className="space-y-5 p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 border-b border-slate-100 pb-5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-secondary text-xs text-slate-500">
                      สถานที่ / สนาม
                    </p>
                    <p className="font-secondary text-sm font-semibold text-slate-900">
                      {repair.facilityName} ({repair.sportType})
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <User
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-secondary text-xs text-slate-500">
                      ผู้แจ้งเรื่อง
                    </p>
                    <p className="font-secondary text-sm font-semibold text-slate-900">
                      {repair.reporterName ?? "ผู้แจ้งไม่ระบุตัวตน"}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CalendarClock
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-secondary text-xs text-slate-500">
                      วันที่แจ้งเรื่อง
                    </p>
                    <p className="font-secondary text-sm font-medium text-slate-900">
                      {formatThaiDateTime(repair.createdAt)}
                    </p>
                  </div>
                </div>

                {repair.completedAt ? (
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-secondary text-xs text-slate-500">
                        วันที่ซ่อมเสร็จสิ้น
                      </p>
                      <p className="font-secondary text-sm font-medium text-slate-900">
                        {formatThaiDateTime(repair.completedAt)}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              <div>
                <h2 className="font-primary text-base font-bold text-slate-900">
                  รายละเอียดข้อขัดข้อง
                </h2>
                <p className="mt-2 max-w-[70ch] whitespace-pre-line font-secondary text-sm leading-relaxed text-slate-700">
                  {plainDescription || "-"}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Assessment / Approval Tracking / Completion Panel */}
        <div className="lg:col-span-5">
          {canAssessAndRequest ? (
            <Card
              variant="default"
              size="full"
              className="select-auto rounded-[8px] border-slate-200 p-5 shadow-none sm:p-6"
            >
              <form noValidate onSubmit={handleSubmitAssessment}>
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-primary text-lg font-bold text-slate-900">
                      ประเมินความเสียหายและขอใช้งบประมาณ
                    </h2>
                    <p className="mt-1 font-secondary text-xs text-slate-600">
                      เจ้าหน้าที่ประเมินระดับความเสียหายและประมาณการงบ เพื่อส่งให้คณะกรรมการบริหารอนุมัติก่อนดำเนินการซ่อม
                    </p>
                  </div>
                  {isAssessmentDirty ? (
                    <span className="shrink-0 rounded-[6px] border border-amber-200 bg-amber-50 px-2 py-0.5 font-secondary text-xs font-semibold text-amber-900">
                      ยังไม่บันทึก
                    </span>
                  ) : null}
                </div>

                {progress.isRejected ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[6px] border border-red-200 bg-red-50 p-3 text-destructive"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="font-secondary text-xs leading-relaxed">
                      คำขอใช้งบประมาณก่อนหน้าไม่ได้รับอนุมัติ กรุณาปรับปรุงผลประเมินหรือวงเงินประมาณการแล้วส่งเรื่องใหม่อีกครั้ง
                    </p>
                  </div>
                ) : null}

                <div className="mt-5 space-y-5">
                  {/* Severity Assessment */}
                  <div className="space-y-2">
                    <span
                      id="severity-assess-label"
                      className="font-secondary text-sm font-medium text-slate-800"
                    >
                      ประเมินระดับความเสียหาย
                    </span>
                    <div
                      role="group"
                      aria-labelledby="severity-assess-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      {SEVERITY_OPTIONS.map((option) => {
                        const isSelected = severityLevel === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSeverityLevel(option.value)}
                            className={cn(
                              "flex cursor-pointer flex-col items-start rounded-[6px] border p-2.5 text-left transition-colors",
                              isSelected
                                ? "border-navy-surface bg-navy-surface text-white"
                                : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
                            )}
                          >
                            <span className="font-secondary text-xs font-semibold">
                              {option.label}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 font-secondary text-xs leading-snug",
                                isSelected
                                  ? "text-white/80"
                                  : "text-slate-500",
                              )}
                            >
                              {option.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Estimated Budget Input */}
                  <div className="space-y-2">
                    <Label htmlFor="repair-estimated-amount">
                      ประมาณการวงเงินค่าซ่อม (บาท){" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="repair-estimated-amount"
                      name="estimatedAmount"
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      aria-invalid={Boolean(estimatedError)}
                      aria-describedby={
                        estimatedError
                          ? "repair-estimated-amount-error"
                          : undefined
                      }
                      value={estimatedAmountText}
                      onChange={(event) => {
                        setEstimatedAmountText(event.target.value);
                        if (estimatedError) setEstimatedError(null);
                      }}
                      onWheel={(event) => event.currentTarget.blur()}
                      placeholder="เช่น 1500"
                      className="rounded-[6px] border-slate-300 bg-white tabular-nums"
                    />
                    {estimatedError ? (
                      <p
                        id="repair-estimated-amount-error"
                        role="alert"
                        className="font-secondary text-xs text-destructive"
                      >
                        {estimatedError}
                      </p>
                    ) : null}
                  </div>

                  {/* Live 4-Tier Approval Rule Box */}
                  {approvalTier ? (
                    <div className="space-y-2 rounded-[6px] border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-navy-surface">
                          <ShieldCheck
                            className="h-4 w-4 text-brand-blue"
                            aria-hidden="true"
                          />
                          เกณฑ์อำนาจอนุมัติตามระเบียบ ({approvalTier.tierLabel})
                        </span>
                        <span className="font-secondary text-xs font-semibold text-slate-700">
                          {approvalTier.rangeLabel}
                        </span>
                      </div>
                      <dl className="space-y-1.5 border-t border-slate-200/80 pt-2 font-secondary text-xs">
                        <div>
                          <dt className="text-slate-500">
                            ขั้นตรวจสอบก่อนอนุมัติ:
                          </dt>
                          <dd className="font-medium text-slate-900">
                            {approvalTier.preCheck}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">
                            ผู้มีอำนาจอนุมัติ (ข้อ 11):
                          </dt>
                          <dd className="font-semibold text-navy-surface">
                            {approvalTier.approver}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">
                            หลักฐานบังคับในระบบ:
                          </dt>
                          <dd className="text-slate-700">
                            {approvalTier.requiredEvidence}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ) : (
                    <p className="rounded-[6px] border border-dashed border-slate-200 bg-slate-50/70 p-3 font-secondary text-xs text-slate-600">
                      กรอกวงเงินประมาณการเพื่อให้ระบบแสดงเกณฑ์ผู้มีอำนาจอนุมัติ 4 ระดับ (ข้อ 11) และหลักฐานที่ต้องแนบอัตโนมัติ
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    {isAssessmentDirty ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={handleResetAssessment}
                        className="h-11 gap-1.5 rounded-[6px] border-slate-300 bg-white px-3.5 font-secondary text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>คืนค่าเดิม</span>
                      </Button>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      size="full"
                      disabled={isSubmitting}
                      className="h-11 flex-1 gap-2 rounded-[6px] bg-brand-yellow font-primary text-sm font-bold text-slate-900 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isSubmitting
                          ? "กำลังส่งเรื่อง..."
                          : "บันทึกผลประเมินและส่งขออนุมัติงบ"}
                      </span>
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          ) : isAwaitingApproval ? (
            <Card
              variant="default"
              size="full"
              className="select-auto space-y-4 rounded-[8px] border-slate-200 p-5 shadow-none sm:p-6"
            >
              <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-indigo-50 text-indigo-700">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-primary text-lg font-bold text-slate-900">
                    รอพิจารณาอนุมัติงบประมาณ
                  </h2>
                  <p className="mt-1 font-secondary text-xs leading-relaxed text-slate-600">
                    ส่งคำขอใช้งบประมาณเลขที่ #{repair.budgetRequestId ?? "-"} เรียบร้อยแล้ว อยู่ระหว่างรอเหรัญญิกตรวจงบและผู้มีอำนาจอนุมัติตามระเบียบ
                  </p>
                </div>
              </div>

              {repair.estimatedAmount !== null && approvalTier ? (
                <div className="space-y-2.5 rounded-[6px] border border-slate-200 bg-slate-50 p-4 font-secondary text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">วงเงินที่ขออนุมัติ</span>
                    <span className="font-primary text-base font-bold text-slate-900 tabular-nums">
                      {formatCurrencyTHB(repair.estimatedAmount)}
                    </span>
                  </div>
                  <div className="border-t border-slate-200/80 pt-2.5">
                    <p className="text-slate-500">ขั้นตรวจสอบก่อนอนุมัติ</p>
                    <p className="font-medium text-slate-900">
                      {approvalTier.preCheck}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">ผู้มีอำนาจอนุมัติ (ข้อ 11)</p>
                    <p className="font-semibold text-navy-surface">
                      {approvalTier.approver}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">หลักฐานที่ต้องแนบหลังอนุมัติ</p>
                    <p className="text-slate-700">
                      {approvalTier.requiredEvidence}
                    </p>
                  </div>
                </div>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="full"
                disabled={isRefreshingDetail}
                onClick={() => void handleRefreshDetail()}
                className="h-10 gap-2 rounded-[6px] border-slate-300 bg-white font-secondary text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    isRefreshingDetail && "animate-spin",
                  )}
                  aria-hidden="true"
                />
                <span>
                  {isRefreshingDetail
                    ? "กำลังตรวจสอบสถานะ..."
                    : "ตรวจสอบสถานะการอนุมัติล่าสุด"}
                </span>
              </Button>
            </Card>
          ) : canCompleteRepair ? (
            <Card
              variant="default"
              size="full"
              className="select-auto rounded-[8px] border-slate-200 p-5 shadow-none sm:p-6"
            >
              <form noValidate onSubmit={handleCompleteRepair}>
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="font-primary text-lg font-bold text-slate-900">
                    บันทึกผลการซ่อมแซม (อนุมัติงบแล้ว)
                  </h2>
                  <p className="mt-1 font-secondary text-xs text-slate-600">
                    คำขอใช้งบประมาณ #{repair.budgetRequestId ?? "-"} ได้รับอนุมัติแล้ว เมื่อดำเนินการซ่อมเสร็จให้บันทึกยอดใช้จ่ายจริงเพื่อปิดงาน
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {repair.estimatedAmount !== null ? (
                    <div className="flex items-center justify-between rounded-[6px] border border-blue-200 bg-blue-50/60 px-3.5 py-2.5 font-secondary text-xs">
                      <span className="text-slate-700">วงเงินที่ได้รับอนุมัติ</span>
                      <span className="font-primary text-sm font-bold text-brand-blue tabular-nums">
                        {formatCurrencyTHB(repair.estimatedAmount)}
                      </span>
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="repair-actual-cost">
                      ค่าใช้จ่ายจริงที่เกิดขึ้น (บาท)
                    </Label>
                    <Input
                      id="repair-actual-cost"
                      name="actualCost"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      aria-invalid={Boolean(actualCostError)}
                      aria-describedby={
                        actualCostError
                          ? "repair-actual-cost-error"
                          : undefined
                      }
                      value={actualCostText}
                      onChange={(event) => {
                        setActualCostText(event.target.value);
                        if (actualCostError) setActualCostError(null);
                      }}
                      onWheel={(event) => event.currentTarget.blur()}
                      placeholder="0.00"
                      className="rounded-[6px] border-slate-300 bg-white tabular-nums"
                    />
                    {actualCostError ? (
                      <p
                        id="repair-actual-cost-error"
                        role="alert"
                        className="font-secondary text-xs text-destructive"
                      >
                        {actualCostError}
                      </p>
                    ) : null}
                    {overBudgetDelta > 0 ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-[6px] border border-amber-300 bg-amber-50 p-3 text-amber-950"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <p className="font-secondary text-xs leading-relaxed">
                          ยอดค่าใช้จ่ายจริงเกินวงเงินที่ได้รับอนุมัติ{" "}
                          <strong className="tabular-nums">
                            +{formatCurrencyTHB(overBudgetDelta)}
                          </strong>{" "}
                          กรุณาตรวจสอบใบเสร็จและเตรียมเอกสารชี้แจงเพิ่มเติม
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="full"
                    disabled={isSubmitting}
                    className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-sm font-bold text-slate-900 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50"
                  >
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSubmitting ? "กำลังบันทึก..." : "บันทึกซ่อมเสร็จสิ้น"}
                    </span>
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <Card
              variant="default"
              size="full"
              className="select-auto space-y-4 rounded-[8px] border-emerald-200 bg-emerald-50/40 p-5 shadow-none sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-primary text-lg font-bold text-emerald-950">
                    ดำเนินการซ่อมเสร็จสิ้นแล้ว
                  </h2>
                  <p className="mt-1 font-secondary text-xs text-emerald-900/80">
                    บันทึกปิดงานเรียบร้อยแล้ว กรุณาเก็บ/แนบภาพถ่ายและใบเสร็จหลักฐานภายใน 7 วันตามระเบียบ
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-[6px] border border-emerald-200/80 bg-white p-3.5 font-secondary text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ค่าใช้จ่ายจริง</span>
                  <span className="font-primary text-sm font-bold text-slate-900 tabular-nums">
                    {formatCurrencyTHB(repair.actualCost)}
                  </span>
                </div>
                {repair.completedAt ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">วันที่ปิดงาน</span>
                    <span className="font-medium text-slate-900">
                      {formatThaiDateTime(repair.completedAt)}
                    </span>
                  </div>
                ) : null}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Full Image Viewer Modal */}
      {isImageExpanded && repair.imageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รูปถ่ายสภาพความเสียหายขนาดเต็ม"
          onClick={() => setIsImageExpanded(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-[8px] bg-white p-2"
          >
            <button
              type="button"
              onClick={() => setIsImageExpanded(false)}
              aria-label="ปิดหน้าต่างดูภาพเต็ม"
              className="absolute top-3 right-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-[6px] bg-slate-900/80 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={repair.imageUrl}
              alt={repair.title}
              className="max-h-[84vh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
