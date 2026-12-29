"use client";

import { useRef, useState } from "react";
import {
  Flag,
  Grid2x2,
  MapPin,
  MoreHorizontal,
  Sparkles,
  Upload,
  Wrench,
  X,
  Zap,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Card } from "@/app/components/ui/Card";
import { Input } from "@/app/components/ui/input";
import { RichTextEditor } from "@/app/components/ui/RichTextEditor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { cn } from "@/lib/utils";
import type { PublicFacilityOptionDTO } from "@/types/facility";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_DESCRIPTION_LENGTH = 500;
const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/jpg"]);
const ISSUE_CATEGORIES = [
  { label: "อุปกรณ์ชำรุด", icon: Wrench },
  { label: "พื้นสนาม/ตาข่าย", icon: Grid2x2 },
  { label: "ไฟฟ้า/แสงสว่าง", icon: Zap },
  { label: "ความสะอาด", icon: Sparkles },
  { label: "อื่นๆ", icon: MoreHorizontal },
] as const;

export interface ReportFormSubmitPayload {
  readonly facilityId: number;
  readonly title: string;
  readonly description: string;
  readonly file: File | null;
  readonly category: string;
}

interface ReportFormCardProps {
  readonly facilities: readonly PublicFacilityOptionDTO[];
  readonly onSubmit: (payload: ReportFormSubmitPayload) => Promise<boolean> | boolean;
  readonly isSubmitting?: boolean;
}

