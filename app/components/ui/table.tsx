import * as React from "react";

import { cn } from "@/lib/utils";

function Table({ className, ...props }: React.ComponentProps<"table">) {
  // ตารางข้อมูลมาตรฐานพร้อมตัวครอบที่เลื่อนแนวนอนได้เมื่อหน้าจอแคบ
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn(
          "w-full caption-bottom border-collapse text-left text-sm",
          className
        )}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  // ส่วนหัวตาราง (thead) พร้อมพื้นหลังสีอ่อนและเส้นคั่นด้านล่าง
  return (
    <thead
      data-slot="table-header"
      className={cn(
        "border-b border-slate-200/80 bg-slate-50/70 [&_tr]:border-b-0",
        className
      )}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  // ส่วนเนื้อหาหลักของตาราง (tbody) พร้อมเส้นคั่นระหว่างแถว
  return (
    <tbody
      data-slot="table-body"
      className={cn(
        "divide-y divide-slate-200/65 bg-white [&_tr:last-child]:border-0",
        className
      )}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  // ส่วนท้ายตาราง (tfoot) สำหรับแสดงผลรวมหรือสรุปท้ายตาราง
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t border-slate-200/80 bg-slate-50/60 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  // แถวข้อมูลในตารางพร้อมเอฟเฟกต์ไฮไลต์เมื่อชี้เมาส์หรือถูกเลือก
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "transition-colors duration-150 hover:bg-slate-50/80 data-[state=selected]:bg-blue-50/40",
        className
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  // เซลล์หัวคอลัมน์ในส่วนหัวตาราง
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-4 text-left align-middle font-secondary text-xs font-medium whitespace-nowrap text-slate-500 [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  // เซลล์ข้อมูลมาตรฐานในแต่ละแถวของตาราง
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "px-4 py-3.5 align-middle font-secondary text-sm text-slate-700 [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  // คำอธิบายใต้ตาราง (Table Caption)
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 font-secondary text-xs text-slate-500", className)}
      {...props}
    />
  );
}

export {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
};
