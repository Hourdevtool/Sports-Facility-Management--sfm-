const ALLOWED_TAGS = new Set<string>([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "br",
  "p",
  "div",
  "ul",
  "ol",
  "li",
]);

const STRIP_WITH_CONTENT_PATTERN =
  /<(script|style|iframe|object|embed|svg|math|noscript|template)\b[^>]*>[\s\S]*?<\/\1>/gi;

const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g;

const TAG_PATTERN = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;

/**
 * กรอง HTML จาก RichTextEditor ให้เหลือเฉพาะแท็กจัดรูปแบบที่ปลอดภัย
 * ตัด script/style/iframe และ attribute ทั้งหมดออก (ใช้ได้ทั้งฝั่ง Server และ Client)
 */
export function sanitizeRichTextHtml(raw: string): string {
  // ล้างโค้ดอันตรายและแท็กที่ไม่อนุญาตออกจาก HTML ของ RichTextEditor
  if (!raw) return "";

  const withoutDangerousBlocks = raw
    .replace(HTML_COMMENT_PATTERN, "")
    .replace(STRIP_WITH_CONTENT_PATTERN, "");

  return withoutDangerousBlocks
    .replace(TAG_PATTERN, (fullMatch, rawTagName: string) => {
      // กรองแท็กแต่ละตัวให้เหลือเฉพาะแท็กจัดรูปแบบที่อนุญาตและตัด attribute ทิ้ง
      const tag = rawTagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        return "";
      }
      const isClosing = fullMatch.startsWith("</");
      if (tag === "br") {
        return isClosing ? "" : "<br />";
      }
      return isClosing ? `</${tag}>` : `<${tag}>`;
    })
    .trim();
}

const ENTITY_MAP: Readonly<Record<string, string>> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

/**
 * แปลง RichText HTML เป็นข้อความล้วนสำหรับนับความยาว ตรวจสอบความว่าง และค้นหา
 */
export function extractPlainText(html: string): string {
  // ถอดแท็ก HTML ออกทั้งหมดเพื่อดึงเฉพาะข้อความล้วนและแปลง entity พื้นฐาน
  if (!html) return "";

  const withLineBreaks = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "");

  const decoded = withLineBreaks.replace(
    /&(nbsp|amp|lt|gt|quot|#39);/gi,
    (entity) => ENTITY_MAP[entity.toLowerCase()] ?? entity
  );

  return decoded.replace(/\n{3,}/g, "\n\n").trim();
}