export function ReportFormCard({
  facilities,
  onSubmit,
  isSubmitting = false,
}: ReportFormCardProps) {
  // การ์ดแบบฟอร์มแจ้งปัญหาพร้อมตัวเลือกหมวดหมู่ สนามจริงจากฐานข้อมูล Rich Text Editor และอัปโหลดรูปภาพ
  const [category, setCategory] = useState<string>(ISSUE_CATEGORIES[0].label);
  const [customCategory, setCustomCategory] = useState("");
  const [customCategoryError, setCustomCategoryError] = useState<string | null>(null);
  const [facilityId, setFacilityId] = useState<string>("");
  const [facilityError, setFacilityError] = useState<string | null>(null);
  const [descriptionHtml, setDescriptionHtml] = useState("");
  const [descriptionText, setDescriptionText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customCategoryRef = useRef<HTMLInputElement>(null);
  const facilitySelectRef = useRef<HTMLButtonElement>(null);
  const descriptionRef = useRef<HTMLDivElement>(null);

  const isOtherCategory = category === "อื่นๆ";
  const facilitySelectItems = facilities.map((facility) => ({
    value: String(facility.id),
    label: `${facility.name} (${facility.sportType})${
      facility.status === "maintenance" ? " — ปิดปรับปรุง" : ""
    }`,
  }));

  const handleFileSelect = (file: File | null) => {
    // ตรวจสอบชนิดและขนาดไฟล์รูปภาพที่เลือกแล้วสร้าง URL สำหรับแสดงตัวอย่าง
    setFileError(null);
    if (!file) return;

    if (!ACCEPTED_TYPES.has(file.type)) {
      setFileError("รองรับเฉพาะไฟล์รูปภาพ PNG หรือ JPG เท่านั้น (กรุณาเลือกไฟล์ใหม่)");
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError("ขนาดไฟล์ต้องไม่เกิน 10MB (กรุณาย่อขนาดภาพหรือถ่ายใหม่)");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearFile = () => {
    // ล้างไฟล์รูปภาพที่เลือกและคืนหน่วยความจำของ preview URL
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    // เปิดสถานะลากไฟล์เหนือพื้นที่อัปโหลด
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    // ปิดสถานะลากไฟล์เมื่อเคอร์เซอร์ออกจากพื้นที่อัปโหลด
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    // รับไฟล์รูปภาพจากการลากวางและส่งไปตรวจสอบ
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files[0] ?? null;
    handleFileSelect(droppedFile);
  };

  const submitForm = async () => {
    // ตรวจสอบข้อมูลทุกช่องพร้อมกันเหมือนฟอร์มสมัครสมาชิก แล้วแสดง error ใต้ช่องที่ยังไม่กรอก
    const nextCustomCategoryError =
      isOtherCategory && !customCategory.trim()
        ? "กรุณาระบุประเภทปัญหาอื่นๆ"
        : null;

    const parsedFacilityId = Number.parseInt(facilityId, 10);
    const nextFacilityError =
      !Number.isSafeInteger(parsedFacilityId) || parsedFacilityId <= 0
        ? "กรุณาเลือกสถานที่สนามที่พบปัญหา"
        : null;

    const trimmed = descriptionText.trim();
    const nextDescriptionError = !trimmed
      ? "กรุณากรอกรายละเอียดข้อขัดข้องก่อนส่งเรื่อง"
      : null;

    setCustomCategoryError(nextCustomCategoryError);
    setFacilityError(nextFacilityError);
    setDescriptionError(nextDescriptionError);

    if (nextCustomCategoryError || nextFacilityError || nextDescriptionError) {
      if (nextCustomCategoryError) {
        customCategoryRef.current?.focus();
      } else if (nextFacilityError) {
        facilitySelectRef.current?.focus();
      } else {
        descriptionRef.current?.focus();
      }
      return;
    }

    setFileError(null);

    const resolvedCategory = isOtherCategory ? customCategory.trim() : category;
    const succeeded = await onSubmit({
      facilityId: parsedFacilityId,
      title: resolvedCategory,
      description: descriptionHtml || trimmed,
      file: selectedFile,
      category: resolvedCategory,
    });

    if (!succeeded) return;

    setCategory(ISSUE_CATEGORIES[0].label);
    setCustomCategory("");
    setFacilityId("");
    setDescriptionHtml("");
    setDescriptionText("");
    handleClearFile();
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    // ป้องกันการรีเฟรชหน้าและเรียกส่งฟอร์มแจ้งปัญหา
    event.preventDefault();
    void submitForm();
  };

  return (
    <Card
      variant="default"
      size="auto"
      className="rounded-[22px] border border-slate-100 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)] sm:p-7"
    >
      <div className="mb-5 flex items-start gap-3 border-b border-slate-100 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-blue">
          <Flag className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-primary text-lg font-bold text-slate-900">
            แบบฟอร์มแจ้งปัญหา
          </h2>
          <p className="font-secondary text-xs text-slate-500">
            ระบุประเภท สถานที่ และแนบภาพถ่ายเพื่อให้ทีมงานตรวจสอบได้เร็วขึ้น
          </p>
        </div>
      </div>

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="font-secondary text-sm font-medium text-slate-600">
            ประเภทปัญหา
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="ประเภทปัญหา">
            {ISSUE_CATEGORIES.map(({ label, icon: Icon }) => {
              const isSelected = category === label;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setCategory(label);
                    if (label !== "อื่นๆ") {
                      setCustomCategoryError(null);
                    }
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-secondary text-xs font-medium transition-all",
                    isSelected
                      ? "border-brand-blue bg-brand-blue text-white shadow-xs"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {isOtherCategory ? (
            <div className="mt-1.5 flex flex-col gap-1.5">
              <label
                htmlFor="issue-custom-category"
                className="font-secondary text-xs font-medium text-slate-600"
              >
                ระบุประเภทปัญหา <span className="text-red-500">*</span>
              </label>
              <Input
                ref={customCategoryRef}
                id="issue-custom-category"
                name="customCategory"
                type="text"
                required
                aria-invalid={Boolean(customCategoryError)}
                aria-describedby={customCategoryError ? "issue-custom-category-error" : undefined}
                value={customCategory}
                onChange={(event) => {
                  setCustomCategory(event.target.value);
                  if (customCategoryError) setCustomCategoryError(null);
                }}
                placeholder="เช่น น้ำไม่ไหล, ตู้ล็อกเกอร์เสีย, ประตูห้องน้ำล็อกไม่ได้"
              />
              {customCategoryError ? (
                <p
                  id="issue-custom-category-error"
                  role="alert"
                  className="font-secondary text-xs text-destructive"
                >
                  {customCategoryError}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <label
            htmlFor="issue-facility"
            className="font-secondary text-sm font-medium text-slate-700"
          >
            สถานที่ / สนามที่พบปัญหา <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3.5 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Select
              value={facilityId || null}
              items={facilitySelectItems}
              onValueChange={(nextValue) => {
                setFacilityId(nextValue ?? "");
                if (facilityError) setFacilityError(null);
              }}
            >
              <SelectTrigger
                ref={facilitySelectRef}
                id="issue-facility"
                aria-invalid={Boolean(facilityError)}
                aria-describedby={facilityError ? "issue-facility-error" : undefined}
                className={cn(
                  "h-11 w-full rounded-[12px] border border-slate-200/80 bg-slate-100/85 py-2 pr-3.5 pl-10 font-secondary text-sm font-normal transition-[color,background-color,border-color,box-shadow] duration-200 hover:border-slate-300 hover:bg-slate-100/85 focus-visible:border-brand-blue focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand-blue/20 aria-invalid:border-destructive aria-invalid:bg-white aria-invalid:ring-3 aria-invalid:ring-destructive/15",
                  facilityId ? "text-slate-900" : "text-slate-600"
                )}
              >
                <SelectValue
                  placeholder={
                    facilities.length > 0
                      ? "-- เลือกสนามที่พบปัญหา --"
                      : "ไม่พบข้อมูลสนามในระบบ"
                  }
                />
              </SelectTrigger>
              <SelectContent
                align="start"
                className="w-[var(--anchor-width)] max-h-64 overflow-y-auto rounded-[12px]"
              >
                {facilitySelectItems.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                    className="py-2 text-sm font-normal"
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {facilityError ? (
            <p
              id="issue-facility-error"
              role="alert"
              className="font-secondary text-xs text-destructive"
            >
              {facilityError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="issue-description"
              className="font-secondary text-sm font-medium text-slate-700"
            >
              รายละเอียดข้อขัดข้อง <span className="text-red-500">*</span>
            </label>
            <span className="font-secondary text-xs text-slate-400">
              {descriptionText.length}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
          <RichTextEditor
            id="issue-description"
            editorRef={descriptionRef}
            value={descriptionHtml}
            maxLength={MAX_DESCRIPTION_LENGTH}
            invalid={Boolean(descriptionError)}
            describedBy={descriptionError ? "issue-description-error" : undefined}
            onChange={(htmlValue, plainText) => {
              setDescriptionHtml(htmlValue);
              setDescriptionText(plainText);
              if (descriptionError) setDescriptionError(null);
            }}
            onSubmitShortcut={submitForm}
            placeholder="อธิบายสิ่งที่พบ เช่น ตาข่ายขาดบริเวณกลางคอร์ท (กด Ctrl+Enter เพื่อส่ง)"
          />
          {descriptionError ? (
            <p
              id="issue-description-error"
              role="alert"
              className="font-secondary text-xs text-destructive"
            >
              {descriptionError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="อัปโหลดรูปถ่ายสภาพความเสียหาย"
            aria-describedby={fileError ? "issue-file-error" : undefined}
            className={cn(
              "relative flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors",
              fileError
                ? "border-destructive bg-white ring-3 ring-destructive/15"
                : isDragging
                  ? "border-brand-blue bg-blue-50"
                  : "border-brand-blue/40 bg-blue-50/50 hover:border-brand-blue/60 hover:bg-blue-50/80"
            )}
          >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              handleFileSelect(file);
            }}
          />

          {previewUrl && selectedFile ? (
            <div
              className="flex w-full flex-col items-center gap-3"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="relative overflow-hidden rounded-xl border border-blue-200 bg-white p-1 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={selectedFile.name}
                  className="max-h-32 w-auto rounded-lg object-contain"
                />
                <button
                  type="button"
                  onClick={handleClearFile}
                  aria-label="ลบรูปภาพที่เลือก"
                  className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-red-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="max-w-full truncate font-secondary text-xs font-medium text-slate-700">
                {selectedFile.name}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload
                className="h-6 w-6 text-brand-blue"
                strokeWidth={2}
                aria-hidden="true"
              />
              <p className="font-secondary text-sm font-semibold text-brand-blue">
                อัปโหลดรูปถ่ายสภาพความเสียหาย
              </p>
              <p className="font-secondary text-xs text-slate-500">
                PNG / JPG ไม่เกิน 10MB
              </p>
            </div>
          )}
          </div>
          {fileError ? (
            <p
              id="issue-file-error"
              role="alert"
              className="font-secondary text-xs text-destructive"
            >
              {fileError}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="full"
          disabled={isSubmitting}
          className="h-12 rounded-xl bg-brand-yellow font-primary text-sm font-bold text-slate-900 shadow-none hover:bg-brand-yellow/90 disabled:opacity-60"
        >
          {isSubmitting ? "กำลังส่งเรื่อง..." : "ส่งเรื่องแจ้งปัญหา"}
        </Button>
      </form>
    </Card>
  );
}
