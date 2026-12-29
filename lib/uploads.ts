import "server-only";
import crypto from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const UPLOAD_CATEGORIES = [
  "facilities",
  "reports",
  "budgets",
  "announcements",
  "athletes",
] as const;

export type UploadCategory = (typeof UPLOAD_CATEGORIES)[number];

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024;

type SupportedImageExt = "png" | "jpg" | "webp";
type SupportedAnnouncementExt = SupportedImageExt | "pdf";

function getCategoryUploadDir(category: UploadCategory): string {
  // คืนค่าพาธโฟลเดอร์ปลายทางสำหรับเก็บไฟล์อัปโหลดตามหมวดหมู่
  return path.join(process.cwd(), "public", "uploads", category);
}

export function detectImageExtension(buffer: Buffer): SupportedImageExt | null {
  // ตรวจสอบ magic bytes เพื่อระบุนามสกุลไฟล์ภาพ (PNG, JPG หรือ WebP)
  if (buffer.length < 12) return null;

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export function detectAnnouncementFileExtension(
  buffer: Buffer
): SupportedAnnouncementExt | null {
  // ตรวจสอบชนิดไฟล์แนบประกาศว่าเป็นรูปภาพหรือไฟล์ PDF จาก magic bytes
  const imageExt = detectImageExtension(buffer);
  if (imageExt) return imageExt;

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return "pdf";
  }

  return null;
}

export function isSafeUploadPath(
  category: UploadCategory,
  rawPath: string
): boolean {
  // ตรวจว่าพาธไฟล์อยู่ในหมวดหมู่ที่กำหนดและไม่มีอักขระอันตราย
  const pattern = new RegExp(`^/uploads/${category}/[a-zA-Z0-9._-]+$`);
  return rawPath.length <= 255 && pattern.test(rawPath);
}

