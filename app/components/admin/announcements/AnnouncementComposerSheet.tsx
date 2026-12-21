"use client";

import * as React from "react";
import {
  Cloud,
  CloudCheck,
  FileText,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { RichTextEditor } from "@/app/components/ui/RichTextEditor";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { uploadFormFile } from "@/lib/api-client";
import { notify } from "@/lib/notify";
import { extractPlainText, sanitizeRichTextHtml } from "@/lib/sanitize-html";
import { cn } from "@/lib/utils";
import type {
  AnnouncementItemDTO,
  AnnouncementLocalDraft,
  UploadedAnnouncementFileDTO,
} from "@/types/announcement";

export const ANNOUNCEMENT_DRAFT_STORAGE_KEY =
  "sfm:admin:announcement:draft:v1";

const DRAFT_UPDATED_EVENT = "sfm:announcement-draft-updated";
const MAX_PLAIN_TEXT_LENGTH = 3_000;
const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const AUTOSAVE_DELAY_MS = 600;

function notifyDraftUpdated(): void {
  // แจ้งเตือนหน้าจออื่นหรือ hook ให้รู้ว่าฉบับร่างใน localStorage มีการเปลี่ยนแปลง
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DRAFT_UPDATED_EVENT));
}

export function subscribeAnnouncementDraft(callback: () => void): () => void {
  // สมัครรับฟังการเปลี่ยนแปลงฉบับร่างประกาศทั้งจากแท็บเดียวกันและแท็บอื่น
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    // อัปเดตเมื่อคีย์ฉบับร่างประกาศใน localStorage เปลี่ยนแปลง
    if (event.key === null || event.key === ANNOUNCEMENT_DRAFT_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DRAFT_UPDATED_EVENT, callback);
  return () => {
    // ยกเลิกการรับฟังเมื่อคอมโพเนนต์ถูกถอดออก
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DRAFT_UPDATED_EVENT, callback);
  };
}

export function readAnnouncementDraftRaw(): string | null {
  // อ่านข้อมูลดิบของฉบับร่างประกาศจาก localStorage
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ANNOUNCEMENT_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseAnnouncementDraftRaw(
  raw: string | null
): AnnouncementLocalDraft | null {
  // แปลงและตรวจสอบความถูกต้องของข้อมูลฉบับร่างที่อ่านมาจาก localStorage
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;

    const record = parsed as Record<string, unknown>;
    const descriptionHtml =
      typeof record.descriptionHtml === "string"
        ? sanitizeRichTextHtml(record.descriptionHtml)
        : "";
    const savedAt =
      typeof record.savedAt === "string"
        ? record.savedAt
        : new Date().toISOString();

    const attachments: UploadedAnnouncementFileDTO[] = [];
    if (Array.isArray(record.attachments)) {
      for (const item of record.attachments) {
        if (typeof item !== "object" || item === null) continue;
        const f = item as Record<string, unknown>;
        if (
          typeof f.filePath === "string" &&
          typeof f.fileName === "string" &&
          (f.kind === "image" || f.kind === "pdf")
        ) {
          attachments.push({
            filePath: f.filePath,
            fileName: f.fileName,
            kind: f.kind,
          });
        }
      }
    }

    const plainText = extractPlainText(descriptionHtml);
    if (plainText.length === 0 && attachments.length === 0) {
      return null;
    }

    return { descriptionHtml, attachments, savedAt };
  } catch {
    return null;
  }
}

export function readAnnouncementDraft(): AnnouncementLocalDraft | null {
  // อ่านและแปลงฉบับร่างประกาศที่บันทึกไว้ในเครื่อง
  return parseAnnouncementDraftRaw(readAnnouncementDraftRaw());
}

export function clearAnnouncementDraft(): void {
  // ลบฉบับร่างประกาศออกจาก localStorage
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ANNOUNCEMENT_DRAFT_STORAGE_KEY);
    notifyDraftUpdated();
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function writeAnnouncementDraft(draft: AnnouncementLocalDraft): boolean {
  // บันทึกฉบับร่างประกาศลง localStorage
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      ANNOUNCEMENT_DRAFT_STORAGE_KEY,
      JSON.stringify(draft)
    );
    notifyDraftUpdated();
    return true;
  } catch {
    return false;
  }
}

