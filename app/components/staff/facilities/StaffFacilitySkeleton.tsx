import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffFacilitySkeleton() {
  // โครงสร้างโหลดชั่วคราวแบบ Edge-to-Edge ตรงกับ Command Bar และ Weekly Time-Grid เริ่มต้น
  return (
    <main
      id="dashboard-main"
      tabIndex={-1}
      className="flex min-h-full w-full flex-col bg-white focus:outline-none"
    >
      {/* Edge-to-Edge Civic Command Bar Skeleton */}
      <div className="border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-64" />
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Skeleton className="h-11 flex-1 rounded-lg sm:h-9 sm:w-28 sm:flex-none" />
            <Skeleton className="h-11 flex-1 rounded-lg sm:h-9 sm:w-28 sm:flex-none" />
            <Skeleton className="h-11 w-full rounded-lg sm:h-9 sm:w-32" />
          </div>
        </div>
      </div>

      {/* Week Toolbar Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-200/90">
            <Skeleton className="h-9 w-9 rounded-none sm:h-8 sm:w-8" />
            <Skeleton className="h-9 w-12 rounded-none border-x border-slate-200/90 sm:h-8" />
            <Skeleton className="h-9 w-9 rounded-none sm:h-8 sm:w-8" />
          </div>
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="hidden h-4 w-44 lg:block" />
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>
      </div>

      {/* Time-Grid Day Header Skeleton (3-col Mobile / 7-col Desktop) */}
      <div className="flex border-b border-slate-200/80 bg-white">
        <div className="w-14 shrink-0 border-r border-slate-200/60 sm:w-16" />
        <div className="grid flex-1 grid-cols-3 md:grid-cols-7">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className={
                idx >= 3
                  ? "hidden flex-col items-center justify-center gap-1 border-r border-slate-200/60 py-2.5 last:border-r-0 md:flex"
                  : "flex flex-col items-center justify-center gap-1 border-r border-slate-200/60 py-2.5 last:border-r-0"
              }
            >
              <Skeleton className="h-5 w-12 rounded-md" />
              <Skeleton className="h-3 w-8" />
            </div>
          ))}
        </div>
      </div>

      {/* Hourly Grid Skeleton */}
      <div className="flex flex-1">
        <div className="w-14 shrink-0 space-y-12 border-r border-slate-200/60 px-2 py-6 sm:w-16">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="ml-auto h-3 w-9" />
          ))}
        </div>
        <div className="grid flex-1 grid-cols-3 md:grid-cols-7">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div
              key={idx}
              className={
                idx >= 3
                  ? "hidden space-y-4 border-r border-slate-200/60 p-2 last:border-r-0 md:block"
                  : "space-y-4 border-r border-slate-200/60 p-2 last:border-r-0"
              }
            >
              <Skeleton className="h-16 w-full rounded-lg" />
              {idx % 2 === 0 ? (
                <Skeleton className="mt-10 h-24 w-full rounded-lg" />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
