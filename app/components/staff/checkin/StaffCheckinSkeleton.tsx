import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffCheckinSkeleton() {
  // โครงร่างจำลองระหว่างรอโหลดหน้าตรวจสอบการจองสนามของเจ้าหน้าที่
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าตรวจสอบการจองสนาม"
      className="flex min-h-full flex-col bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-5 sm:px-8 sm:pt-7 lg:px-10">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="space-y-2.5">
              <Skeleton className="h-8 w-72 rounded-lg" />
              <Skeleton className="h-4 w-96 max-w-full rounded-md" />
              <div className="flex gap-2 pt-1">
                <Skeleton className="h-5 w-48 rounded-md" />
                <Skeleton className="h-5 w-36 rounded-md" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Skeleton className="h-10 w-60 rounded-lg" />
              <Skeleton className="h-10 w-40 rounded-[10px]" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200/80 bg-white p-5 md:grid-cols-3">
            <Skeleton className="h-24 rounded-lg" />
            <Skeleton className="h-24 rounded-lg" />
            <Skeleton className="h-24 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-6 sm:px-8 lg:px-10">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2.5">
            <Skeleton className="h-9 w-80 max-w-full rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
            <Skeleton className="h-9 w-40 rounded-lg" />
          </div>
          <Skeleton className="h-6 w-44 rounded-md" />
        </div>

        <div className="space-y-3 rounded-lg border border-slate-200/80 bg-white p-4">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
          <Skeleton className="h-14 w-full rounded-md" />
        </div>
      </div>
    </div>
  );
}
