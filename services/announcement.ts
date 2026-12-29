import "server-only";
import path from "node:path";
import { asc, desc, eq, inArray } from "drizzle-orm";

import { db } from "@/db/drizzle";
import { tb_PR, tb_PRfileuploads } from "@/db/schema/pr";
import { tb_users } from "@/db/schema/users";
import { ANNOUNCEMENT_ALLOWED_ROLES } from "@/lib/auth/access";
import { extractPlainText, sanitizeRichTextHtml } from "@/lib/sanitize-html";
import { deleteUploadedFile, isSafeUploadPath } from "@/lib/uploads";
import type {
  AnnouncementAttachmentDTO,
  AnnouncementAttachmentKind,
  AnnouncementItemDTO,
  CreateAnnouncementInput,
  PublicAnnouncementItemDTO,
  UpdateAnnouncementInput,
} from "@/types/announcement";
import type { ServiceResult } from "@/types/auth";

const MAX_PLAIN_TEXT_LENGTH = 3_000;
const MAX_HTML_LENGTH = 16_000;
const MAX_ATTACHMENTS_PER_POST = 10;

const GENERIC_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง";

function inferAttachmentKind(filePath: string): AnnouncementAttachmentKind {
  // ตรวจสอบประเภทไฟล์แนบจากนามสกุลไฟล์
  return filePath.toLowerCase().endsWith(".pdf") ? "pdf" : "image";
}

function toAttachmentDTO(row: {
  readonly file_id: number;
  readonly file_path: string | null;
  readonly uploaded_at: Date | null;
}): AnnouncementAttachmentDTO | null {
  // แปลงข้อมูลไฟล์แนบจากฐานข้อมูลให้อยู่ในรูป AnnouncementAttachmentDTO
  if (!row.file_path) return null;
  const trimmed = row.file_path.trim();
  if (!trimmed) return null;

  return {
    id: row.file_id,
    filePath: trimmed,
    fileName: path.basename(trimmed),
    kind: inferAttachmentKind(trimmed),
    uploadedAt: row.uploaded_at ? row.uploaded_at.toISOString() : null,
  };
}

function parseAnnouncementPayload(
  raw: unknown
):
  | { readonly ok: true; readonly data: CreateAnnouncementInput }
  | { readonly ok: false; readonly message: string } {
  // ตรวจสอบและทำความสะอาดข้อมูลเนื้อหาและไฟล์แนบของประกาศ
  if (typeof raw !== "object" || raw === null) {
    return { ok: false, message: "รูปแบบข้อมูลประกาศไม่ถูกต้อง" };
  }

  const record = raw as Record<string, unknown>;
  const rawHtml =
    typeof record.descriptionHtml === "string" ? record.descriptionHtml : "";
  const rawFilePaths = record.filePaths;

  if (rawHtml.length > MAX_HTML_LENGTH) {
    return { ok: false, message: "เนื้อหาประกาศยาวเกินกำหนด" };
  }

  const sanitizedHtml = sanitizeRichTextHtml(rawHtml);
  const plainText = extractPlainText(sanitizedHtml);

  if (plainText.length > MAX_PLAIN_TEXT_LENGTH) {
    return {
      ok: false,
      message: `เนื้อหาประกาศต้องไม่เกิน ${MAX_PLAIN_TEXT_LENGTH.toLocaleString("th-TH")} ตัวอักษร`,
    };
  }

  const normalizedPaths: string[] = [];
  if (rawFilePaths !== undefined) {
    if (!Array.isArray(rawFilePaths)) {
      return { ok: false, message: "รายการไฟล์แนบไม่ถูกต้อง" };
    }
    if (rawFilePaths.length > MAX_ATTACHMENTS_PER_POST) {
      return {
        ok: false,
        message: `แนบไฟล์ได้สูงสุด ${MAX_ATTACHMENTS_PER_POST} ไฟล์ต่อประกาศ`,
      };
    }

    const seen = new Set<string>();
    for (const item of rawFilePaths) {
      if (typeof item !== "string") {
        return { ok: false, message: "เส้นทางไฟล์แนบไม่ถูกต้อง" };
      }
      const trimmed = item.trim();
      if (!isSafeUploadPath("announcements", trimmed)) {
        return { ok: false, message: "พบไฟล์แนบที่ไม่ได้รับอนุญาต" };
      }
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        normalizedPaths.push(trimmed);
      }
    }
  }

  if (plainText.length === 0 && normalizedPaths.length === 0) {
    return {
      ok: false,
      message: "กรุณากรอกรายละเอียดประกาศหรือแนบไฟล์อย่างน้อย 1 รายการ",
    };
  }

  return {
    ok: true,
    data: {
      descriptionHtml: sanitizedHtml,
      filePaths: normalizedPaths,
    },
  };
}

