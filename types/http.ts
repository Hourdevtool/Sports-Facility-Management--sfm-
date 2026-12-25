import type { NextResponse } from "next/server";
import type { UserRole } from "@/types/auth";

// ผลลัพธ์มาตรฐานของ API ฝั่ง Client สำหรับรับ JSON จาก jsonOk / jsonError
export type ApiResponse<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly message: string };

// ผลลัพธ์เมื่อไม่ผ่านด่านตรวจ (คืน NextResponse เพื่อ return ออกจาก route ทันที)
export type GuardFail = {
  readonly ok: false;
  readonly response: NextResponse;
};

// ผลลัพธ์มาตรฐานของด่านตรวจ API
export type GuardResult<T> = ({ readonly ok: true } & T) | GuardFail;

// ตั้งค่า Rate Limit ต่อ 1 เส้น API
export type RateLimitOptions = {
  readonly key: string;
  readonly limit: number;
  readonly windowMs: number;
};

// ตัวเลือกสำหรับคำขอที่ต้องยืนยันตัวตน (เช่น GET, DELETE)
export type ProtectedRequestOptions = {
  readonly roles?: readonly UserRole[];
  readonly checkOrigin?: boolean;
  readonly rateLimit?: RateLimitOptions;
};

// ตัวเลือกสำหรับคำขอแก้ไขข้อมูลที่มี JSON Body (เช่น POST, PATCH, PUT)
export type ProtectedJsonOptions = ProtectedRequestOptions & {
  readonly maxBytes?: number;
};
