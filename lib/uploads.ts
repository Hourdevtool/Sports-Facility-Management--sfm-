import "server-only";
import crypto from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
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

function getCategoryUploadDir(category: UploadCategory): string {
  return path.join(process.cwd(), "public", "uploads", category);
}

export function detectImageExtension(buffer: Buffer): SupportedImageExt | null {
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

export function isSafeUploadPath(
  category: UploadCategory,
  rawPath: string
): boolean {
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

/**
 * ลบไฟล์อัปโหลดเก่าออกจากดิสก์อย่างปลอดภัย (ตรวจ path traversal ก่อนเสมอ, ไม่ throw หากไฟล์ไม่มีอยู่แล้ว)
 */
export async function deleteUploadedFile(
  category: UploadCategory,
  rawPath: string | null | undefined
): Promise<void> {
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
