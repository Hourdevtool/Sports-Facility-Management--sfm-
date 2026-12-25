import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { NewsDetailView } from "@/app/components/news/NewsDetailView";
import { Skeleton } from "@/app/components/ui/skeleton";
import { getPublicAnnouncementById } from "@/services/announcement";

export const metadata: Metadata = {
  title: "รายละเอียดข่าวประชาสัมพันธ์ | SFM",
  description: "อ่านรายละเอียดข่าวสาร ประกาศ และดาวน์โหลดเอกสารแนบจากศูนย์กีฬา SFM",
};

function NewsDetailSkeleton() {
  // โครงร่างโหลดระหว่างดึงข้อมูลประกาศรายรายการ
  return (
    <div className="space-y-6">
      <Skeleton className="h-10 w-48 rounded-full" />
      <Skeleton className="h-[520px] w-full rounded-[22px]" />
    </div>
  );
}

async function NewsDetailLoader({
  paramsPromise,
}: {
  readonly paramsPromise: Promise<{ readonly id: string }>;
}) {
  // ดึงข้อมูลประกาศรายรายการจากฝั่ง Server ตาม id ใน URL
  const { id } = await paramsPromise;
  const result = await getPublicAnnouncementById(id);

  if (!result.ok) {
    notFound();
  }

  return <NewsDetailView item={result.data} />;
}

export default function NewsDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  // หน้าแสดงรายละเอียดประกาศประชาสัมพันธ์รายรายการ
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#F8FAFC] pt-24 pb-16 selection:bg-brand-yellow/40 selection:text-slate-900 sm:pt-28 sm:pb-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-20 -left-24 h-[420px] w-[420px] rounded-full bg-brand-blue/15 blur-3xl" />
        <div className="absolute top-24 -right-24 h-[400px] w-[400px] rounded-full bg-brand-yellow/20 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[1040px] px-4 sm:px-8 lg:px-10">
        <Suspense fallback={<NewsDetailSkeleton />}>
          <NewsDetailLoader paramsPromise={params} />
        </Suspense>
      </div>
    </main>
  );
}
