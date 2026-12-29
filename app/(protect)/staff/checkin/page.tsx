import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { StaffCheckinSkeleton } from "@/app/components/staff/checkin/StaffCheckinSkeleton";
import { StaffCheckinWorkspace } from "@/app/components/staff/checkin/StaffCheckinWorkspace";
import { getServerSession } from "@/lib/auth/session";
import {
  formatBangkokDateLabel,
  getBangkokMinutes,
} from "@/lib/checkin/helpers";

export const metadata: Metadata = {
  title: "ตรวจสอบการจองและเช็กอินสนาม | SFM",
  description:
    "ตรวจสอบรหัสการจอง ยืนยันการเช็กอิน และลงทะเบียนผู้เข้าใช้งานหน้าสนามเฉพาะสนามที่เจ้าหน้าที่รับผิดชอบ",
};

interface StaffCheckinPageProps {
  readonly searchParams: Promise<{
    readonly code?: string | readonly string[];
  }>;
}

async function StaffCheckinLoader({ searchParams }: StaffCheckinPageProps) {
  // ตรวจสอบสิทธิ์เจ้าหน้าที่ดูแลสนามก่อนเปิดพื้นที่ตรวจสอบการจอง
  const session = await getServerSession();
  if (!session || (session.role !== "staff" && session.role !== "admin")) {
    redirect("/login");
  }

  const resolvedSearchParams = await searchParams;
  const rawCode = resolvedSearchParams.code;
  const initialSearchCode =
    typeof rawCode === "string"
      ? rawCode.trim().slice(0, 32)
      : Array.isArray(rawCode) && typeof rawCode[0] === "string"
        ? rawCode[0].trim().slice(0, 32)
        : undefined;

  const initialDateLabel = formatBangkokDateLabel();
  const initialReferenceMinutes = getBangkokMinutes();

  return (
    <StaffCheckinWorkspace
      initialDateLabel={initialDateLabel}
      initialReferenceMinutes={initialReferenceMinutes}
      initialSearchCode={initialSearchCode || undefined}
    />
  );
}

export default function StaffCheckinPage({
  searchParams,
}: StaffCheckinPageProps) {
  // หน้าตรวจสอบการจองและเช็กอินสนามของเจ้าหน้าที่พร้อม Suspense ตามข้อกำหนด cacheComponents
  return (
    <Suspense fallback={<StaffCheckinSkeleton />}>
      <StaffCheckinLoader searchParams={searchParams} />
    </Suspense>
  );
}
