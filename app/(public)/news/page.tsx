import type { Metadata } from "next";
import { Suspense } from "react";

import { NewsWorkspace } from "@/app/components/news/NewsWorkspace";
import { Skeleton } from "@/app/components/ui/skeleton";
import { listPublicAnnouncements } from "@/services/announcement";

export const metadata: Metadata = {
  title: "ประชาสัมพันธ์และข่าวสาร | SFM",
  description:
    "ติดตามประกาศสำคัญ กิจกรรมกีฬา ตารางเปิด-ปิดสนาม และข่าวสารล่าสุดจากศูนย์กีฬา SFM",
};

function NewsPageSkeleton() {
  // โครงร่างโหลดระหว่างดึงข้อมูลประกาศจากฐานข้อมูล
  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-11 w-80 max-w-full rounded-xl" />
        <Skeleton className="h-5 w-[460px] max-w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-[22px]" />
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-[400px] w-full rounded-[22px]" />
        <Skeleton className="h-[400px] w-full rounded-[22px]" />
        <Skeleton className="h-[400px] w-full rounded-[22px]" />
      </div>
    </div>
  );
}

async function NewsFeedLoader() {
  // ดึงรายการประกาศประชาสัมพันธ์ฝั่งผู้ใช้ทั่วไปจากฝั่ง Server
  const result = await listPublicAnnouncements();
  const items = result.ok ? result.data : [];

  return <NewsWorkspace initialItems={items} />;
}

export default function NewsPage() {
  // หน้าประชาสัมพันธ์และข่าวสารสำหรับผู้ใช้ทั่วไป
  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[#F8FAFC] pt-16 pb-16 selection:bg-brand-yellow/40 selection:text-slate-900 sm:pt-20 sm:pb-24">
      {/* พื้นหลังตกแต่งโทนสีน้ำเงิน-เหลืองของ SFM */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-20 -left-24 h-[420px] w-[420px] rounded-full bg-brand-blue/15 blur-3xl" />
        <div className="absolute top-24 -right-24 h-[400px] w-[400px] rounded-full bg-brand-yellow/20 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:px-10">
        <Suspense fallback={<NewsPageSkeleton />}>
          <NewsFeedLoader />
        </Suspense>
      </div>
    </main>
  );
}