function formatDraftTime(iso: string): string {
  // แปลงเวลาที่บันทึกฉบับร่างเป็นรูปแบบชั่วโมง:นาที
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

type AutosaveStatus = "idle" | "saving" | "saved";

interface InitialComposerState {
  readonly descriptionHtml: string;
  readonly plainText: string;
  readonly attachments: readonly UploadedAnnouncementFileDTO[];
  readonly autosaveStatus: AutosaveStatus;
  readonly lastSavedAt: string | null;
}

function resolveInitialState(
  editingPost: AnnouncementItemDTO | null
): InitialComposerState {
  // กำหนดค่าเริ่มต้นของฟอร์มจากประกาศที่กำลังแก้ไขหรือจากฉบับร่างที่บันทึกไว้
  if (editingPost) {
    const cleanHtml = sanitizeRichTextHtml(editingPost.descriptionHtml);
    return {
      descriptionHtml: cleanHtml,
      plainText: extractPlainText(cleanHtml),
      attachments: editingPost.attachments.map((item) => ({
        filePath: item.filePath,
        fileName: item.fileName,
        kind: item.kind,
      })),
      autosaveStatus: "idle",
      lastSavedAt: null,
    };
  }

  const draft = readAnnouncementDraft();
  if (draft) {
    return {
      descriptionHtml: draft.descriptionHtml,
      plainText: extractPlainText(draft.descriptionHtml),
      attachments: draft.attachments,
      autosaveStatus: "saved",
      lastSavedAt: draft.savedAt,
    };
  }

  return {
    descriptionHtml: "",
    plainText: "",
    attachments: [],
    autosaveStatus: "idle",
    lastSavedAt: null,
  };
}

interface ComposerFormBodyProps {
  readonly editingPost: AnnouncementItemDTO | null;
  readonly submitting: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (payload: {
    readonly descriptionHtml: string;
    readonly filePaths: readonly string[];
  }) => Promise<boolean>;
}

function ComposerFormBody({
  editingPost,
  submitting,
  onClose,
  onSubmit,
}: ComposerFormBodyProps) {
  // เนื้อหาฟอร์มสร้าง/แก้ไขประกาศพร้อมระบบบันทึกฉบับร่างอัตโนมัติและอัปโหลดไฟล์แนบ
  const isEditMode = editingPost !== null;
  const editorRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const autosaveTimerRef = React.useRef<number | null>(null);

  const [initialState] = React.useState<InitialComposerState>(() =>
    resolveInitialState(editingPost)
  );
  const [descriptionHtml, setDescriptionHtml] = React.useState<string>(
    initialState.descriptionHtml
  );
  const [plainText, setPlainText] = React.useState<string>(
    initialState.plainText
  );
  const [attachments, setAttachments] = React.useState<
    readonly UploadedAnnouncementFileDTO[]
  >(initialState.attachments);
  const [uploadingCount, setUploadingCount] = React.useState<number>(0);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = React.useState<AutosaveStatus>(
    initialState.autosaveStatus
  );
  const [lastSavedAt, setLastSavedAt] = React.useState<string | null>(
    initialState.lastSavedAt
  );

  // Hydrate initial HTML into unmodified RichTextEditor DOM once on mount
  React.useEffect(() => {
    // ใส่ HTML เริ่มต้นลงใน RichTextEditor เมื่อเปิดฟอร์มครั้งแรก
    const initialHtml = initialState.descriptionHtml;
    if (!initialHtml) return;

    const frameId = window.requestAnimationFrame(() => {
      // รอให้ DOM ของตัวแก้ไขพร้อมก่อนกำหนดเนื้อหา
      const el = editorRef.current;
      if (el && el.innerHTML !== initialHtml) {
        el.innerHTML = initialHtml;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [initialState.descriptionHtml]);

  // Clean up pending autosave timer on unmount
  React.useEffect(() => {
    // ล้างตัวตั้งเวลาบันทึกฉบับร่างอัตโนมัติเมื่อปิดฟอร์ม
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  const scheduleDraftAutosave = React.useCallback(
    (
      nextHtml: string,
      nextPlain: string,
      nextAttachments: readonly UploadedAnnouncementFileDTO[]
    ) => {
      // หน่วงเวลาเพื่อบันทึกฉบับร่างลง localStorage อัตโนมัติระหว่างพิมพ์
      if (isEditMode) return;

      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      if (nextPlain.trim().length === 0 && nextAttachments.length === 0) {
        clearAnnouncementDraft();
        setAutosaveStatus("idle");
        setLastSavedAt(null);
        return;
      }

      setAutosaveStatus("saving");
      autosaveTimerRef.current = window.setTimeout(() => {
        const nowIso = new Date().toISOString();
        const saved = writeAnnouncementDraft({
          descriptionHtml: sanitizeRichTextHtml(nextHtml),
          attachments: nextAttachments,
          savedAt: nowIso,
        });
        if (saved) {
          setAutosaveStatus("saved");
          setLastSavedAt(nowIso);
        } else {
          setAutosaveStatus("idle");
        }
        autosaveTimerRef.current = null;
      }, AUTOSAVE_DELAY_MS);
    },
    [isEditMode]
  );

  const handleFilesSelected = async (fileList: FileList | null) => {
    // ตรวจสอบจำนวน/ขนาดไฟล์ที่เลือกและอัปโหลดขึ้นเซิร์ฟเวอร์ทีละไฟล์
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const availableSlots = MAX_FILES - attachments.length;

    if (availableSlots <= 0) {
      notify.warning(`แนบไฟล์ได้สูงสุด ${MAX_FILES} ไฟล์ต่อประกาศ`);
      return;
    }

    const toUpload = incoming.slice(0, availableSlots);
    if (incoming.length > availableSlots) {
      notify.warning(
        `เลือกไฟล์เกินจำนวนที่กำหนด จะอัปโหลด ${availableSlots} ไฟล์แรกเท่านั้น`
      );
    }

    const validFiles: File[] = [];
    for (const file of toUpload) {
      if (file.size > MAX_FILE_BYTES) {
        notify.error(`ไฟล์ "${file.name}" มีขนาดเกิน 10MB`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    setUploadingCount((prev) => prev + validFiles.length);
    setFormError(null);

    const uploadedResults: UploadedAnnouncementFileDTO[] = [];
    for (const file of validFiles) {
      const res = await uploadFormFile<UploadedAnnouncementFileDTO>(
        "/api/admin/announcements/upload",
        file,
        "file"
      );
      if (res.ok) {
        uploadedResults.push(res.data);
      } else {
        notify.error(`อัปโหลด "${file.name}" ไม่สำเร็จ`, {
          description: res.message,
        });
      }
      setUploadingCount((prev) => Math.max(0, prev - 1));
    }

    if (uploadedResults.length > 0) {
      const existingPaths = new Set(attachments.map((item) => item.filePath));
      const uniqueNew = uploadedResults.filter(
        (item) => !existingPaths.has(item.filePath)
      );
      const nextAttachments = [...attachments, ...uniqueNew];
      setAttachments(nextAttachments);
      scheduleDraftAutosave(descriptionHtml, plainText, nextAttachments);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveAttachment = (filePath: string) => {
    // ลบไฟล์แนบที่เลือกออกจากรายการและอัปเดตฉบับร่าง
    const nextAttachments = attachments.filter(
      (item) => item.filePath !== filePath
    );
    setAttachments(nextAttachments);
    scheduleDraftAutosave(descriptionHtml, plainText, nextAttachments);
  };

  const handleClearDraft = () => {
    // ล้างเนื้อหา ไฟล์แนบ และฉบับร่างทั้งหมดในฟอร์มสร้างประกาศ
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    clearAnnouncementDraft();
    setDescriptionHtml("");
    setPlainText("");
    setAttachments([]);
    setFormError(null);
    setAutosaveStatus("idle");
    setLastSavedAt(null);

    const el = editorRef.current;
    if (el) {
      el.innerHTML = "";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  const handlePublish = async () => {
    // ตรวจสอบเนื้อหา ฆ่าเชื้อ HTML และส่งประกาศเพื่อบันทึกหรือเผยแพร่
    if (submitting || uploadingCount > 0) return;

    const cleanHtml = sanitizeRichTextHtml(descriptionHtml);
    const cleanPlain = extractPlainText(cleanHtml);

    if (cleanPlain.length === 0 && attachments.length === 0) {
      setFormError("กรุณาเขียนรายละเอียดประกาศหรือแนบไฟล์อย่างน้อย 1 รายการ");
      editorRef.current?.focus();
      return;
    }

    setFormError(null);
    const succeeded = await onSubmit({
      descriptionHtml: cleanHtml,
      filePaths: attachments.map((item) => item.filePath),
    });

    if (succeeded && !isEditMode) {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      clearAnnouncementDraft();
    }
  };

  const imageList = attachments.filter((item) => item.kind === "image");
  const pdfList = attachments.filter((item) => item.kind === "pdf");
  const hasContent = plainText.trim().length > 0 || attachments.length > 0;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handlePublish();
      }}
      className="flex min-h-full flex-col gap-5"
    >
      {/* Canva-style Autosave Status Strip (Create mode only) */}
      {!isEditMode ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 font-secondary text-xs text-slate-600"
          >
            {autosaveStatus === "saving" ? (
              <>
                <Loader2
                  className="size-3.5 animate-spin text-brand-blue"
                  aria-hidden="true"
                />
                <span>กำลังบันทึกฉบับร่าง...</span>
              </>
            ) : autosaveStatus === "saved" && lastSavedAt ? (
              <>
                <CloudCheck
                  className="size-4 text-emerald-600"
                  aria-hidden="true"
                />
                <span>
                  บันทึกฉบับร่างอัตโนมัติแล้ว · {formatDraftTime(lastSavedAt)} น.
                </span>
              </>
            ) : (
              <>
                <Cloud className="size-3.5 text-slate-400" aria-hidden="true" />
                <span>ฉบับร่างจะถูกบันทึกอัตโนมัติบนเครื่องนี้</span>
              </>
            )}
          </div>

          {hasContent ? (
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-secondary text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>ล้างฉบับร่าง</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* RichText Description Field (Reuses existing RichTextEditor unmodified) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="announcement-richtext-editor"
            className="font-secondary text-sm font-medium text-slate-800"
          >
            รายละเอียดประกาศ
          </label>
          <span className="font-secondary text-xs tabular-nums text-slate-500">
            {plainText.length.toLocaleString("th-TH")} /{" "}
            {MAX_PLAIN_TEXT_LENGTH.toLocaleString("th-TH")}
          </span>
        </div>

        <RichTextEditor
          id="announcement-richtext-editor"
          value={descriptionHtml}
          onChange={(htmlValue, nextPlain) => {
            setDescriptionHtml(htmlValue);
            setPlainText(nextPlain);
            if (formError) setFormError(null);
            scheduleDraftAutosave(htmlValue, nextPlain, attachments);
          }}
          onSubmitShortcut={() => {
            void handlePublish();
          }}
          placeholder="เขียนข่าวสาร ประกาศปิดปรับปรุง หรือกิจกรรมสำหรับประชาชน..."
          maxLength={MAX_PLAIN_TEXT_LENGTH}
          invalid={formError !== null}
          describedBy={formError ? "announcement-form-error" : undefined}
          editorRef={editorRef}
        />

        {formError ? (
          <p
            id="announcement-form-error"
            role="alert"
            className="font-secondary text-xs font-medium text-destructive"
          >
            {formError}
          </p>
        ) : (
          <p className="font-secondary text-xs text-slate-500">
            กด Ctrl + Enter (หรือ Cmd + Enter) เพื่อเผยแพร่ทันที
          </p>
        )}
      </div>

      {/* Multi-file Dropzone */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-secondary text-sm font-medium text-slate-800">
            รูปภาพและเอกสารแนบ
          </span>
          <span className="font-secondary text-xs tabular-nums text-slate-500">
            {attachments.length} / {MAX_FILES} ไฟล์
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,application/pdf"
          multiple
          onChange={(event) => {
            void handleFilesSelected(event.target.files);
          }}
          className="sr-only"
          id="announcement-file-input"
        />

        <label
          htmlFor="announcement-file-input"
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            void handleFilesSelected(event.dataTransfer.files);
          }}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-5 py-7 text-center transition-colors duration-150",
            isDragging
              ? "border-brand-blue bg-brand-blue/5"
              : "border-slate-300 bg-slate-50/70 hover:border-brand-blue/60 hover:bg-slate-50",
            attachments.length >= MAX_FILES && "pointer-events-none opacity-55"
          )}
        >
          <div className="flex size-10 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">
            {uploadingCount > 0 ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-0.5">
            <p className="font-primary text-sm font-semibold text-slate-800">
              {uploadingCount > 0
                ? `กำลังอัปโหลด ${uploadingCount} ไฟล์...`
                : "คลิกหรือลากไฟล์มาวางเพื่ออัปโหลด"}
            </p>
            <p className="font-secondary text-xs text-slate-500">
              รองรับ PNG, JPG, WebP และ PDF ขนาดไม่เกิน 10MB ต่อไฟล์
            </p>
          </div>
        </label>

        {/* Uploaded Image Previews */}
        {imageList.length > 0 ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {imageList.map((img) => (
              <div
                key={img.filePath}
                className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.filePath}
                  alt={img.fileName}
                  className="size-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(img.filePath)}
                  aria-label={`ลบรูปภาพ ${img.fileName}`}
                  className="absolute top-1.5 right-1.5 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {/* Uploaded PDF Previews */}
        {pdfList.length > 0 ? (
          <div className="space-y-2">
            {pdfList.map((doc) => (
              <div
                key={doc.filePath}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy-surface/10 text-navy-surface">
                    <FileText className="size-4" aria-hidden="true" />
                  </div>
                  <span className="truncate font-secondary text-xs font-medium text-slate-800">
                    {doc.fileName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(doc.filePath)}
                  aria-label={`ลบเอกสาร ${doc.fileName}`}
                  className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Sticky Footer Action Bar */}
      <div className="mt-auto flex items-center justify-end gap-2.5 border-t border-slate-200/80 pt-4">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onClose}
          disabled={submitting}
        >
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={submitting || uploadingCount > 0}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>กำลังบันทึก...</span>
            </>
          ) : isEditMode ? (
            "บันทึกการแก้ไข"
          ) : (
            "เผยแพร่ประกาศ"
          )}
        </Button>
      </div>
    </form>
  );
}

export interface AnnouncementComposerSheetProps {
  readonly open: boolean;
  readonly editingPost: AnnouncementItemDTO | null;
  readonly submitting: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (payload: {
    readonly descriptionHtml: string;
    readonly filePaths: readonly string[];
  }) => Promise<boolean>;
}

export function AnnouncementComposerSheet({
  open,
  editingPost,
  submitting,
  onClose,
  onSubmit,
}: AnnouncementComposerSheetProps) {
  // ลิ้นชักด้านข้างสำหรับสร้างหรือแก้ไขประกาศประชาสัมพันธ์
  const isEditMode = editingPost !== null;

  return (
    <SlideOverSheet
      open={open}
      onClose={onClose}
      title={isEditMode ? "แก้ไขประกาศประชาสัมพันธ์" : "สร้างประกาศประชาสัมพันธ์"}
      description={
        isEditMode
          ? "ปรับปรุงเนื้อหาหรือไฟล์แนบของประกาศที่เผยแพร่อยู่"
          : "พิมพ์รายละเอียดและแนบไฟล์ที่ต้องการ ระบบบันทึกฉบับร่างให้อัตโนมัติ"
      }
      defaultWidth={540}
      minWidth={420}
      maxWidth={720}
    >
      {open ? (
        <ComposerFormBody
          key={editingPost ? `edit-${editingPost.id}` : "create"}
          editingPost={editingPost}
          submitting={submitting}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </SlideOverSheet>
  );
}
