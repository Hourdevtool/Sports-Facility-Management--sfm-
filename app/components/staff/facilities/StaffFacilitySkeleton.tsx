import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffFacilitySkeleton() {
  // โครงสร้างโหลดชั่วคราวสำหรับหน้าจัดการสนามฝั่งเจ้าหน้าที่ระหว่างตรวจสอบสิทธิ์และดึงตารางเดือน
  return (
    <main
      id="dashboard-main"
      tabIndex={-1}
      className="flex min-h-full flex-col bg-white focus:outline-none"
    >
      {/* Header & Quick Status Band */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 py-5 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-7 w-52" />
              <Skeleton className="h-4 w-72" />
            </div>
            <Skeleton className="h-10 w-48 rounded-[10px]" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-lg" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-56" />
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-24 rounded-md" />
              <Skeleton className="h-9 w-36 rounded-[10px]" />
            </div>
          </div>
        </div>
      </div>

      {/* 100% Full-Width Calendar Skeleton */}
      <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-8 lg:px-10">
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="h-6 w-36" />
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="h-9 w-16 rounded-lg" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-slate-200/80 bg-slate-50/70">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div key={idx} className="flex justify-center py-2.5">
                <Skeleton className="h-4 w-8" />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {Array.from({ length: 35 }).map((_, idx) => (
              <div
                key={idx}
                className="min-h-[104px] border-r border-b border-slate-200/70 p-2 last:border-r-0"
              >
                <Skeleton className="h-5 w-6 rounded-full" />
                <Skeleton className="mt-2 h-5 w-full rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
