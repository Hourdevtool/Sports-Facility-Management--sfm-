import "server-only";
import { randomInt } from "node:crypto";

const BOOKING_CODE_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const BOOKING_CODE_LENGTH = 6;

export function generateBookingCode(): string {
  // สร้างรหัสการจอง 6 หลักประกอบด้วยตัวเลข ตัวพิมพ์ใหญ่ และตัวพิมพ์เล็ก ใช้ร่วมกันทั้งการจองปกติและหน้าสนาม
  let code = "";
  for (let i = 0; i < BOOKING_CODE_LENGTH; i += 1) {
    code += BOOKING_CODE_ALPHABET[randomInt(0, BOOKING_CODE_ALPHABET.length)];
  }
  return code;
}
