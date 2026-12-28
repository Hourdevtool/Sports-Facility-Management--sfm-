"use client";

import * as React from "react";
import gsap from "gsap";

export function StaffUnassignedBackdrop() {
  // พื้นหลังตกแต่งหน้าไม่พบสนามที่ดูแลด้วย GSAP (วงกลมไล่สี SFM + ลายเส้นสนามกีฬา + Parallax ตามเมาส์)
  const backdropRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        // 1. เปิดตัววงกลมไล่สีพื้นหลังแบบนุ่มนวลแล้วค่อยๆ ลอยตัวช้าๆ
        gsap.fromTo(
          ".sfm-bg-orb",
          { scale: 0.9, opacity: 0 },
          {
            scale: 1,
            opacity: 1,
            duration: 1.0,
            stagger: 0.14,
            ease: "expo.out",
          }
        );

        gsap.to(".sfm-bg-orb-blue", {
          x: 28,
          y: 22,
          scale: 1.06,
          duration: 9.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });

        gsap.to(".sfm-bg-orb-yellow", {
          x: -26,
          y: -20,
          scale: 1.08,
          duration: 11,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 0.6,
        });

        gsap.to(".sfm-bg-orb-navy", {
          x: 18,
          y: -24,
          scale: 1.05,
          duration: 13,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          delay: 0.3,
        });

        // 2. วาดลายเส้นสนามกีฬาพื้นหลังตอนเข้าหน้า
        const courtPaths = gsap.utils.toArray<SVGGeometryElement>(
          ".sfm-court-stroke"
        );
        courtPaths.forEach((path) => {
          const length = path.getTotalLength();
          gsap.set(path, {
            strokeDasharray: length,
            strokeDashoffset: length,
          });
        });

        gsap.to(courtPaths, {
          strokeDashoffset: 0,
          duration: 1.25,
          stagger: 0.08,
          ease: "expo.out",
          delay: 0.1,
        });

        // 3. จุดพิกัดมุมสนามค่อยๆ หายใจช้าๆ
        gsap.to(".sfm-court-node", {
          scale: 1.35,
          opacity: 0.75,
          transformOrigin: "center center",
          duration: 2.8,
          stagger: 0.45,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        });
      }, backdropRef);

      return () => ctx.revert();
    });

    // 4. Parallax บางๆ ตามตำแหน่งเมาส์เฉพาะอุปกรณ์เดสก์ท็อป (fine pointer)
    mm.add(
      "(prefers-reduced-motion: no-preference) and (pointer: fine)",
      () => {
        const container = backdropRef.current;
        if (!container) return;

        const orbsLayer = container.querySelector<HTMLElement>(
          ".sfm-parallax-orbs"
        );
        const courtLayer = container.querySelector<HTMLElement>(
          ".sfm-parallax-court"
        );
        if (!orbsLayer || !courtLayer) return;

        const moveOrbsX = gsap.quickTo(orbsLayer, "x", {
          duration: 1.1,
          ease: "power3.out",
        });
        const moveOrbsY = gsap.quickTo(orbsLayer, "y", {
          duration: 1.1,
          ease: "power3.out",
        });
        const moveCourtX = gsap.quickTo(courtLayer, "x", {
          duration: 1.3,
          ease: "power3.out",
        });
        const moveCourtY = gsap.quickTo(courtLayer, "y", {
          duration: 1.3,
          ease: "power3.out",
        });

        const handlePointerMove = (event: PointerEvent) => {
          const nx = event.clientX / window.innerWidth - 0.5;
          const ny = event.clientY / window.innerHeight - 0.5;
          moveOrbsX(nx * -28);
          moveOrbsY(ny * -22);
          moveCourtX(nx * 14);
          moveCourtY(ny * 10);
        };

        window.addEventListener("pointermove", handlePointerMove, {
          passive: true,
        });
        return () => {
          window.removeEventListener("pointermove", handlePointerMove);
        };
      }
    );

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={backdropRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* ชั้นที่ 1: วงกลมไล่สีตามพาเลตต์ SFM (Brand Blue, Brand Yellow/Gold, Deep Navy) */}
      <div className="sfm-parallax-orbs absolute inset-0">
        <div
          className="sfm-bg-orb sfm-bg-orb-blue absolute -top-32 -left-24 size-[460px] rounded-full sm:size-[620px]"
          style={{
            background:
              "radial-gradient(circle, rgba(37, 99, 235, 0.24) 0%, rgba(60, 85, 208, 0.09) 46%, rgba(37, 99, 235, 0) 72%)",
          }}
        />
        <div
          className="sfm-bg-orb sfm-bg-orb-yellow absolute -right-28 -bottom-32 size-[480px] rounded-full sm:size-[640px]"
          style={{
            background:
              "radial-gradient(circle, rgba(253, 214, 10, 0.30) 0%, rgba(229, 193, 0, 0.11) 46%, rgba(253, 214, 10, 0) 72%)",
          }}
        />
        <div
          className="sfm-bg-orb sfm-bg-orb-navy absolute top-[18%] right-[12%] size-[340px] rounded-full sm:size-[440px]"
          style={{
            background:
              "radial-gradient(circle, rgba(38, 40, 115, 0.12) 0%, rgba(60, 85, 208, 0.04) 48%, rgba(38, 40, 115, 0) 72%)",
          }}
        />
      </div>

      {/* ชั้นที่ 2: ลายเส้นสนามกีฬาเต็มหน้าจอแบบ Architectural Blueprint */}
      <div className="sfm-parallax-court absolute inset-0 flex items-center justify-center">
        <svg
          viewBox="0 0 1440 900"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          className="size-full"
        >
          {/* กรอบสนามหลัก */}
          <rect
            x="72"
            y="64"
            width="1296"
            height="772"
            rx="20"
            stroke="#0F172A"
            strokeOpacity="0.06"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />

          {/* เส้นกลางสนาม */}
          <line
            x1="720"
            y1="64"
            x2="720"
            y2="836"
            stroke="#0F172A"
            strokeOpacity="0.06"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />

          {/* วงกลมกลางสนาม */}
          <circle
            cx="720"
            cy="450"
            r="168"
            stroke="#2563EB"
            strokeOpacity="0.14"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />
          <circle
            cx="720"
            cy="450"
            r="268"
            stroke="#0F172A"
            strokeOpacity="0.045"
            strokeWidth="1.25"
            className="sfm-court-stroke"
          />

          {/* เขตโทษและโค้งสนามฝั่งซ้าย (Brand Blue Accent) */}
          <rect
            x="72"
            y="270"
            width="176"
            height="360"
            stroke="#0F172A"
            strokeOpacity="0.06"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />
          <path
            d="M248 332C302 356 336 400 336 450C336 500 302 544 248 568"
            stroke="#2563EB"
            strokeOpacity="0.2"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />

          {/* เขตโทษและโค้งสนามฝั่งขวา (Gold Accent) */}
          <rect
            x="1192"
            y="270"
            width="176"
            height="360"
            stroke="#0F172A"
            strokeOpacity="0.06"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />
          <path
            d="M1192 332C1138 356 1104 400 1104 450C1104 500 1138 544 1192 568"
            stroke="#E5C100"
            strokeOpacity="0.28"
            strokeWidth="1.5"
            className="sfm-court-stroke"
          />

          {/* จุดพิกัดมุมสนาม */}
          <circle
            cx="248"
            cy="270"
            r="4.5"
            fill="#2563EB"
            fillOpacity="0.32"
            className="sfm-court-node"
          />
          <circle
            cx="248"
            cy="630"
            r="4.5"
            fill="#2563EB"
            fillOpacity="0.24"
            className="sfm-court-node"
          />
          <circle
            cx="1192"
            cy="270"
            r="4.5"
            fill="#E5C100"
            fillOpacity="0.4"
            className="sfm-court-node"
          />
          <circle
            cx="1192"
            cy="630"
            r="4.5"
            fill="#E5C100"
            fillOpacity="0.32"
            className="sfm-court-node"
          />
        </svg>
      </div>
    </div>
  );
}
