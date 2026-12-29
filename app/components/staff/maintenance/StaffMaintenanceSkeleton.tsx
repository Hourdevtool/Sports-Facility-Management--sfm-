import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffMaintenanceSkeleton() {
  // โครงร่างระหว่างโหลดหน้ารายการแจ้งซ่อม (ตรงกับขนาด container จริง)
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายการแจ้งซ่อม"
      className="mx-auto w-full max-w-[1140px] flex-1 space-y-5 px-5 py-6 sm:px-10 sm:py-8"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44 rounded-[6px]" />
          <Skeleton className="h-4 w-72 rounded-[6px]" />
        </div>
        <Skeleton className="h-10 w-32 rounded-[6px]" />
      </div>

      <Skeleton className="h-28 w-full rounded-[8px]" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="rounded-[8px] border border-slate-200 bg-white p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-20 rounded-[6px]" />
              <Skeleton className="h-5 w-20 rounded-[6px]" />
            </div>
            <Skeleton className="mt-3 h-4 w-32 rounded-[6px]" />
            <Skeleton className="mt-2 h-5 w-4/5 rounded-[6px]" />
            <Skeleton className="mt-2 h-4 w-full rounded-[6px]" />
            <Skeleton className="mt-4 h-9 w-full rounded-[6px]" />
          </div>
        ))}
      </div>
    </main>
  );
}
