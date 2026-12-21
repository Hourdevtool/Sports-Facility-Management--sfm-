"use client";

import * as React from "react";
import { Eye, EyeOff, Sparkles } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { CsvDropzone } from "@/app/components/ui/CsvDropzone";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Skeleton } from "@/app/components/ui/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/app/components/ui/tabs";
import {
  COMMITTEE_POSITIONS,
  type AccountItemDTO,
  type AccountWorkspaceConfig,
  type CommitteePosition,
  type CreateAccountInput,
  type CsvImportRowPreview,
  type ManagedAccountRole,
  type UpdateAccountInput,
} from "@/types/account";

type AddMode = "single" | "csv";

interface FormErrors {
  fullName?: string;
  phoneNumber?: string;
  username?: string;
  committeePosition?: string;
  newPassword?: string;
}

export interface AccountFormPanelProps {
  readonly config: AccountWorkspaceConfig;
  readonly existingAccounts: readonly AccountItemDTO[];
  readonly editingAccount: AccountItemDTO | null;
  readonly initialMode?: AddMode;
  readonly isSubmitting: boolean;
  readonly onCreateAccount: (input: CreateAccountInput) => Promise<boolean>;
  readonly onUpdateAccount: (input: UpdateAccountInput) => Promise<boolean>;
  readonly onImportCsv: (
    rows: readonly CreateAccountInput[]
  ) => Promise<boolean>;
  readonly onCancelEdit: () => void;
  readonly embedded?: boolean;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/;

const DRAWER_INPUT_CLASS =
  "h-10 rounded-lg border-slate-200/90 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/15";

function normalizePhoneDigits(value: string): string {
  // กรองเอาเฉพาะตัวเลขออกจากเบอร์โทรศัพท์
  return value.replace(/\D/g, "");
}

function formatThaiPhone(value: string): string {
  // จัดรูปแบบเบอร์โทรไทยให้มีขีดคั่น (เช่น 081-234-5678)
  const digits = normalizePhoneDigits(value).slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/**
 * สร้างชื่อผู้ใช้ (username) อัตโนมัติจาก role + เลขท้ายเบอร์โทร (และเติมเลขต่อท้ายหากซ้ำ)
 */
function generateAutoUsername(
  role: ManagedAccountRole,
  phoneNumber: string,
  takenUsernames: ReadonlySet<string>
): string {
  // สร้าง username อัตโนมัติจาก role และเลขท้าย 4 ตัวของเบอร์โทร พร้อมเลี่ยงชื่อซ้ำ
  const digits = normalizePhoneDigits(phoneNumber);
  const suffix = digits.length >= 4 ? digits.slice(-4) : "0001";
  const base = `${role}_${suffix}`;

  if (!takenUsernames.has(base.toLowerCase())) {
    return base;
  }

  let counter = 2;
  while (takenUsernames.has(`${base}_${counter}`.toLowerCase())) {
    counter += 1;
  }
  return `${base}_${counter}`;
}

function validateAccountFields(
  values: {
    readonly fullName: string;
    readonly phoneNumber: string;
    readonly username?: string;
    readonly newPassword?: string;
  },
  existingAccounts: readonly AccountItemDTO[],
  ignoreId?: string
): FormErrors {
  // ตรวจสอบความถูกต้องและความซ้ำซ้อนของข้อมูลบัญชีในฟอร์ม
  const errors: FormErrors = {};
  const trimmedName = values.fullName.trim();
  const phoneDigits = normalizePhoneDigits(values.phoneNumber);

  if (trimmedName.length < 2) {
    errors.fullName = "กรุณากรอกชื่อ - นามสกุลอย่างน้อย 2 ตัวอักษร";
  }

  if (!phoneDigits) {
    errors.phoneNumber = "กรุณากรอกเบอร์โทรศัพท์";
  } else if (phoneDigits.length < 9 || phoneDigits.length > 10) {
    errors.phoneNumber = "เบอร์โทรศัพท์ต้องมี 9–10 หลัก";
  } else if (
    existingAccounts.some(
      (item) =>
        item.id !== ignoreId &&
        normalizePhoneDigits(item.phoneNumber) === phoneDigits
    )
  ) {
    errors.phoneNumber = "เบอร์โทรศัพท์นี้มีอยู่ในระบบแล้ว";
  }

  if (values.username !== undefined) {
    const trimmedUsername = values.username.trim();
    if (!trimmedUsername) {
      errors.username = "กรุณากรอกชื่อผู้ใช้";
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      errors.username =
        "ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข และ . _ - (3–50 ตัวอักษร)";
    } else if (
      existingAccounts.some(
        (item) =>
          item.id !== ignoreId &&
          item.username.trim().toLowerCase() === trimmedUsername.toLowerCase()
      )
    ) {
      errors.username = "ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว";
    }
  }

  if (values.newPassword && values.newPassword.length > 0) {
    if (values.newPassword.length < 8) {
      errors.newPassword = "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร";
    } else if (values.newPassword.length > 72) {
      errors.newPassword = "รหัสผ่านต้องไม่เกิน 72 ตัวอักษร";
    }
  }

  return errors;
}

function parseCsvLine(line: string): string[] {
  // แยกคอลัมน์จากหนึ่งบรรทัดของไฟล์ CSV โดยรองรับเครื่องหมายคำพูด
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseAccountCsvText(
  text: string,
  role: ManagedAccountRole,
  existingAccounts: readonly AccountItemDTO[],
  requireCommitteePosition = false
): CsvImportRowPreview[] {
  // แปลงข้อความจากไฟล์ CSV เป็นรายการพรีวิวพร้อมตรวจสอบความถูกต้องแต่ละแถว
  const rawLines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length === 0) return [];

  const firstCells = parseCsvLine(rawLines[0] ?? "").map((c) =>
    c.toLowerCase()
  );
  const hasHeader = firstCells.some(
    (cell) =>
      cell.includes("name") ||
      cell.includes("ชื่อ") ||
      cell.includes("phone") ||
      cell.includes("เบอร์") ||
      cell.includes("position") ||
      cell.includes("ตำแหน่ง")
  );

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  const seenPhones = new Set<string>(
    existingAccounts.map((item) => normalizePhoneDigits(item.phoneNumber))
  );
  const takenUsernames = new Set<string>(
    existingAccounts.map((item) => item.username.trim().toLowerCase())
  );
  const validPositions = new Set<string>(COMMITTEE_POSITIONS);

  return dataLines.map((line, index) => {
    const lineNumber = hasHeader ? index + 2 : index + 1;
    const [rawName = "", rawPhone = "", rawPosition = ""] = parseCsvLine(line);
    const fullName = rawName.trim();
    const phoneDigits = normalizePhoneDigits(rawPhone);
    const formattedPhone = formatThaiPhone(rawPhone);
    const trimmedPosition = rawPosition.trim();

    let error: string | null = null;
    if (fullName.length < 2) {
      error = "ชื่อ-นามสกุลไม่ครบถ้วน";
    } else if (phoneDigits.length < 9 || phoneDigits.length > 10) {
      error = "เบอร์โทรศัพท์ต้องมี 9–10 หลัก";
    } else if (seenPhones.has(phoneDigits)) {
      error = "เบอร์โทรศัพท์ซ้ำในระบบหรือในไฟล์";
    } else if (
      requireCommitteePosition &&
      !validPositions.has(trimmedPosition)
    ) {
      error = `ตำแหน่งต้องเป็น ${COMMITTEE_POSITIONS.join(", ")}`;
    }

    let username = "";
    if (!error) {
      seenPhones.add(phoneDigits);
      username = generateAutoUsername(role, formattedPhone, takenUsernames);
      takenUsernames.add(username.toLowerCase());
    }

    return {
      lineNumber,
      fullName,
      phoneNumber: formattedPhone || rawPhone.trim(),
      username,
      committeePosition:
        requireCommitteePosition && validPositions.has(trimmedPosition)
          ? (trimmedPosition as CommitteePosition)
          : undefined,
      error,
    };
  });
}

function downloadAccountCsvTemplate(config: AccountWorkspaceConfig): void {
  // สร้างและดาวน์โหลดไฟล์ CSV ตัวอย่างตามสิทธิ์ของบัญชีที่กำลังจัดการ
  const header = config.enableCommitteePosition
    ? ["full_name", "phone_number", "committee_position"]
    : ["full_name", "phone_number"];
  const rows: ReadonlyArray<readonly string[]> = [
    header,
    ...config.csvSampleRows,
  ];
  const csvContent = "\uFEFF" + rows.map((row) => row.join(",")).join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = config.csvTemplateFileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function AccountFormPanel({
  config,
  existingAccounts,
  editingAccount,
  initialMode = "single",
  isSubmitting,
  onCreateAccount,
  onUpdateAccount,
  onImportCsv,
  onCancelEdit,
  embedded = false,
}: AccountFormPanelProps) {
  // ฟอร์มเพิ่ม/แก้ไขบัญชีรายบุคคล และนำเข้าบัญชีจากไฟล์ CSV
  const [addMode, setAddMode] = React.useState<AddMode>(initialMode);
  const [fullName, setFullName] = React.useState<string>(
    () => editingAccount?.fullName ?? ""
  );
  const [phoneNumber, setPhoneNumber] = React.useState<string>(
    () => editingAccount?.phoneNumber ?? ""
  );
  const [username, setUsername] = React.useState<string>(
    () => editingAccount?.username ?? ""
  );
  const [committeePosition, setCommitteePosition] = React.useState<
    CommitteePosition | ""
  >(() => editingAccount?.committeePosition ?? "");
  const [newPassword, setNewPassword] = React.useState<string>("");
  const [showPassword, setShowPassword] = React.useState<boolean>(false);
  const [errors, setErrors] = React.useState<FormErrors>({});

  const [csvFileName, setCsvFileName] = React.useState<string | null>(null);
  const [csvPreviewRows, setCsvPreviewRows] = React.useState<
    readonly CsvImportRowPreview[]
  >([]);

  const fullNameId = React.useId();
  const phoneId = React.useId();
  const usernameId = React.useId();
  const positionId = React.useId();
  const passwordId = React.useId();

  const isEditMode = editingAccount !== null;
  const requireCommitteePosition = Boolean(config.enableCommitteePosition);

  const takenUsernames = React.useMemo(
    () =>
      new Set<string>(
        existingAccounts.map((item) => item.username.trim().toLowerCase())
      ),
    [existingAccounts]
  );

  // พรีวิวชื่อผู้ใช้ที่ระบบจะสร้างให้อัตโนมัติตอนเพิ่มบัญชีใหม่
  const autoUsernamePreview = React.useMemo(
    () => generateAutoUsername(config.role, phoneNumber, takenUsernames),
    [config.role, phoneNumber, takenUsernames]
  );

  const handleSubmitSingle = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    // ตรวจสอบข้อมูลและส่งฟอร์มสร้างหรือแก้ไขบัญชีรายบุคคล
    event.preventDefault();
    const formattedPhone = formatThaiPhone(phoneNumber);
    const trimmedName = fullName.trim();

    if (editingAccount) {
      const trimmedUsername = username.trim();
      const validationErrors = validateAccountFields(
        {
          fullName: trimmedName,
          phoneNumber: formattedPhone,
          username: trimmedUsername,
          newPassword: newPassword || undefined,
        },
        existingAccounts,
        editingAccount.id
      );
      if (requireCommitteePosition && !committeePosition) {
        validationErrors.committeePosition = "กรุณาเลือกตำแหน่งคณะกรรมการ";
      }
      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors);
        return;
      }

      setErrors({});
      const ok = await onUpdateAccount({
        id: editingAccount.id,
        fullName: trimmedName,
        phoneNumber: formattedPhone,
        username: trimmedUsername,
        committeePosition:
          requireCommitteePosition && committeePosition
            ? committeePosition
            : undefined,
        newPassword: newPassword.length > 0 ? newPassword : undefined,
      });
      if (ok) {
        setNewPassword("");
        onCancelEdit();
      }
      return;
    }

    const validationErrors = validateAccountFields(
      { fullName: trimmedName, phoneNumber: formattedPhone },
      existingAccounts
    );
    if (requireCommitteePosition && !committeePosition) {
      validationErrors.committeePosition = "กรุณาเลือกตำแหน่งคณะกรรมการ";
    }
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const ok = await onCreateAccount({
      fullName: trimmedName,
      phoneNumber: formattedPhone,
      username: autoUsernamePreview,
      committeePosition:
        requireCommitteePosition && committeePosition
          ? committeePosition
          : undefined,
    });
    if (ok) {
      setFullName("");
      setPhoneNumber("");
      setCommitteePosition("");
    }
  };

