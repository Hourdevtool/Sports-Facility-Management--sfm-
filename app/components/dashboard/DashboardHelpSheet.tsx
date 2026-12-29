"use client";

import * as React from "react";
import { HelpCircle, Keyboard, ListChecks, Tag } from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import { Separator } from "@/app/components/ui/separator";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/app/components/ui/sheet";
import type { DashboardBadgeVariant, DashboardRole } from "@/types/dashboard";

export interface DashboardHelpSheetProps {
  readonly role: DashboardRole;
  readonly roleLabel: string;
}

interface RoleHelpStatusItem {
  readonly label: string;
  readonly variant: DashboardBadgeVariant;
  readonly meaning: string;
}

interface RoleHelpConfig {
  readonly summary: string;
  readonly statuses: readonly RoleHelpStatusItem[];
  readonly steps: readonly string[];
}

const GOAL_FOLDER_STATUSES: readonly RoleHelpStatusItem[] = [
  {
    label: "ตามเป้า",
    variant: "success",
    meaning: "ตัวชี้วัดหรือแผนงานที่ดำเนินการได้ตามเกณฑ์เป้าหมายในช่วงเวลาที่เลือก",
  },
  {
    label: "ต้องเฝ้าระวัง",
    variant: "warning",
    meaning: "รายการที่มีแนวโน้มชะลอตัวหรือใกล้ถึงเกณฑ์เตือน ควรติดตามเพิ่มเติม",
  },
  {
    label: "ล่าช้า",
    variant: "destructive",
    meaning: "รายการที่ต่ำกว่าแผนหรือมีปัญหาค้างสะสม ควรเปิดดูคำแนะนำเพื่อเร่งแก้ไข",
  },
];

const ROLE_HELP_CONFIG: Readonly<Record<DashboardRole, RoleHelpConfig>> = {
  admin: {
    summary:
      "คู่มืออ่านรายงานวิเคราะห์งบประมาณ อัตราการใช้งานสนาม และสถานะเป้าหมายสำหรับคณะกรรมการบริหาร",
    statuses: GOAL_FOLDER_STATUSES,
    steps: [
      "สลับช่วงเวลาด้านขวาบน (7 วันล่าสุด / 30 วันล่าสุด / ไตรมาสนี้) เพื่อเปรียบเทียบตัวชี้วัดและแนวโน้มรายงวด",
      "กดปุ่มสลับชุดข้อมูลในกราฟเส้นเพื่อดูยอดเบิกจ่ายจริงเทียบแผน หรือคลิกแถบอัตราใช้งานสนามเพื่อดูรายละเอียดแต่ละแห่ง",
      "ค้นหาในตารางสรุปรายสนาม (กด / เพื่อพิมพ์ค้นหา) แล้วกางลูกศรหน้าแถวเพื่ออ่านข้อเสนอแนะและกดลิงก์ไปยังหน้าจัดการงบประมาณหรือสนาม",
    ],
  },
  staff: {
    summary:
      "คู่มืออ่านรายงานสถิติเช็กอินหน้าสนาม ช่วงเวลาหนาแน่น และประสิทธิภาพการซ่อมบำรุงสำหรับเจ้าหน้าที่",
    statuses: GOAL_FOLDER_STATUSES,
    steps: [
      "เปลี่ยนช่วงเวลาเพื่อติดตามยอดเช็กอิน ความตรงเวลา และความพร้อมสนามเทียบกับรอบก่อนหน้า",
      "แตะหรือชี้ที่ช่องในตารางความหนาแน่นรายชั่วโมง (Heatmap) เพื่อดูจุดพีคและวางแผนจัดคนประจำจุดเช็กอิน",
      "ค้นหาชื่อสนามในตารางสรุปด้านล่าง กางดูคำแนะนำเฉพาะจุด และคลิกลิงก์ไปหน้าเช็กอินหรือใบงานซ่อมได้ทันที",
    ],
  },
  coach: {
    summary:
      "คู่มืออ่านรายงานสถิติเข้าซ้อม ดัชนีความพร้อมทีม และความคืบหน้าการประเมินนักกีฬาสำหรับโค้ช",
    statuses: GOAL_FOLDER_STATUSES,
    steps: [
      "ใช้ตัวเลือกช่วงเวลาด้านบนเพื่อเปรียบเทียบแนวโน้มเข้าซ้อมจริงกับเป้าหมายของทีมในแต่ละรอบ",
      "ดูดัชนีความพร้อมทีมรวมจากมาตรวัดโค้ง พร้อมแถบความฟิต ความทุ่มเท และหมายเหตุใบยินยอมที่ต้องติดตาม",
      "ค้นหาชื่อกลุ่มฝึกซ้อมในตารางสรุป กางดูคำแนะนำรายกลุ่ม และกดลิงก์ไปบันทึกการซ้อมหรือประเมินคัดตัว",
    ],
  },
};