async function getAnnouncementById(
  prId: string
): Promise<AnnouncementItemDTO | null> {
  // ดึงข้อมูลประกาศรายรายการพร้อมไฟล์แนบตามรหัสประกาศ
  const rows = await db
    .select({
      PR_id: tb_PR.PR_id,
      description: tb_PR.description,
      created_at: tb_PR.created_at,
      authorId: tb_users.user_id,
      authorName: tb_users.full_name,
      authorUsername: tb_users.username,
      authorPosition: tb_users.committee_position,
    })
    .from(tb_PR)
    .innerJoin(tb_users, eq(tb_PR.created_by, tb_users.user_id))
    .where(eq(tb_PR.PR_id, prId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  const fileRows = await db
    .select({
      file_id: tb_PRfileuploads.file_id,
      file_path: tb_PRfileuploads.file_path,
      uploaded_at: tb_PRfileuploads.uploaded_at,
    })
    .from(tb_PRfileuploads)
    .where(eq(tb_PRfileuploads.PR_id, prId))
    .orderBy(asc(tb_PRfileuploads.file_id));

  const attachments = fileRows
    .map(toAttachmentDTO)
    .filter((item): item is AnnouncementAttachmentDTO => item !== null);

  const descriptionHtml = sanitizeRichTextHtml(row.description ?? "");

  return {
    id: row.PR_id,
    descriptionHtml,
    plainText: extractPlainText(descriptionHtml),
    createdAt: row.created_at.toISOString(),
    author: {
      id: row.authorId,
      fullName: row.authorName,
      username: row.authorUsername,
      committeePosition: row.authorPosition ?? null,
    },
    attachments,
  };
}

export async function listAnnouncements(): Promise<
  ServiceResult<readonly AnnouncementItemDTO[]>
> {
  // ดึงรายการประกาศประชาสัมพันธ์ทั้งหมดเรียงจากใหม่ไปเก่า
  try {
    const postRows = await db
      .select({
        PR_id: tb_PR.PR_id,
        description: tb_PR.description,
        created_at: tb_PR.created_at,
        authorId: tb_users.user_id,
        authorName: tb_users.full_name,
        authorUsername: tb_users.username,
        authorPosition: tb_users.committee_position,
      })
      .from(tb_PR)
      .innerJoin(tb_users, eq(tb_PR.created_by, tb_users.user_id))
      .orderBy(desc(tb_PR.created_at));

    if (postRows.length === 0) {
      return { ok: true, data: [] };
    }

    const postIds = postRows.map((row) => row.PR_id);
    const fileRows = await db
      .select({
        file_id: tb_PRfileuploads.file_id,
        PR_id: tb_PRfileuploads.PR_id,
        file_path: tb_PRfileuploads.file_path,
        uploaded_at: tb_PRfileuploads.uploaded_at,
      })
      .from(tb_PRfileuploads)
      .where(inArray(tb_PRfileuploads.PR_id, postIds))
      .orderBy(asc(tb_PRfileuploads.file_id));

    const filesByPost = new Map<string, AnnouncementAttachmentDTO[]>();
    for (const fileRow of fileRows) {
      const dto = toAttachmentDTO(fileRow);
      if (!dto) continue;
      const list = filesByPost.get(fileRow.PR_id) ?? [];
      list.push(dto);
      filesByPost.set(fileRow.PR_id, list);
    }

    const items: AnnouncementItemDTO[] = postRows.map((row) => {
      const descriptionHtml = sanitizeRichTextHtml(row.description ?? "");
      return {
        id: row.PR_id,
        descriptionHtml,
        plainText: extractPlainText(descriptionHtml),
        createdAt: row.created_at.toISOString(),
        author: {
          id: row.authorId,
          fullName: row.authorName,
          username: row.authorUsername,
          committeePosition: row.authorPosition ?? null,
        },
        attachments: filesByPost.get(row.PR_id) ?? [],
      };
    });

    return { ok: true, data: items };
  } catch (error: unknown) {
    console.error("[services/announcement][list] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function listPublicAnnouncements(): Promise<
  ServiceResult<readonly PublicAnnouncementItemDTO[]>
> {
  // ดึงรายการประกาศประชาสัมพันธ์สำหรับผู้ใช้ทั่วไปโดยไม่เปิดเผยข้อมูลบัญชีภายใน
  try {
    const postRows = await db
      .select({
        PR_id: tb_PR.PR_id,
        description: tb_PR.description,
        created_at: tb_PR.created_at,
        authorPosition: tb_users.committee_position,
      })
      .from(tb_PR)
      .innerJoin(tb_users, eq(tb_PR.created_by, tb_users.user_id))
      .orderBy(desc(tb_PR.created_at));

    if (postRows.length === 0) {
      return { ok: true, data: [] };
    }

    const postIds = postRows.map((row) => row.PR_id);
    const fileRows = await db
      .select({
        file_id: tb_PRfileuploads.file_id,
        PR_id: tb_PRfileuploads.PR_id,
        file_path: tb_PRfileuploads.file_path,
        uploaded_at: tb_PRfileuploads.uploaded_at,
      })
      .from(tb_PRfileuploads)
      .where(inArray(tb_PRfileuploads.PR_id, postIds))
      .orderBy(asc(tb_PRfileuploads.file_id));

    const filesByPost = new Map<string, AnnouncementAttachmentDTO[]>();
    for (const fileRow of fileRows) {
      const dto = toAttachmentDTO(fileRow);
      if (!dto) continue;
      const list = filesByPost.get(fileRow.PR_id) ?? [];
      list.push(dto);
      filesByPost.set(fileRow.PR_id, list);
    }

    const items: PublicAnnouncementItemDTO[] = postRows.map((row) => {
      const descriptionHtml = sanitizeRichTextHtml(row.description ?? "");
      return {
        id: row.PR_id,
        descriptionHtml,
        plainText: extractPlainText(descriptionHtml),
        createdAt: row.created_at.toISOString(),
        categoryLabel: row.authorPosition?.trim() || "ประชาสัมพันธ์ศูนย์กีฬา",
        attachments: filesByPost.get(row.PR_id) ?? [],
      };
    });

    return { ok: true, data: items };
  } catch (error: unknown) {
    console.error("[services/announcement][listPublic] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function getPublicAnnouncementById(
  prId: string
): Promise<ServiceResult<PublicAnnouncementItemDTO>> {
  // ดึงข้อมูลประกาศประชาสัมพันธ์รายรายการสำหรับผู้ใช้ทั่วไปตามรหัสประกาศ
  const trimmedId = prId.trim();
  if (!trimmedId) {
    return { ok: false, status: 404, message: "ไม่พบประกาศที่ต้องการ" };
  }

  try {
    const rows = await db
      .select({
        PR_id: tb_PR.PR_id,
        description: tb_PR.description,
        created_at: tb_PR.created_at,
        authorPosition: tb_users.committee_position,
      })
      .from(tb_PR)
      .innerJoin(tb_users, eq(tb_PR.created_by, tb_users.user_id))
      .where(eq(tb_PR.PR_id, trimmedId))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return { ok: false, status: 404, message: "ไม่พบประกาศที่ต้องการ" };
    }

    const fileRows = await db
      .select({
        file_id: tb_PRfileuploads.file_id,
        file_path: tb_PRfileuploads.file_path,
        uploaded_at: tb_PRfileuploads.uploaded_at,
      })
      .from(tb_PRfileuploads)
      .where(eq(tb_PRfileuploads.PR_id, trimmedId))
      .orderBy(asc(tb_PRfileuploads.file_id));

    const attachments = fileRows
      .map(toAttachmentDTO)
      .filter((item): item is AnnouncementAttachmentDTO => item !== null);

    const descriptionHtml = sanitizeRichTextHtml(row.description ?? "");

    return {
      ok: true,
      data: {
        id: row.PR_id,
        descriptionHtml,
        plainText: extractPlainText(descriptionHtml),
        createdAt: row.created_at.toISOString(),
        categoryLabel: row.authorPosition?.trim() || "ประชาสัมพันธ์ศูนย์กีฬา",
        attachments,
      },
    };
  } catch (error: unknown) {
    console.error("[services/announcement][getPublicById] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function createAnnouncement(
  authorUserId: string,
  rawBody: unknown
): Promise<ServiceResult<AnnouncementItemDTO>> {
  // สร้างประกาศประชาสัมพันธ์ใหม่พร้อมบันทึกไฟล์แนบใน transaction
  const parsed = parseAnnouncementPayload(rawBody);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  try {
    const authors = await db
      .select({
        user_id: tb_users.user_id,
        role: tb_users.role,
        status: tb_users.status,
      })
      .from(tb_users)
      .where(eq(tb_users.user_id, authorUserId))
      .limit(1);

    const author = authors[0];
    if (
      !author ||
      !author.status ||
      !ANNOUNCEMENT_ALLOWED_ROLES.includes(author.role)
    ) {
      return {
        ok: false,
        status: 403,
        message: "ไม่มีสิทธิ์สร้างประกาศประชาสัมพันธ์",
      };
    }

    const newPrId = crypto.randomUUID();
    const now = new Date();

    await db.transaction(async (tx) => {
      // บันทึกข้อมูลประกาศและรายการไฟล์แนบลงฐานข้อมูล
      await tx.insert(tb_PR).values({
        PR_id: newPrId,
        description: parsed.data.descriptionHtml,
        created_by: author.user_id,
        created_at: now,
      });

      if (parsed.data.filePaths.length > 0) {
        await tx.insert(tb_PRfileuploads).values(
          parsed.data.filePaths.map((filePath) => ({
            PR_id: newPrId,
            file_path: filePath,
            uploaded_at: now,
          }))
        );
      }
    });

    const created = await getAnnouncementById(newPrId);
    if (!created) {
      return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
    }

    return { ok: true, data: created };
  } catch (error: unknown) {
    console.error("[services/announcement][create] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function updateAnnouncement(
  prId: string,
  rawBody: unknown
): Promise<ServiceResult<AnnouncementItemDTO>> {
  // แก้ไขเนื้อหาและไฟล์แนบของประกาศ พร้อมลบไฟล์เก่าที่ถูกนำออก
  const trimmedId = prId.trim();
  if (!trimmedId || trimmedId.length > 36) {
    return { ok: false, status: 400, message: "รหัสประกาศไม่ถูกต้อง" };
  }

  const parsed = parseAnnouncementPayload(rawBody);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const input: UpdateAnnouncementInput = parsed.data;

  try {
    const existing = await db
      .select({ PR_id: tb_PR.PR_id })
      .from(tb_PR)
      .where(eq(tb_PR.PR_id, trimmedId))
      .limit(1);

    if (existing.length === 0) {
      return { ok: false, status: 404, message: "ไม่พบประกาศที่ต้องการแก้ไข" };
    }

    const existingFiles = await db
      .select({
        file_id: tb_PRfileuploads.file_id,
        file_path: tb_PRfileuploads.file_path,
      })
      .from(tb_PRfileuploads)
      .where(eq(tb_PRfileuploads.PR_id, trimmedId));

    const nextSet = new Set(input.filePaths);
    const removedPaths: string[] = [];
    for (const file of existingFiles) {
      if (file.file_path && !nextSet.has(file.file_path)) {
        removedPaths.push(file.file_path);
      }
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      // อัปเดตข้อความประกาศและเขียนรายการไฟล์แนบชุดใหม่
      await tx
        .update(tb_PR)
        .set({ description: input.descriptionHtml })
        .where(eq(tb_PR.PR_id, trimmedId));

      await tx
        .delete(tb_PRfileuploads)
        .where(eq(tb_PRfileuploads.PR_id, trimmedId));

      if (input.filePaths.length > 0) {
        await tx.insert(tb_PRfileuploads).values(
          input.filePaths.map((filePath) => ({
            PR_id: trimmedId,
            file_path: filePath,
            uploaded_at: now,
          }))
        );
      }
    });

    if (removedPaths.length > 0) {
      await Promise.all(
        removedPaths.map((oldPath) =>
          deleteUploadedFile("announcements", oldPath)
        )
      );
    }

    const updated = await getAnnouncementById(trimmedId);
    if (!updated) {
      return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
    }

    return { ok: true, data: updated };
  } catch (error: unknown) {
    console.error("[services/announcement][update] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function deleteAnnouncement(
  prId: string
): Promise<ServiceResult<{ readonly id: string }>> {
  // ลบประกาศประชาสัมพันธ์และไฟล์แนบที่เกี่ยวข้องออกจากระบบ
  const trimmedId = prId.trim();
  if (!trimmedId || trimmedId.length > 36) {
    return { ok: false, status: 400, message: "รหัสประกาศไม่ถูกต้อง" };
  }

  try {
    const existing = await db
      .select({ PR_id: tb_PR.PR_id })
      .from(tb_PR)
      .where(eq(tb_PR.PR_id, trimmedId))
      .limit(1);

    if (existing.length === 0) {
      return { ok: false, status: 404, message: "ไม่พบประกาศที่ต้องการลบ" };
    }

    const attachedFiles = await db
      .select({ file_path: tb_PRfileuploads.file_path })
      .from(tb_PRfileuploads)
      .where(eq(tb_PRfileuploads.PR_id, trimmedId));

    await db.delete(tb_PR).where(eq(tb_PR.PR_id, trimmedId));

    if (attachedFiles.length > 0) {
      await Promise.all(
        attachedFiles.map((file) =>
          deleteUploadedFile("announcements", file.file_path)
        )
      );
    }

    return { ok: true, data: { id: trimmedId } };
  } catch (error: unknown) {
    console.error("[services/announcement][delete] unexpected_error", error);
    return { ok: false, status: 500, message: GENERIC_ERROR_MESSAGE };
  }
}