  const handleSelectCsvFile = (file: File | null) => {
    // อ่านไฟล์ CSV ที่ผู้ใช้เลือกและแปลงเป็นข้อมูลพรีวิวเพื่อตรวจสอบ
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setCsvFileName(file.name);
      setCsvPreviewRows([
        {
          lineNumber: 1,
          fullName: "",
          phoneNumber: "",
          username: "",
          error: "รองรับเฉพาะไฟล์ .csv เท่านั้น",
        },
      ]);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      // เมื่ออ่านไฟล์สำเร็จ ให้แปลงข้อความ CSV และอัปเดตตารางพรีวิว
      const text = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseAccountCsvText(
        text,
        config.role,
        existingAccounts,
        requireCommitteePosition
      );
      setCsvFileName(file.name);
      if (parsed.length === 0) {
        setCsvPreviewRows([
          {
            lineNumber: 1,
            fullName: "",
            phoneNumber: "",
            username: "",
            error: "ไม่พบข้อมูลแถวในไฟล์ CSV",
          },
        ]);
      } else {
        setCsvPreviewRows(parsed);
      }
    };
    reader.onerror = () => {
      // แสดงข้อความผิดพลาดเมื่อไม่สามารถอ่านไฟล์ CSV ได้
      setCsvFileName(file.name);
      setCsvPreviewRows([
        {
          lineNumber: 1,
          fullName: "",
          phoneNumber: "",
          username: "",
          error: "ไม่สามารถอ่านไฟล์ได้ กรุณาลองใหม่อีกครั้ง",
        },
      ]);
    };
    reader.readAsText(file, "utf-8");
  };

  const validCsvRows = React.useMemo(
    () => csvPreviewRows.filter((row) => row.error === null),
    [csvPreviewRows]
  );

  const invalidCsvItems = React.useMemo(
    () =>
      csvPreviewRows
        .filter((row) => row.error !== null)
        .map((row) => ({
          lineNumber: row.lineNumber,
          message: row.error ?? "ข้อมูลไม่ถูกต้อง",
        })),
    [csvPreviewRows]
  );

  const handleConfirmCsvImport = async () => {
    // ยืนยันการนำเข้าเฉพาะแถวข้อมูล CSV ที่ผ่านการตรวจสอบแล้ว
    if (validCsvRows.length === 0) return;
    const ok = await onImportCsv(
      validCsvRows.map((row) => ({
        fullName: row.fullName,
        phoneNumber: row.phoneNumber,
        username: row.username,
        committeePosition: row.committeePosition,
      }))
    );
    if (ok) {
      setCsvFileName(null);
      setCsvPreviewRows([]);
    }
  };

  const singleForm = (
    <form onSubmit={handleSubmitSingle} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label
          htmlFor={fullNameId}
          className="font-secondary text-xs font-medium text-slate-700"
        >
          ชื่อ - นามสกุล
        </Label>
        <Input
          id={fullNameId}
          type="text"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (errors.fullName) {
              setErrors((prev) => ({ ...prev, fullName: undefined }));
            }
          }}
          placeholder="กรอกชื่อ - นามสกุล"
          className={DRAWER_INPUT_CLASS}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? `${fullNameId}-error` : undefined}
        />
        {errors.fullName ? (
          <p
            id={`${fullNameId}-error`}
            role="alert"
            className="font-secondary text-xs text-destructive"
          >
            {errors.fullName}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor={phoneId}
          className="font-secondary text-xs font-medium text-slate-700"
        >
          เบอร์โทรศัพท์
        </Label>
        <Input
          id={phoneId}
          type="tel"
          inputMode="tel"
          required
          autoComplete="tel"
          value={phoneNumber}
          onChange={(e) => {
            setPhoneNumber(formatThaiPhone(e.target.value));
            if (errors.phoneNumber) {
              setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
            }
          }}
          placeholder="081-234-5678"
          className={`${DRAWER_INPUT_CLASS} tabular-nums`}
          aria-invalid={Boolean(errors.phoneNumber)}
          aria-describedby={errors.phoneNumber ? `${phoneId}-error` : undefined}
        />
        {errors.phoneNumber ? (
          <p
            id={`${phoneId}-error`}
            role="alert"
            className="font-secondary text-xs text-destructive"
          >
            {errors.phoneNumber}
          </p>
        ) : null}
      </div>

      {requireCommitteePosition ? (
        <div className="space-y-1.5">
          <Label
            htmlFor={positionId}
            className="font-secondary text-xs font-medium text-slate-700"
          >
            ตำแหน่งคณะกรรมการ
          </Label>
          <Select
            value={committeePosition}
            onValueChange={(value) => {
              if (
                value === "ประธาน" ||
                value === "รองประธาน" ||
                value === "เหรัญญิก"
              ) {
                setCommitteePosition(value);
                if (errors.committeePosition) {
                  setErrors((prev) => ({
                    ...prev,
                    committeePosition: undefined,
                  }));
                }
              }
            }}
          >
            <SelectTrigger
              id={positionId}
              aria-invalid={Boolean(errors.committeePosition)}
              className="h-10 w-full rounded-lg border-slate-200/90 bg-white px-3 font-secondary text-sm text-slate-900"
            >
              <SelectValue placeholder="เลือกตำแหน่งคณะกรรมการ" />
            </SelectTrigger>
            <SelectContent>
              {COMMITTEE_POSITIONS.map((position) => (
                <SelectItem key={position} value={position}>
                  {position}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.committeePosition ? (
            <p
              id={`${positionId}-error`}
              role="alert"
              className="font-secondary text-xs text-destructive"
            >
              {errors.committeePosition}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Create Mode: Auto-generated Username Preview / Edit Mode: Editable Username + Optional New Password */}
      {isEditMode ? (
        <>
          <div className="space-y-1.5">
            <Label
              htmlFor={usernameId}
              className="font-secondary text-xs font-medium text-slate-700"
            >
              ชื่อผู้ใช้ (Username)
            </Label>
            <Input
              id={usernameId}
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errors.username) {
                  setErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
              placeholder={`${config.role}_1234`}
              className={`${DRAWER_INPUT_CLASS} font-mono`}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={
                errors.username ? `${usernameId}-error` : undefined
              }
            />
            {errors.username ? (
              <p
                id={`${usernameId}-error`}
                role="alert"
                className="font-secondary text-xs text-destructive"
              >
                {errors.username}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor={passwordId}
              className="font-secondary text-xs font-medium text-slate-700"
            >
              ตั้งรหัสผ่านใหม่{" "}
              <span className="font-normal text-slate-400">(ไม่บังคับ)</span>
            </Label>
            <div className="relative">
              <Input
                id={passwordId}
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errors.newPassword) {
                    setErrors((prev) => ({ ...prev, newPassword: undefined }));
                  }
                }}
                placeholder="เว้นว่างไว้หากไม่เปลี่ยนรหัสผ่าน"
                className={`${DRAWER_INPUT_CLASS} pr-10`}
                aria-invalid={Boolean(errors.newPassword)}
                aria-describedby={
                  errors.newPassword
                    ? `${passwordId}-error`
                    : `${passwordId}-helper`
                }
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.newPassword ? (
              <p
                id={`${passwordId}-error`}
                role="alert"
                className="font-secondary text-xs text-destructive"
              >
                {errors.newPassword}
              </p>
            ) : (
              <p
                id={`${passwordId}-helper`}
                className="font-secondary text-xs text-slate-500"
              >
                กำหนดได้อย่างน้อย 8 ตัวอักษร (สูงสุด 72 ตัวอักษร)
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/75 px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-600">
              <Sparkles
                className="size-3.5 text-brand-blue"
                aria-hidden="true"
              />
              <span>ชื่อผู้ใช้ (สร้างให้อัตโนมัติ)</span>
            </span>
            <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-900 ring-1 ring-slate-200/80">
              @{autoUsernamePreview}
            </span>
          </div>
          <p className="mt-1.5 font-secondary text-xs text-slate-500">
            ระบบจะสร้างชื่อผู้ใช้ให้โดยอัตโนมัติ ผู้ใช้งานสามารถเปลี่ยนภายหลังได้เอง
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 pt-3">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="h-10 w-full rounded-lg font-semibold"
        >
          {isEditMode
            ? isSubmitting
              ? "กำลังบันทึก..."
              : "บันทึกการเปลี่ยนแปลง"
            : isSubmitting
              ? "กำลังเพิ่ม..."
              : config.submitCreateLabel}
        </Button>

        {isEditMode ? (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={onCancelEdit}
            className="h-9 w-full rounded-lg border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            ยกเลิก
          </Button>
        ) : null}
      </div>
    </form>
  );

  const formContent = (
    <div className="flex flex-col gap-5">
      {!embedded ? (
        <div className="border-b border-slate-200/80 pb-4">
          <h2 className="font-primary text-base font-bold tracking-tight text-slate-950">
            {isEditMode ? config.editPanelTitle : config.addPanelTitle}
          </h2>
          {isEditMode ? (
            <p className="mt-1 font-secondary text-xs text-slate-500">
              {editingAccount.fullName}
            </p>
          ) : null}
        </div>
      ) : null}

      {isEditMode ? (
        singleForm
      ) : (
        <Tabs
          value={addMode}
          onValueChange={(value) => {
            if (value === "single" || value === "csv") {
              setAddMode(value);
            }
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="single">ทีละคน</TabsTrigger>
            <TabsTrigger value="csv">นำเข้าไฟล์ CSV</TabsTrigger>
          </TabsList>

          <TabsContent value="single" className="mt-5">
            {singleForm}
          </TabsContent>

          <TabsContent value="csv" className="mt-5">
            <CsvDropzone
              fileName={csvFileName}
              validCount={validCsvRows.length}
              invalidItems={invalidCsvItems}
              helperColumnsText={
                requireCommitteePosition
                  ? "คอลัมน์: full_name, phone_number, committee_position (ประธาน / รองประธาน / เหรัญญิก)"
                  : "คอลัมน์: full_name, phone_number (ระบบสร้าง username ให้อัตโนมัติ)"
              }
              submitLabel={`นำเข้า ${validCsvRows.length} คน`}
              isSubmitting={isSubmitting}
              onSelectFile={handleSelectCsvFile}
              onClearFile={() => {
                setCsvFileName(null);
                setCsvPreviewRows([]);
              }}
              onDownloadTemplate={() => downloadAccountCsvTemplate(config)}
              onConfirmImport={handleConfirmCsvImport}
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );

  if (embedded) {
    return formContent;
  }

  return (
    <div className="rounded-lg border border-slate-200/80 bg-white p-5">
      {formContent}
    </div>
  );
}

export function AccountFormPanelSkeleton() {
  // แสดงโครงร่างระหว่างรอโหลดฟอร์มจัดการบัญชี
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white p-5">
      <Skeleton className="h-5 w-28 rounded" />
      <Skeleton className="mt-4 h-9 w-full rounded-lg" />
      <div className="mt-5 space-y-4">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="mt-2 h-10 w-full rounded-lg" />
      </div>
    </div>
  );
}
