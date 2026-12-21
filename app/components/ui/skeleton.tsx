import * as React from "react";
import { cn } from "@/lib/utils";

// shadcn/ui Skeleton primitive สำหรับใช้สร้าง loading placeholder ร่วมกันทั้งโปรเจกต์
export function Skeleton({
  className,
  ...props
}: React.ComponentProps<"div">) {
  // แสดงกล่องจำลองสถานะกำลังโหลด (Skeleton) แบบกะพริบจาง ๆ
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none",
        className
      )}
      {...props}
    />
  );
}
