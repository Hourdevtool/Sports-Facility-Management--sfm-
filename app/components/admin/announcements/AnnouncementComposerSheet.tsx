"use client";

import * as React from "react";
import {
  CalendarClock,
  Cloud,
  CloudCheck,
  FileText,
  Loader2,
  RotateCcw,
  Upload,
  Wrench,
  X,
  Megaphone,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { RichTextEditor } from "@/app/components/ui/RichTextEditor";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { uploadFormFile } from "@/lib/api-client";
import { notify } from "@/lib/notify";
import { extractPlainText, sanitizeRichTextHtml } from "@/lib/sanitize-html";
import { cn } from "@/lib/utils";
import { STARTER_TEMPLATES } from "./announcementTemplates";
import type {
  AnnouncementItemDTO,
  AnnouncementStarterTemplate,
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
  editingPost: AnnouncementItemDTO | null,
  initialTemplateHtml?: string | null
): InitialComposerState {
  // กำหนดค่าเริ่มต้นของฟอร์มจากประกาศที่กำลังแก้ไข เทมเพลตที่เลือก หรือฉบับร่างที่บันทึกไว้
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

  const cleanTemplateHtml = initialTemplateHtml
    ? sanitizeRichTextHtml(initialTemplateHtml)
    : "";
  const templatePlainText = extractPlainText(cleanTemplateHtml);
  // หากมีฉบับร่างเดิม ให้โหลดฉบับร่างก่อน แล้วค่อยถามยืนยันก่อนแทนที่ด้วยแม่แบบ
  if (templatePlainText.length > 0 && readAnnouncementDraft() === null) {
    return {
      descriptionHtml: cleanTemplateHtml,
      plainText: templatePlainText,
      attachments: [],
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

const TEMPLATE_ICONS: Record<
  AnnouncementStarterTemplate["icon"],
  React.ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>
> = {
  maintenance: Wrench,
  activity: Megaphone,
  schedule: CalendarClock,
};

interface ComposerFormHandle {
  readonly isUploading: () => boolean;
  readonly isDirty: () => boolean;
  readonly flushPendingDraft: () => void;
}

interface ComposerFormBodyProps {
  readonly editingPost: AnnouncementItemDTO | null;
  readonly initialTemplateHtml?: string | null;
  readonly submitting: boolean;
  readonly formHandleRef: React.RefObject<ComposerFormHandle | null>;
  readonly onRequestClose: () => void;
  readonly onSubmit: (payload: {
    readonly descriptionHtml: string;
    readonly filePaths: readonly string[];
  }) => Promise<boolean>;
}

function ComposerFormBody({
  editingPost,
  initialTemplateHtml,
  submitting,
  formHandleRef,
  onRequestClose,
  onSubmit,
}: ComposerFormBodyProps) {
  // เนื้อหาฟอร์มสร้าง/แก้ไขประกาศพร้อมระบบบันทึกฉบับร่างอัตโนมัติและอัปโหลดไฟล์แนบ
  const isEditMode = editingPost !== null;
  const editorRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const autosaveTimerRef = React.useRef<number | null>(null);
  const isHydratingRef = React.useRef<boolean>(false);
  const isMountedRef = React.useRef<boolean>(false);
  const uploadingCountRef = React.useRef<number>(0);
  const templateConfirmStartedRef = React.useRef<boolean>(false);

  const [initialState] = React.useState<InitialComposerState>(() =>
    resolveInitialState(editingPost, initialTemplateHtml)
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

  const latestHtmlRef = React.useRef<string>(initialState.descriptionHtml);
  const latestPlainRef = React.useRef<string>(initialState.plainText);
  const latestAttachmentsRef = React.useRef<
    readonly UploadedAnnouncementFileDTO[]
  >(initialState.attachments);

  React.useEffect(() => {
    // ซิงก์ค่าล่าสุดของฟอร์มลง ref เพื่อให้การบันทึกฉบับร่างและการตรวจการแก้ไขแม่นยำเสมอ
    latestHtmlRef.current = descriptionHtml;
    latestPlainRef.current = plainText;
    latestAttachmentsRef.current = attachments;
  }, [descriptionHtml, plainText, attachments]);

  React.useEffect(() => {
    // ติดตามสถานะการอัปโหลดล่าสุดและสถานะที่ฟอร์มยังเปิดอยู่ เพื่อไม่ให้ผลอัปโหลดที่เสร็จหลังปิดมาแก้ไขสถานะ
    uploadingCountRef.current = uploadingCount;
  }, [uploadingCount]);

  React.useEffect(() => {
    // บันทึกว่าคอมโพเนนต์ยังอยู่บนหน้าจอ
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // แม่แบบที่เลือกมาพร้อมฉบับร่างเดิม ต้องถามยืนยันก่อนแทนที่
  const [pendingTemplateHtml] = React.useState<string | null>(() => {
    if (editingPost || !initialTemplateHtml) return null;
    const clean = sanitizeRichTextHtml(initialTemplateHtml);
    if (extractPlainText(clean).length === 0) return null;
    return readAnnouncementDraft() !== null ? clean : null;
  });

  const initialSanitizedHtml = React.useMemo(
    () => (editingPost ? sanitizeRichTextHtml(editingPost.descriptionHtml) : ""),
    [editingPost]
  );

  const initialFilePaths = React.useMemo(
    () =>
      editingPost ? editingPost.attachments.map((item) => item.filePath) : [],
    [editingPost]
  );

  const isUploading = React.useCallback(
    (): boolean => uploadingCountRef.current > 0,
    []
  );

  const computeIsDirty = React.useCallback((): boolean => {
    // ตรวจสอบว่ามีการแก้ไขเนื้อหาหรือไฟล์แนบในโหมดแก้ไขประกาศหรือไม่
    if (!isEditMode) return false;

    const currentHtml = sanitizeRichTextHtml(latestHtmlRef.current);
    if (currentHtml !== initialSanitizedHtml) return true;

    const currentAttachments = latestAttachmentsRef.current;
    if (currentAttachments.length !== initialFilePaths.length) return true;

    for (let index = 0; index < currentAttachments.length; index += 1) {
      if (currentAttachments[index]?.filePath !== initialFilePaths[index]) {
        return true;
      }
    }

    return false;
  }, [isEditMode, initialSanitizedHtml, initialFilePaths]);

  const flushPendingDraft = React.useCallback(() => {
    // บันทึกฉบับร่างทันทีหากยังมีตัวตั้งเวลาดีเบานซ์ค้างอยู่ก่อนปิดหรือถอดฟอร์ม
    if (isEditMode) return;
    if (autosaveTimerRef.current === null) return;

    window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = null;

    const currentHtml = latestHtmlRef.current;
    const currentPlain = latestPlainRef.current;
    const currentAttachments = latestAttachmentsRef.current;

    if (currentPlain.trim().length === 0 && currentAttachments.length === 0) {
      clearAnnouncementDraft();
      return;
    }

    writeAnnouncementDraft({
      descriptionHtml: sanitizeRichTextHtml(currentHtml),
      attachments: currentAttachments,
      savedAt: new Date().toISOString(),
    });
  }, [isEditMode]);

  React.useImperativeHandle(
    formHandleRef,
    () => ({
      isUploading,
      isDirty: computeIsDirty,
      flushPendingDraft,
    }),
    [isUploading, computeIsDirty, flushPendingDraft]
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
        // การใส่ HTML เริ่มต้นไม่ใช่การแก้ไขของผู้ใช้ จึงต้องไม่ทริกเกอร์บันทึกฉบับร่าง
        isHydratingRef.current = true;
        try {
          el.innerHTML = initialHtml;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        } finally {
          isHydratingRef.current = false;
        }
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [initialState.descriptionHtml]);

  // Ask before replacing an existing draft with the chosen template
  React.useEffect(() => {
    // เปิดจากแม่แบบขณะมีฉบับร่างเดิม: ถามยืนยันก่อนแทนที่ ถ้าไม่ยืนยันจะคงฉบับร่างเดิมไว้
    if (pendingTemplateHtml === null) return;
    if (templateConfirmStartedRef.current) return;
    templateConfirmStartedRef.current = true;

    void (async () => {
      // รอผลการยืนยันแล้วค่อยแทนที่เนื้อหา
      const confirmed = await notify.confirm({
        title: "แทนที่ฉบับร่างเดิมด้วยแม่แบบนี้?",
        description: "ฉบับร่างที่บันทึกไว้จะถูกแทนที่เมื่อคุณเริ่มแก้ไขแม่แบบ",
        confirmText: "แทนที่ด้วยแม่แบบ",
        cancelText: "ใช้ฉบับร่างเดิม",
        tone: "destructive",
      });
      if (!confirmed || !isMountedRef.current) return;

      const el = editorRef.current;
      if (!el) return;
      latestAttachmentsRef.current = [];
      setAttachments([]);
      isHydratingRef.current = true;
      try {
        el.innerHTML = pendingTemplateHtml;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      } finally {
        isHydratingRef.current = false;
      }
    })();
  }, [pendingTemplateHtml]);

  const handleApplyTemplate = async (template: AnnouncementStarterTemplate) => {
    // ใส่แม่แบบที่เลือกลงตัวแก้ไข และขอยืนยันก่อนหากมีเนื้อหาอยู่แล้ว
    if (latestPlainRef.current.trim().length > 0) {
      const confirmed = await notify.confirm({
        title: "แทนที่เนื้อหาด้วยแม่แบบนี้?",
        description: "ข้อความที่เขียนไว้ในตัวแก้ไขจะถูกแทนที่",
        confirmText: "แทนที่เนื้อหา",
        cancelText: "ยกเลิก",
        tone: "destructive",
      });
      if (!confirmed || !isMountedRef.current) return;
    }

    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = sanitizeRichTextHtml(template.html);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.focus();
  };

  // Flush pending autosave timer on unmount in Create mode
  React.useEffect(() => {
    // บันทึกฉบับร่างที่ค้างอยู่ทันทีเมื่อปิดหรือถอดฟอร์มในโหมดสร้างประกาศ
    return () => {
      flushPendingDraft();
    };
  }, [flushPendingDraft]);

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
    // ตรวจสอบจำนวน/ขนาดไฟล์ที่เลือกและอัปโหลดขึ้นเซิร์ฟเวอร์ทีละไฟล์พร้อมแสดงพรีวิวทันที
    if (!fileList || fileList.length === 0) return;

    const incoming = Array.from(fileList);
    const availableSlots = MAX_FILES - latestAttachmentsRef.current.length;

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

    for (const file of validFiles) {
      const res = await uploadFormFile<UploadedAnnouncementFileDTO>(
        "/api/admin/announcements/upload",
        file,
        "file"
      );
      // ฟอร์มถูกปิดไปแล้ว: ทิ้งผลอัปโหลดโดยไม่แก้ไขสถานะใด ๆ
      if (!isMountedRef.current) return;
      if (res.ok) {
        const uploaded = res.data;
        const current = latestAttachmentsRef.current;
        const alreadyExists = current.some(
          (item) => item.filePath === uploaded.filePath
        );
        if (!alreadyExists && current.length < MAX_FILES) {
          const nextAttachments = [...current, uploaded];
          latestAttachmentsRef.current = nextAttachments;
          setAttachments((prev) => {
            // เพิ่มไฟล์ทีละรายการด้วย functional update เพื่อไม่ให้การอัปโหลดซ้อนทับกัน
            if (
              prev.length >= MAX_FILES ||
              prev.some((item) => item.filePath === uploaded.filePath)
            ) {
              return prev;
            }
            return [...prev, uploaded];
          });
          scheduleDraftAutosave(
            latestHtmlRef.current,
            latestPlainRef.current,
            nextAttachments
          );
        }
      } else {
        notify.error(`อัปโหลด "${file.name}" ไม่สำเร็จ`, {
          description: res.message,
        });
      }
      setUploadingCount((prev) => Math.max(0, prev - 1));
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleRemoveAttachment = (filePath: string) => {
    // ลบไฟล์แนบที่เลือกออกจากรายการและอัปเดตฉบับร่าง
    const nextAttachments = latestAttachmentsRef.current.filter(
      (item) => item.filePath !== filePath
    );
    latestAttachmentsRef.current = nextAttachments;
    setAttachments((prev) =>
      prev.filter((item) => item.filePath !== filePath)
    );
    scheduleDraftAutosave(
      latestHtmlRef.current,
      latestPlainRef.current,
      nextAttachments
    );
  };

  const handleClearDraft = async () => {
    // ขอยืนยันก่อนล้างเนื้อหา ไฟล์แนบ และฉบับร่างทั้งหมดในฟอร์มสร้างประกาศ
    const confirmed = await notify.confirm({
      title: "ล้างฉบับร่างนี้?",
      description: "ข้อความและไฟล์ที่แนบไว้ในฉบับร่างจะถูกล้างออก",
      confirmText: "ล้างฉบับร่าง",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });
    if (!confirmed) return;

    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    clearAnnouncementDraft();
    latestHtmlRef.current = "";
    latestPlainRef.current = "";
    latestAttachmentsRef.current = [];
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
              onClick={() => {
                void handleClearDraft();
              }}
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 font-secondary text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>ล้างฉบับร่าง</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Starter templates (Create mode only) */}
      {!isEditMode ? (
        <div className="space-y-2">
          <span className="font-secondary text-sm font-medium text-slate-800">
            ใช้แม่แบบ
          </span>
          <div
            role="group"
            aria-label="เลือกแม่แบบประกาศ"
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
          >
            {STARTER_TEMPLATES.map((template) => {
              const Icon = TEMPLATE_ICONS[template.icon];
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => {
                    void handleApplyTemplate(template);
                  }}
                  aria-label={`ใช้แม่แบบ ${template.label}`}
                  className="inline-flex min-h-10 max-w-64 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 font-secondary text-xs font-medium text-slate-700 transition-colors hover:border-brand-blue/50 hover:bg-brand-blue/5 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <Icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{template.label}</span>
                </button>
              );
            })}
          </div>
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
            latestHtmlRef.current = htmlValue;
            latestPlainRef.current = nextPlain;
            setDescriptionHtml(htmlValue);
            setPlainText(nextPlain);
            if (formError) setFormError(null);
            if (isHydratingRef.current) return;
            scheduleDraftAutosave(
              htmlValue,
              nextPlain,
              latestAttachmentsRef.current
            );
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
          <p className="hidden font-secondary text-xs text-slate-500 sm:block">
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
          disabled={attachments.length >= MAX_FILES}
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
                  className="absolute top-1.5 right-1.5 inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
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
                  className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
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
          onClick={onRequestClose}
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
  readonly initialTemplateHtml?: string | null;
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
  initialTemplateHtml,
  submitting,
  onClose,
  onSubmit,
}: AnnouncementComposerSheetProps) {
  // ลิ้นชักด้านข้างสำหรับสร้างหรือแก้ไขประกาศประชาสัมพันธ์
  const isEditMode = editingPost !== null;
  const formHandleRef = React.useRef<ComposerFormHandle | null>(null);
  const isConfirmingCloseRef = React.useRef<boolean>(false);

  const handleRequestClose = React.useCallback(async () => {
    // ตรวจสอบการแก้ไขที่ยังไม่บันทึกในโหมดแก้ไข และบันทึกฉบับร่างที่ค้างอยู่ในโหมดสร้างก่อนปิดแผง
    if (submitting || isConfirmingCloseRef.current) return;

    isConfirmingCloseRef.current = true;
    try {
      if (formHandleRef.current?.isUploading()) {
        const confirmedUpload = await notify.confirm({
          title: "กำลังอัปโหลดไฟล์ ปิดตอนนี้ไฟล์ที่ยังไม่เสร็จจะหายไป",
          description: "ไฟล์ที่ยังอัปโหลดไม่เสร็จจะไม่ถูกแนบกับประกาศ",
          confirmText: "ปิดและยกเลิกอัปโหลด",
          cancelText: "รอให้อัปโหลดเสร็จ",
          tone: "warning",
        });
        if (!confirmedUpload) return;
      }

      if (isEditMode && formHandleRef.current?.isDirty()) {
        const confirmed = await notify.confirm({
          title: "ละทิ้งการแก้ไขที่ยังไม่บันทึก?",
          description: "การเปลี่ยนแปลงที่คุณแก้ไขไว้จะไม่ถูกบันทึก",
          confirmText: "ละทิ้งการแก้ไข",
          cancelText: "กลับไปแก้ไขต่อ",
          tone: "warning",
        });
        if (!confirmed) return;
      } else if (!isEditMode) {
        formHandleRef.current?.flushPendingDraft();
      }
    } finally {
      isConfirmingCloseRef.current = false;
    }

    onClose();
  }, [isEditMode, onClose, submitting]);

  const formKey = editingPost
    ? `edit-${editingPost.id}`
    : initialTemplateHtml
      ? `template-${initialTemplateHtml}`
      : "create";

  return (
    <SlideOverSheet
      open={open}
      onClose={() => {
        void handleRequestClose();
      }}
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
          key={formKey}
          editingPost={editingPost}
          initialTemplateHtml={initialTemplateHtml}
          submitting={submitting}
          formHandleRef={formHandleRef}
          onRequestClose={() => {
            void handleRequestClose();
          }}
          onSubmit={onSubmit}
        />
      ) : null}
    </SlideOverSheet>
  );
}
