"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { SFMError404Graphic } from "@/app/components/SFMError404Graphic";
import { Button } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";

interface PitchBlueprintProps {
  readonly className?: string;
}

function PitchBlueprint({ className }: PitchBlueprintProps) {
  // วาดเส้นกรอบสนามกีฬาเป็นพื้นหลังของหน้าข้อผิดพลาด 404
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-3 select-none border-[1.5px] sm:inset-5 md:inset-7",
        className,
      )}
      aria-hidden="true"
    >
      {/* Top-left corner arc */}
      <svg
        className="absolute left-0 top-0 h-6 w-6 sm:h-7 sm:w-7"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M0 28 A28 28 0 0 0 28 0"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Top-right corner arc */}
      <svg
        className="absolute right-0 top-0 h-6 w-6 sm:h-7 sm:w-7"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M0 0 A28 28 0 0 0 28 28"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Bottom-left corner arc */}
      <svg
        className="absolute bottom-0 left-0 h-6 w-6 sm:h-7 sm:w-7"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M0 0 A28 28 0 0 1 28 28"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Bottom-right corner arc */}
      <svg
        className="absolute bottom-0 right-0 h-6 w-6 sm:h-7 sm:w-7"
        viewBox="0 0 28 28"
        fill="none"
      >
        <path
          d="M28 0 A28 28 0 0 0 0 28"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Center halfway line */}
      <div className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-current" />

      {/* Center circle & kickoff spot */}
      <svg
        className="absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 sm:h-60 sm:w-60 md:h-72 md:w-72"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle
          cx="100"
          cy="100"
          r="84"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="100" cy="100" r="3" fill="currentColor" />
      </svg>

      {/* Left penalty area, goal box, goal mouth, penalty spot & arc */}
      <svg
        className="absolute left-0 top-1/2 h-[58%] w-auto -translate-y-1/2 overflow-visible"
        viewBox="0 0 220 400"
        fill="none"
      >
        <rect
          x="-14"
          y="152"
          width="14"
          height="96"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="0"
          y="96"
          width="58"
          height="208"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="0"
          y="8"
          width="160"
          height="384"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="110" cy="200" r="3" fill="currentColor" />
        <path
          d="M160 132 A78 78 0 0 1 160 268"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>

      {/* Right penalty area, goal box, goal mouth, penalty spot & arc */}
      <svg
        className="absolute right-0 top-1/2 h-[58%] w-auto -translate-y-1/2 overflow-visible"
        viewBox="0 0 220 400"
        fill="none"
      >
        <rect
          x="220"
          y="152"
          width="14"
          height="96"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="162"
          y="96"
          width="58"
          height="208"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="60"
          y="8"
          width="160"
          height="384"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="110" cy="200" r="3" fill="currentColor" />
        <path
          d="M60 132 A78 78 0 0 0 60 268"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