export async function saveUploadedImage(
  category: UploadCategory,
  file: File
): Promise<
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly status: number; readonly message: string }
> {
  // ตรวจขนาดและชนิดไฟล์ภาพ แล้วบันทึกไฟล์ลงโฟลเดอร์ของหมวดหมู่ที่กำหนด
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, status: 413, message: "ขนาดไฟล์ต้องไม่เกิน 10MB" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = detectImageExtension(buffer);

  if (!ext) {
    return {
      ok: false,
      status: 400,
      message: "รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP เท่านั้น",
    };
  }

  const targetDir = getCategoryUploadDir(category);
  await mkdir(targetDir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.${ext}`;
  await writeFile(path.join(targetDir, fileName), buffer);

  return { ok: true, path: `/uploads/${category}/${fileName}` };
}

export async function saveUploadedDocumentOrImage(
  category: UploadCategory,
  file: File
): Promise<
  | {
      readonly ok: true;
      readonly path: string;
      readonly fileName: string;
      readonly kind: "image" | "pdf";
    }
  | { readonly ok: false; readonly status: number; readonly message: string }
> {
  // ตรวจและบันทึกไฟล์รูปภาพหรือ PDF ลงหมวดหมู่ที่กำหนด พร้อมคืนพาธและชนิดไฟล์
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, status: 413, message: "ขนาดไฟล์ต้องไม่เกิน 10MB" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = detectAnnouncementFileExtension(buffer);

  if (!ext) {
    return {
      ok: false,
      status: 400,
      message: "รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ PDF เท่านั้น",
    };
  }

  const targetDir = getCategoryUploadDir(category);
  await mkdir(targetDir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.${ext}`;
  await writeFile(path.join(targetDir, fileName), buffer);

  const safeDisplayName =
    path.basename(file.name || fileName).trim() || fileName;

  return {
    ok: true,
    path: `/uploads/${category}/${fileName}`,
    fileName: safeDisplayName,
    kind: ext === "pdf" ? "pdf" : "image",
  };
}

export async function saveUploadedAnnouncementFile(file: File): Promise<
  | {
      readonly ok: true;
      readonly path: string;
      readonly fileName: string;
      readonly kind: "image" | "pdf";
    }
  | { readonly ok: false; readonly status: number; readonly message: string }
> {
  // ตรวจและบันทึกไฟล์แนบประกาศ (รูปภาพหรือ PDF) พร้อมคืนข้อมูลสำหรับจัดเก็บ
  if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { ok: false, status: 413, message: "ขนาดไฟล์ต้องไม่เกิน 10MB" };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = detectAnnouncementFileExtension(buffer);

  if (!ext) {
    return {
      ok: false,
      status: 400,
      message: "รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ PDF เท่านั้น",
    };
  }

  const targetDir = getCategoryUploadDir("announcements");
  await mkdir(targetDir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.${ext}`;
  await writeFile(path.join(targetDir, fileName), buffer);

  const safeDisplayName =
    file.name && file.name.trim().length > 0
      ? path.basename(file.name.trim()).slice(0, 120)
      : fileName;

  return {
    ok: true,
    path: `/uploads/announcements/${fileName}`,
    fileName: safeDisplayName,
    kind: ext === "pdf" ? "pdf" : "image",
  };
}

/**
 * ลบไฟล์อัปโหลดเก่าออกจากดิสก์อย่างปลอดภัย (ตรวจ path traversal ก่อนเสมอ, ไม่ throw หากไฟล์ไม่มีอยู่แล้ว)
 */
export async function deleteUploadedFile(
  category: UploadCategory,
  rawPath: string | null | undefined
): Promise<void> {
  // ลบไฟล์อัปโหลดออกจากดิสก์อย่างปลอดภัยหลังตรวจสอบพาธแล้ว
  if (!rawPath) return;
  const trimmed = rawPath.trim();
  if (!isSafeUploadPath(category, trimmed)) return;

  const fileName = path.basename(trimmed);
  const fullPath = path.join(getCategoryUploadDir(category), fileName);

  try {
    await unlink(fullPath);
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code !== "ENOENT") {
      console.error("[lib/uploads][delete] failed", {
        category,
        fileName,
        error,
      });
    }
  }
}

const UPLOAD_MIME_TYPES: Readonly<Record<string, string>> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

/**
 * อ่านไฟล์อัปโหลดจากดิสก์อย่างปลอดภัย (ตรวจหมวดหมู่ ชื่อไฟล์ และนามสกุลที่รองรับ)
 */
export async function readUploadedFile(
  rawCategory: string,
  rawFileName: string
): Promise<
  | {
      readonly ok: true;
      readonly buffer: Buffer;
      readonly contentType: string;
      readonly fileName: string;
    }
  | { readonly ok: false; readonly status: 400 | 404 }
> {
  // ตรวจความถูกต้องของหมวดหมู่และชื่อไฟล์ก่อนอ่านจากดิสก์
  const category = UPLOAD_CATEGORIES.find((item) => item === rawCategory);
  if (!category) {
    return { ok: false, status: 404 };
  }

  if (
    rawFileName.length === 0 ||
    rawFileName.length > 200 ||
    !/^[a-zA-Z0-9._-]+$/.test(rawFileName) ||
    rawFileName.includes("..")
  ) {
    return { ok: false, status: 400 };
  }

  const ext = path.extname(rawFileName).toLowerCase();
  const contentType = UPLOAD_MIME_TYPES[ext];
  if (!contentType) {
    return { ok: false, status: 404 };
  }

  const fullPath = path.join(getCategoryUploadDir(category), rawFileName);

  try {
    const buffer = await readFile(fullPath);
    return {
      ok: true,
      buffer,
      contentType,
      fileName: rawFileName,
    };
  } catch (error: unknown) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code !== "ENOENT") {
      console.error("[lib/uploads][read] failed", {
        category,
        fileName: rawFileName,
        error,
      });
    }
    return { ok: false, status: 404 };
  }
}
