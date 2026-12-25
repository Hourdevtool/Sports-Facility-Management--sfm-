"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import Image from "next/image";

export function ReportAmbientBalls() {
  // แสดงภาพลูกกีฬาตกแต่งพื้นหลังพร้อมแอนิเมชันลอยตัวสำหรับหน้าแจ้งปัญหา
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // ตั้งค่าแอนิเมชันเปิดตัวและลอยตัวของลูกกีฬาเมื่อไม่ปิดการเคลื่อนไหว
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // สร้าง GSAP context สำหรับแอนิเมชันลูกกีฬาทั้งสามลูก
      const ctx = gsap.context(() => {
        // กำหนดแอนิเมชันเข้าฉากและลอยขึ้นลงต่อเนื่องของลูกกีฬา
        gsap.fromTo(
          ".report-ball-entrance",
          { scale: 0.85, opacity: 0, y: 18 },
          {
            scale: 1,
            opacity: 1,
            y: 0,
            duration: 0.9,
            stagger: 0.14,
            ease: "expo.out",
          }
        );

        gsap.to(".report-ball-soccer", {
          y: -14,
          rotation: -4,
          duration: 3.4,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });

        gsap.to(".report-ball-volley", {
          y: 12,
          rotation: 10,
          duration: 3.8,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 0.4,
        });

        gsap.to(".report-ball-basket", {
          y: -16,
          rotation: 6,
          duration: 3.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 0.2,
        });
      }, containerRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Left: Soccer ball */}
      <div className="report-ball-entrance absolute top-[20%] left-[3%] hidden lg:block xl:left-[5%]">
        <div className="report-ball-soccer relative h-28 w-28 -rotate-12 drop-shadow-[0_18px_28px_rgba(37,99,235,0.18)] xl:h-36 xl:w-36">
          <Image
            src="/asset/ball.png"
            alt=""
            fill
            sizes="(min-width: 1280px) 144px, 112px"
            className="object-contain"
          />
        </div>
      </div>

      {/* Left: Volleyball */}
      <div className="report-ball-entrance absolute bottom-[14%] left-[4%] hidden lg:block xl:left-[7%]">
        <div className="report-ball-volley relative h-24 w-24 rotate-12 drop-shadow-[0_18px_28px_rgba(15,23,42,0.12)] xl:h-32 xl:w-32">
          <Image
            src="/asset/voleyball.png"
            alt=""
            fill
            sizes="(min-width: 1280px) 128px, 96px"
            className="object-contain"
          />
        </div>
      </div>

      {/* Right: Basketball */}
      <div className="report-ball-entrance absolute top-[32%] right-[3%] hidden lg:block xl:right-[5%]">
        <div className="report-ball-basket relative h-28 w-28 -rotate-6 drop-shadow-[0_18px_28px_rgba(232,192,0,0.22)] xl:h-40 xl:w-40">
          <Image
            src="/asset/basketball.png"
            alt=""
            fill
            sizes="(min-width: 1280px) 160px, 112px"
            className="object-contain"
          />
        </div>
      </div>
    </div>
  );
}
