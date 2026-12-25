import { Skeleton } from "@/app/components/ui/skeleton";

export function DashboardSkeleton() {
  // โครงร่างโหลดสำหรับหน้า Dashboard ที่ตรงกับเลย์เอาต์ 3 แถวแบบ Light Clean Bento
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดข้อมูลภาพรวม"
      className="min-h-full bg-slate-50/50"
    >
      <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
        {/* Header Skeleton */}
        <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <Skeleton className="h-8 w-52 rounded-md" />
              <Skeleton className="h-6 w-28 rounded-md" />
            </div>
            <Skeleton className="h-4 w-80 max-w-full rounded-md" />
            <Skeleton className="h-3.5 w-48 rounded-md" />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Skeleton className="h-10 w-36 rounded-lg" />
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>

        {/* Row 1: Unified 4-col KPI Strip Skeleton */}
        <div className="overflow-hidden rounded-[18px] border border-slate-200/85 bg-white">
          <div className="grid grid-cols-1 divide-y divide-slate-200/80 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="size-7 rounded-lg" />
                </div>
                <Skeleton className="h-8 w-28 rounded-md" />
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-3.5 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Row 2: 70/30 Bento Charts Skeleton */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[7fr_3fr]">
          <Skeleton className="h-[320px] w-full rounded-[18px]" />
          <Skeleton className="h-[320px] w-full rounded-[18px]" />
        </div>

        {/* Row 3: 70/30 Expandable Table & Goal Tracking Skeleton */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[7fr_3fr]">
          <Skeleton className="h-[380px] w-full rounded-[18px]" />
          <Skeleton className="h-[380px] w-full rounded-[18px]" />
        </div>
      </div>
    </div>
  );
}