const SHORTCUT_ITEMS = [
  { keyLabel: "/", description: "โฟกัสช่องค้นหาในตารางสรุปข้อมูลทันที" },
  { keyLabel: "Esc", description: "ล้างคำค้นหาในตารางหรือปิดหน้าต่างคู่มือ" },
] as const;

export function DashboardHelpSheet({
  role,
  roleLabel,
}: DashboardHelpSheetProps) {
  // หน้าต่างสไลด์คู่มือการใช้งานแดชบอร์ดวิเคราะห์ข้อมูล คีย์ลัด และความหมายสถานะเป้าหมาย
  const config = ROLE_HELP_CONFIG[role];

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="default"
            className="min-h-11 rounded-lg border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 sm:min-h-10"
          />
        }
      >
        <HelpCircle className="size-4 text-brand-blue" aria-hidden="true" />
        <span>คู่มือใช้งาน</span>
      </SheetTrigger>

      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>คู่มือใช้งาน · {roleLabel}</SheetTitle>
          <SheetDescription>{config.summary}</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Keyboard Shortcuts */}
          <section className="space-y-3" aria-label="คีย์ลัดสำหรับทำงานไว">
            <div className="flex items-center gap-2">
              <Keyboard
                className="size-4 text-brand-blue"
                aria-hidden="true"
              />
              <h3 className="font-primary text-sm font-bold text-slate-900">
                คีย์ลัดสำหรับทำงานไว
              </h3>
            </div>

            <ul className="divide-y divide-slate-200/80 border-y border-slate-200/80">
              {SHORTCUT_ITEMS.map((shortcut) => (
                <li
                  key={shortcut.keyLabel}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <span className="font-secondary text-xs leading-relaxed text-slate-700">
                    {shortcut.description}
                  </span>
                  <kbd className="shrink-0 rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-primary text-xs font-semibold text-slate-900">
                    {shortcut.keyLabel}
                  </kbd>
                </li>
              ))}
            </ul>
          </section>

          <Separator />

          {/* Goal Tracking Status Legend */}
          <section
            className="space-y-3"
            aria-label="ความหมายของสถานะติดตามเป้าหมาย"
          >
            <div className="flex items-center gap-2">
              <Tag className="size-4 text-brand-blue" aria-hidden="true" />
              <h3 className="font-primary text-sm font-bold text-slate-900">
                ความหมายสถานะเป้าหมาย
              </h3>
            </div>

            <ul className="space-y-3">
              {config.statuses.map((status) => (
                <li key={status.label} className="flex items-start gap-3">
                  <Badge variant={status.variant} className="mt-0.5 shrink-0">
                    {status.label}
                  </Badge>
                  <p className="font-secondary text-xs leading-relaxed text-slate-600">
                    {status.meaning}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <Separator />

          {/* 3-Step Analytics Guide */}
          <section className="space-y-3" aria-label="วิธีใช้งานรายงานวิเคราะห์">
            <div className="flex items-center gap-2">
              <ListChecks
                className="size-4 text-brand-blue"
                aria-hidden="true"
              />
              <h3 className="font-primary text-sm font-bold text-slate-900">
                วิธีใช้งานรายงานวิเคราะห์
              </h3>
            </div>

            <ol className="space-y-3">
              {config.steps.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-navy-surface font-primary text-xs font-bold text-white tabular-nums">
                    {index + 1}
                  </span>
                  <p className="pt-0.5 font-secondary text-xs leading-relaxed text-slate-700">
                    {step}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <SheetFooter>
          <SheetClose
            render={
              <Button
                type="button"
                variant="secondary"
                size="full"
                className="min-h-11 rounded-lg sm:min-h-10"
              />
            }
          >
            เข้าใจแล้ว
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
