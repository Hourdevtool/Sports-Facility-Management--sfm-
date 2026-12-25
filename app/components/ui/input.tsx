import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: InputPrimitive.Props) {
  // ช่องกรอกข้อความมาตรฐานของระบบพร้อมสไตล์โฟกัสและสถานะผิดพลาด
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full min-w-0 rounded-[12px] border border-slate-200/80 bg-slate-100/85 px-3.5 py-2 font-secondary text-sm text-slate-900 caret-brand-blue transition-[color,background-color,border-color,box-shadow] duration-200 outline-none selection:bg-brand-yellow/40 selection:text-slate-900 placeholder:text-slate-600 hover:border-slate-300 focus-visible:border-brand-blue focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand-blue/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:bg-white aria-invalid:ring-3 aria-invalid:ring-destructive/15 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  );
}

export { Input };
