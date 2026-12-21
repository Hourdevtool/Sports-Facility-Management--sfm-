import { createLocalDraftStore, formatDraftTime } from "@/lib/draft-storage";
import { extractPlainText, sanitizeRichTextHtml } from "@/lib/sanitize-html";
import type {
  AnnouncementLocalDraft,
  UploadedAnnouncementFileDTO,
} from "@/types/announcement";

export const ANNOUNCEMENT_DRAFT_STORAGE_KEY =
  "sfm:admin:announcement:draft:v1";

function parseAnnouncementDraft(rawParsed: unknown): AnnouncementLocalDraft | null {
  if (typeof rawParsed !== "object" || rawParsed === null) return null;

  const record = rawParsed as Record<string, unknown>;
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
}

export const announcementDraftStore =
  createLocalDraftStore<AnnouncementLocalDraft>({
    storageKey: ANNOUNCEMENT_DRAFT_STORAGE_KEY,
    eventName: "sfm:announcement-draft-updated",
    parse: parseAnnouncementDraft,
  });

export const subscribeAnnouncementDraft = announcementDraftStore.subscribe;
export const readAnnouncementDraftRaw = announcementDraftStore.readRaw;
export const parseAnnouncementDraftRaw = announcementDraftStore.parseRaw;
export const readAnnouncementDraft = announcementDraftStore.read;
export const writeAnnouncementDraft = announcementDraftStore.write;
export const clearAnnouncementDraft = announcementDraftStore.clear;

export { formatDraftTime };
