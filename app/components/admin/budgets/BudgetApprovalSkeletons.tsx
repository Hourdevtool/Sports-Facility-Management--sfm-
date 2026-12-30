import { Skeleton } from "@/app/components/ui/skeleton";

export function AdminBudgetsSkeleton() {
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าอนุมัติงบประมาณ"
      className="flex min-h-dvh flex-1 flex-col bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-48 rounded-[6px]" />
            <Skeleton className="h-4 w-72 rounded-[6px]" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-24 rounded-[6px]" />
            <Skeleton className="h-9 w-24 rounded-[6px]" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 border-t border-slate-200/70 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>

        <div className="mt-5 grid grid-cols-1 gap-px overflow-hidden rounded-[8px] border border-slate-200/80 bg-slate-200/80 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 rounded-none bg-white" />
          <Skeleton className="h-24 rounded-none bg-white" />
          <Skeleton className="h-24 rounded-none bg-white" />
          <Skeleton className="h-24 rounded-none bg-white" />
        </div>
      </div>

      <div className="space-y-0 divide-y divide-slate-100">
        <div className="px-5 py-3 sm:px-8">
          <Skeleton className="h-9 w-96 max-w-full rounded-[6px]" />
        </div>
        <div className="px-5 py-3 sm:px-8">
          <Skeleton className="h-10 w-full rounded-[6px]" />
        </div>
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8"
          >
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-64 max-w-[75%] rounded-[6px]" />
              <Skeleton className="h-3.5 w-80 max-w-[90%] rounded-[6px]" />
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-24 rounded-[6px]" />
              <Skeleton className="h-5 w-20 rounded-[6px]" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export function AdminBudgetDetailSkeleton() {
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายละเอียดคำขออนุมัติงบประมาณ"
      className="flex min-h-dvh flex-1 flex-col bg-white xl:flex-row"
    >
      <div className="flex-1 divide-y divide-slate-200/80">
        <div className="space-y-2 px-5 py-4 sm:px-8">
          <Skeleton className="h-4 w-40 rounded-[6px]" />
          <Skeleton className="h-7 w-72 max-w-full rounded-[6px]" />
        </div>
        <div className="grid grid-cols-1 gap-px bg-slate-200/80 sm:grid-cols-2 2xl:grid-cols-4">
          <Skeleton className="h-20 rounded-none bg-slate-50" />
          <Skeleton className="h-20 rounded-none bg-slate-50" />
          <Skeleton className="h-20 rounded-none bg-slate-50" />
          <Skeleton className="h-20 rounded-none bg-slate-50" />
        </div>
        <div className="space-y-4 px-5 py-6 sm:px-8">
          <Skeleton className="h-14 w-full rounded-[8px]" />
          <Skeleton className="h-56 w-full rounded-[8px]" />
          <Skeleton className="h-40 w-full rounded-[8px]" />
        </div>
      </div>

      <aside className="w-full shrink-0 border-t border-slate-200/80 bg-slate-50 p-6 xl:w-[420px] xl:border-t-0 xl:border-l 2xl:w-[460px]">
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-[8px] bg-white" />
          <Skeleton className="h-36 w-full rounded-[8px] bg-white" />
          <Skeleton className="h-48 w-full rounded-[8px] bg-white" />
        </div>
      </aside>
    </main>
  );
}
