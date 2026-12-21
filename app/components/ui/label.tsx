import * as React from "react";

import { cn } from "@/lib/utils";

function Label({
  className,
  ...props
}: React.ComponentProps<"label">) {
  // ป้ายชื่อกำกับช่องกรอกข้อมูล (Label) ที่รองรับสถานะ disabled ร่วมกับ input
  return (
    <label
      data-slot="label"
      className={cn(
        "flex items-center gap-2 font-secondary text-sm leading-none font-medium text-slate-800 select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Label };
