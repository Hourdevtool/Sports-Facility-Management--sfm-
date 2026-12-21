import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

export interface AuthShowcasePanelProps {
  titleLines?: readonly [string, string];
  subtitle?: string;
  className?: string;
}

export function AuthShowcasePanel({
  titleLines = ["ดูตารางสนามว่าง", "จองได้ในไม่กี่ขั้นตอน"],
  subtitle = "สำหรับผู้ใช้งาน โค้ช เจ้าหน้าที่ และคณะกรรมการ",
  className,
}: AuthShowcasePanelProps) {
  // แสดงแผงประชาสัมพันธ์ด้านข้างสำหรับหน้าเข้าสู่ระบบและสมัครสมาชิก
  return (
    <aside
      aria-label="ข้อมูลระบบ SFM"
      className={cn(
        "relative flex flex-col justify-between overflow-hidden bg-brand-blue text-brand-text selection:bg-brand-yellow selection:text-slate-900",
        "w-full pt-24 sm:pt-28 lg:min-h-dvh lg:w-[44%] lg:pt-10 xl:w-[42%]",
        className
      )}
    >
      {/* Top Brand Logo + Editorial Copy */}
      <div className="relative z-10 flex flex-col px-6 sm:px-10 lg:px-12 xl:px-14">
        <Link
          href="/"
          aria-label="กลับหน้าหลัก SFM"
          className="inline-flex size-10 items-center justify-center rounded-[12px] bg-white p-2 shadow-[0_8px_20px_rgba(15,23,42,0.18)] transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-yellow/80 active:scale-[0.98] sm:size-11"
        >
          <Image
            src="/icon.svg"
            alt="โลโก้ SFM"
            width={28}
            height={28}
            className="size-full object-contain"
            priority
          />
        </Link>

        <div className="mt-7 sm:mt-9 lg:mt-24 xl:mt-28">
          <h2 className="font-primary text-[26px] leading-[1.28] font-bold tracking-tight text-balance text-white sm:text-3xl lg:text-[34px] xl:text-[38px]">
            {titleLines[0]}
            <br />
            {titleLines[1]}
          </h2>
          <p className="mt-3 hidden max-w-sm font-secondary text-sm leading-relaxed text-white/85 sm:block sm:text-[15px]">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Bottom Court Blueprint Graphic */}
      <div className="relative z-0 mt-6 flex w-full items-end justify-center px-4 sm:mt-8 sm:px-8 lg:mt-10 lg:px-6 xl:px-8">
        <div className="relative w-full max-w-[440px] lg:max-w-[540px]">
          <Image
            src="/authasset/feild.svg"
            alt=""
            width={600}
            height={400}
            priority
            aria-hidden="true"
            className="pointer-events-none block h-auto w-full translate-y-4 select-none object-contain object-bottom lg:translate-y-2"
          />
        </div>
      </div>
    </aside>
  );
}

export default AuthShowcasePanel;
