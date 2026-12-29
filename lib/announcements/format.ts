import type {
  AnnouncementAttachmentDTO,
  PublicAnnouncementItemDTO,
} from "@/types/announcement";

export interface AnnouncementPreviewCopy {
  readonly title: string;
  readonly summary: string;
}

const THAI_DATE_FORMATTER = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/**
 * แปลงวันที่ ISO เป็นรูปแบบวันที่ภาษาไทยแบบย่อ (เช่น 25 ธ.ค. 2569)
 */
export function formatThaiAnnouncementDate(isoDate: string): string {
  // แปลงสตริงวันที่ ISO เป็นวันที่ภาษาไทยอย่างปลอดภัย
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "-";
  }
  return THAI_DATE_FORMATTER.format(parsed);
}

/**
 * แยกหัวเรื่องและข้อความสรุปจากเนื้อหาข้อความล้วนของประกาศ
 */
export function extractAnnouncementPreview(
  plainText: string,
  attachments: readonly AnnouncementAttachmentDTO[]
): AnnouncementPreviewCopy {
  // แยกบรรทัดแรกเป็นหัวเรื่องและบรรทัดถัดไปเป็นคำอธิบายย่อ
  const lines = plainText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    const hasPdf = attachments.some((item) => item.kind === "pdf");
    return {
      title: hasPdf ? "ประกาศเอกสารแนบ" : "ข่าวสารประชาสัมพันธ์",
      summary: "กดดูรายละเอียดเพื่อเปิดดูข้อมูลและไฟล์แนบทั้งหมด",
    };
  }

  const firstLine = lines[0];
  const restText = lines.slice(1).join(" ").trim();

  if (restText.length > 0) {
    return {
      title: firstLine,
      summary: restText,
    };
  }

  return {
    title: firstLine,
    summary: "กดดูรายละเอียดเพื่ออ่านประกาศฉบับเต็ม",
  };
}

/**
 * คืนค่ารูปภาพแรกของประกาศสำหรับใช้เป็นภาพปกการ์ด
 */
export function getAnnouncementCoverImage(
  attachments: readonly AnnouncementAttachmentDTO[]
): AnnouncementAttachmentDTO | null {
  // ค้นหาไฟล์แนบประเภทภาพรายการแรก
  return attachments.find((item) => item.kind === "image") ?? null;
}

function computeFuzzySimilarity(query: string, target: string): number {
  // คำนวณความใกล้เคียงระดับ bigram สำหรับคำค้นหาที่พิมพ์คลาดเคลื่อนเล็กน้อย
  if (query.length < 2 || target.length < 2) return 0;
  const queryBigrams = new Set<string>();
  for (let i = 0; i < query.length - 1; i += 1) {
    queryBigrams.add(query.slice(i, i + 2));
  }

  let matches = 0;
  for (let i = 0; i < target.length - 1; i += 1) {
    if (queryBigrams.has(target.slice(i, i + 2))) {
      matches += 1;
    }
  }

  return matches / queryBigrams.size;
}

/**
 * ให้คะแนนความเกี่ยวข้องของประกาศกับคำค้นหา (รองรับทั้งตรงตัว แยกคำ และใกล้เคียง)
 */
export function scoreAnnouncementMatch(
  item: PublicAnnouncementItemDTO,
  rawQuery: string
): number {
  // ประเมินคะแนนความตรงกันระหว่างคำค้นหากับหัวข้อ เนื้อหา หมวดหมู่ และชื่อไฟล์แนบ
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 1;

  const { title, summary } = extractAnnouncementPreview(
    item.plainText,
    item.attachments
  );
  const titleLower = title.toLowerCase();
  const bodyLower = `${summary} ${item.plainText}`.toLowerCase();
  const categoryLower = item.categoryLabel.toLowerCase();
  const filesLower = item.attachments
    .map((a) => a.fileName.toLowerCase())
    .join(" ");

  let score = 0;
  if (titleLower.includes(query)) score += 100;
  if (categoryLower.includes(query)) score += 60;
  if (bodyLower.includes(query)) score += 50;
  if (filesLower.includes(query)) score += 40;

  const tokens = query.split(/\s+/).filter((token) => token.length > 0);
  if (tokens.length > 1) {
    let matchedTokens = 0;
    for (const token of tokens) {
      if (
        titleLower.includes(token) ||
        bodyLower.includes(token) ||
        categoryLower.includes(token) ||
        filesLower.includes(token)
      ) {
        matchedTokens += 1;
      }
    }
    if (matchedTokens > 0) {
      score += (matchedTokens / tokens.length) * 45;
    }
  }

  if (score === 0 && query.length >= 2) {
    const titleSimilarity = computeFuzzySimilarity(query, titleLower);
    const bodySimilarity = computeFuzzySimilarity(query, bodyLower);
    const bestSimilarity = Math.max(titleSimilarity, bodySimilarity);
    if (bestSimilarity >= 0.45) {
      score += Math.round(bestSimilarity * 30);
    }
  }

  return score;
}

/**
 * แปลงพาธไฟล์อัปโหลด (/uploads/...) ให้เรียกผ่าน Route Handler (/api/uploads/...)
 * เพื่อรองรับการเปิดดูและดาวน์โหลดไฟล์ที่อัปโหลดหลัง build ได้อย่างเสถียร
 */
export function resolveUploadUrl(
  filePath: string,
  options?: {
    readonly download?: boolean;
    readonly fileName?: string;
  }
): string {
  // แปลง URL ไฟล์อัปโหลดให้เรียกผ่าน API Route พร้อมพารามิเตอร์สำหรับดาวน์โหลด
  const baseUrl = filePath.startsWith("/uploads/")
    ? `/api${filePath}`
    : filePath;

  if (!options?.download) {
    return baseUrl;
  }

  const params = new URLSearchParams({ download: "1" });
  if (options.fileName && options.fileName.trim().length > 0) {
    params.set("name", options.fileName.trim());
  }

  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}${params.toString()}`;
}
