export type ApiEnvelope<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly message: string; readonly status?: number };

const GENERIC_REQUEST_ERROR =
  "เกิดข้อผิดพลาดในการดำเนินการ กรุณาลองใหม่อีกครั้ง";
const NETWORK_ERROR =
  "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง";

export async function requestJson<T>(
  url: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown
): Promise<ApiEnvelope<T>> {
  // ส่งคำขอ API แบบ JSON และคืนผลลัพธ์ในรูปแบบ ApiEnvelope
  try {
    const res = await fetch(url, {
      method,
      headers:
        body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const payload = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        status: res.status,
        message: payload.ok ? GENERIC_REQUEST_ERROR : payload.message,
      };
    }
    return payload;
  } catch {
    return { ok: false, message: NETWORK_ERROR };
  }
}

export async function uploadFormFile<T>(
  url: string,
  file: File,
  fieldName = "file"
): Promise<ApiEnvelope<T>> {
  // อัปโหลดไฟล์ผ่าน FormData ไปยัง API และคืนผลลัพธ์ในรูปแบบ ApiEnvelope
  try {
    const formData = new FormData();
    formData.append(fieldName, file);

    const res = await fetch(url, {
      method: "POST",
      body: formData,
    });
    const payload = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok || !payload.ok) {
      return {
        ok: false,
        message: payload.ok
          ? "ไม่สามารถอัปโหลดไฟล์ได้ กรุณาลองใหม่อีกครั้ง"
          : payload.message,
      };
    }
    return payload;
  } catch {
    return { ok: false, message: NETWORK_ERROR };
  }
}
