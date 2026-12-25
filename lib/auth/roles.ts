import type { UserRole } from "@/types/auth";

export const USER_ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  user: "ผู้ใช้งานทั่วไป",
  coach: "โค้ช",
  staff: "เจ้าหน้าที่สนาม",
  admin: "ผู้ดูแลระบบ",
};

export function getUserRoleLabel(role: UserRole): string {
  // แปลงรหัสบทบาทผู้ใช้เป็นชื่อภาษาไทยสำหรับแสดงผล
  return USER_ROLE_LABELS[role];
}

export function formatPhoneNumber(phone: string): string {
  // จัดรูปแบบเบอร์โทรศัพท์ 9 หรือ 10 หลักให้มีขีดคั่นอ่านง่าย
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  return phone;
}
