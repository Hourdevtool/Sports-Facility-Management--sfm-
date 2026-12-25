import type { tb_users } from "@/db/schema/users";

// อ้างอิง type ตรงจาก DB schema 
export type UserRecord = typeof tb_users.$inferSelect;
export type UserRole = UserRecord["role"];


export type LoginInput = {
  readonly username: string;
  readonly password: string;
};

// ข้อมูลขั้นต่ำที่ฝังใน JWT
export type SessionPayload = {
  readonly sub: string; // user_id
  readonly role: UserRole;
};

// ข้อมูลผู้ใช้ที่ปลอดภัยสำหรับส่งกลับหน้าเว็บ
export type AuthUserDTO = {
  readonly user_id: string;
  readonly username: string;
  readonly full_name: string;
  readonly role: UserRole;
};

// ข้อมูลโปรไฟล์ผู้ใช้สำหรับหน้า /profile และ /api/me
export type UserProfileDTO = {
  readonly user_id: string;
  readonly username: string;
  readonly full_name: string;
  readonly phone_number: string;
  readonly role: UserRole;
  readonly status: boolean;
  readonly created_at: string | null;
};

export type UpdateProfileInput = {
  readonly fullName: string;
  readonly phoneNumber: string;
};

export type ChangePasswordInput = {
  readonly currentPassword: string;
  readonly newPassword: string;
};

// ผลลัพธ์มาตรฐานของ Service
export type ServiceResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly status: number;
      readonly message: string;
      readonly retryAfterSeconds?: number;
    };



// Register input
export type RegisterInput = {
  readonly username: string;
  readonly password: string;
  readonly fullName: string;
  readonly phoneNumber: string;
};