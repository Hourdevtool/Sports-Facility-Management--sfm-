import { Skeleton } from "@/app/components/ui/skeleton";

export function StaffMaintenanceSkeleton() {
  // โครงร่างระหว่างโหลดหน้ารายการแจ้งซ่อม (ตรงกับ Full-Bleed Hairline Split Workbench)
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายการแจ้งซ่อม"
      className="flex min-h-dvh flex-1 flex-col bg-white xl:flex-row"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-6 py-4 sm:px-8">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-40 rounded-[6px]" />
            <Skeleton className="h-4 w-64 rounded-[6px]" />
          </div>
          <Skeleton className="h-9 w-24 rounded-[6px]" />
        </div>

        <div className="flex items-center gap-4 border-b border-slate-200/80 px-6 py-3 sm:px-8">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-6 w-20 rounded-[6px]" />
          ))}
        </div>

        <div className="border-b border-slate-200/80 bg-slate-50/50 px-6 py-3 sm:px-8">
          <Skeleton className="h-9 w-full rounded-[6px]" />
        </div>

        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 px-6 py-4 sm:px-8"
            >
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-56 rounded-[6px]" />
                <Skeleton className="h-3.5 w-40 rounded-[6px]" />
              </div>
              <Skeleton className="h-6 w-24 rounded-[6px]" />
            </div>
          ))}
        </div>
      </div>

      <div className="hidden w-[440px] shrink-0 border-l border-slate-200/80 bg-slate-50/40 p-6 xl:block 2xl:w-[480px]">
        <Skeleton className="h-6 w-44 rounded-[6px]" />
        <Skeleton className="mt-4 h-48 w-full rounded-[8px]" />
        <Skeleton className="mt-4 h-24 w-full rounded-[6px]" />
        <Skeleton className="mt-4 h-10 w-full rounded-[6px]" />
      </div>
    </main>
  );
}
