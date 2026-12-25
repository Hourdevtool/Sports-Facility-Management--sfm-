import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffCheckinSkeleton() {
  // โครงร่างจำลองระหว่างรอโหลดหน้าตรวจสอบการจองสนามของเจ้าหน้าที่
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าตรวจสอบการจองสนาม"
      className="flex min-h-full flex-col bg-white pb-20 md:pb-0"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-8 sm:py-5 lg:px-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-8 w-64 rounded-lg" />
                <Skeleton className="h-6 w-28 rounded-full" />
                <Skeleton className="h-6 w-24 rounded-full" />
              </div>
              <Skeleton className="h-4 w-80 max-w-full rounded-md" />
            </div>

            <div className="flex items-center gap-2">
              <Skeleton className="h-10 w-36 rounded-[10px]" />
              <Skeleton className="hidden h-10 w-40 rounded-[10px] sm:block" />
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1440px] px-4 pb-4 sm:px-8 sm:pb-5 lg:px-10">
          <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200/80 bg-white p-3 sm:gap-4 sm:p-5">
            <Skeleton className="h-16 rounded-lg sm:h-24" />
            <Skeleton className="h-16 rounded-lg sm:h-24" />
            <Skeleton className="h-16 rounded-lg sm:h-24" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-4 sm:px-8 sm:py-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Skeleton className="h-9 w-48 rounded-md" />
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-1.5 w-24 rounded-full" />
          </div>
          <Skeleton className="h-6 w-36 rounded-full" />
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2.5">
            <Skeleton className="h-11 w-full rounded-lg sm:h-9 sm:w-80" />
            <Skeleton className="h-11 w-36 rounded-lg sm:h-9" />
            <Skeleton className="h-11 w-40 rounded-lg sm:h-9" />
          </div>
          <Skeleton className="h-5 w-36 rounded-md" />
        </div>

        <div className="space-y-3 md:hidden">
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-36 w-full rounded-lg" />
          <Skeleton className="h-36 w-full rounded-lg" />
        </div>

        <div className="hidden space-y-3 rounded-lg border border-slate-200/80 bg-white p-4 md:block">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}