export function SFMError404Screen() {
  // หน้าจอแจ้งไม่พบหน้า (404) พร้อมเอฟเฟกต์สปอตไลต์ตามเคอร์เซอร์และปุ่มย้อนกลับ
  const router = useRouter();
  const containerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // ติดตามตำแหน่งเคอร์เซอร์เพื่อสร้างเอฟเฟกต์สปอตไลต์และการเอียงภาพอย่างนุ่มนวล
    const el = containerRef.current;
    if (!el) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

    if (prefersReducedMotion || isCoarsePointer) {
      return;
    }

    let rect = el.getBoundingClientRect();
    let currentX = rect.width * 0.5;
    let currentY = rect.height * 0.44;
    let targetX = currentX;
    let targetY = currentY;
    let rafId: number | null = null;

    const applyVars = () => {
      // อัปเดตตัวแปร CSS สำหรับตำแหน่งสปอตไลต์และค่าความเอียง
      el.style.setProperty("--spot-x", `${currentX.toFixed(1)}px`);
      el.style.setProperty("--spot-y", `${currentY.toFixed(1)}px`);

      const normX = rect.width > 0 ? (currentX / rect.width - 0.5) * 2 : 0;
      const normY = rect.height > 0 ? (currentY / rect.height - 0.5) * 2 : 0;
      el.style.setProperty("--tilt-x", normX.toFixed(3));
      el.style.setProperty("--tilt-y", normY.toFixed(3));
    };

    const tick = () => {
      // ไล่ค่าตำแหน่งสปอตไลต์แบบนุ่มนวลในแต่ละเฟรม
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
        currentX = targetX;
        currentY = targetY;
        applyVars();
        rafId = null;
        return;
      }

      currentX += dx * 0.12;
      currentY += dy * 0.12;
      applyVars();
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      // เริ่มลูปแอนิเมชันสปอตไลต์หากยังไม่ได้ทำงานอยู่
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      // อัปเดตเป้าหมายตำแหน่งสปอตไลต์ตามตำแหน่งเมาส์
      targetX = event.clientX - rect.left;
      targetY = event.clientY - rect.top;
      startLoop();
    };

    const handlePointerLeave = () => {
      // คืนตำแหน่งสปอตไลต์กลับสู่กึ่งกลางเมื่อเมาส์ออกจากหน้าจอ
      targetX = rect.width * 0.5;
      targetY = rect.height * 0.44;
      startLoop();
    };

    const handleResize = () => {
      // คำนวณขนาดพื้นที่หน้าจอใหม่เมื่อปรับขนาดหน้าต่าง
      rect = el.getBoundingClientRect();
    };

    applyVars();
    el.addEventListener("pointermove", handlePointerMove, { passive: true });
    el.addEventListener("pointerleave", handlePointerLeave, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });

    return () => {
      // ยกเลิกแอนิเมชันและลบตัวฟังเหตุการณ์เมาส์และหน้าต่าง
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      el.removeEventListener("pointermove", handlePointerMove);
      el.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const handleGoBack = () => {
    // ย้อนกลับไปหน้าก่อนหน้าหรือกลับหน้าหลักหากไม่มีประวัติการเข้าชม
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/");
  };

  return (
    <main
      ref={containerRef}
      style={
        {
          "--spot-x": "50%",
          "--spot-y": "44%",
          "--tilt-x": "0",
          "--tilt-y": "0",
        } as React.CSSProperties
      }
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-white px-4 py-10"
    >
      {/* Subtle base sports pitch blueprint (matches LoadingScreen) */}
      <PitchBlueprint className="border-slate-200/90 text-slate-200/90" />

      {/* Interactive stadium spotlight wash following pointer */}
      <div
        className="pointer-events-none absolute inset-0 select-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(460px circle at var(--spot-x) var(--spot-y), rgba(253, 214, 10, 0.14), rgba(37, 99, 235, 0.05) 42%, transparent 72%)",
        }}
      />

      {/* Illuminated pitch blueprint revealed strictly inside the spotlight */}
      <div
        className="pointer-events-none absolute inset-0 select-none"
        aria-hidden="true"
        style={{
          maskImage:
            "radial-gradient(360px circle at var(--spot-x) var(--spot-y), black 0%, rgba(0, 0, 0, 0.45) 45%, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(360px circle at var(--spot-x) var(--spot-y), black 0%, rgba(0, 0, 0, 0.45) 45%, transparent 75%)",
        }}
      >
        <PitchBlueprint className="border-brand-blue/45 text-brand-blue/45" />
      </div>

      {/* Main centered content */}
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
        <div
          className="w-[min(92vw,440px)] sm:w-[min(84vw,540px)] md:w-[min(74vw,620px)] lg:w-[min(68vh,680px)] motion-reduce:transform-none"
          style={{
            transform:
              "translate3d(calc(var(--tilt-x) * 6px), calc(var(--tilt-y) * 4px), 0)",
          }}
        >
          <SFMError404Graphic />
        </div>

        <h1 className="mt-4 rounded-full px-4 py-0.5 font-primary text-2xl font-bold tracking-tight text-slate-900 backdrop-blur-[2px] sm:text-3xl">
          404 
        </h1>

        <p className="mt-2.5 max-w-md rounded-2xl  px-3 py-1 font-secondary text-sm leading-relaxed text-slate-500 backdrop-blur-[2px] sm:text-base">
          ไม่พบหน้าที่คุณต้องการ กรุณา
          ตรวจสอบลิงก์อีกครั้งหรือย้อนกลับไปหน้าก่อนหน้า
        </p>

        <div className="mt-7 flex items-center justify-center">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleGoBack}
            className="font-semibold shadow-[0_8px_20px_-6px_rgba(253,214,10,0.65)] hover:shadow-[0_10px_24px_-6px_rgba(253,214,10,0.8)]"
          >
            <ArrowLeft
              className="size-4 transition-transform duration-200 group-hover/button:-translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
            ย้อนกลับ
          </Button>
        </div>
      </div>
    </main>
  );
}
