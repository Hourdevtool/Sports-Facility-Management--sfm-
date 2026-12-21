"use client";

import { useEffect, useState } from "react";

const RING_RADIUS = 23;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;


export function LoadingScreen() {
  // หน้าจอโหลดระบบธีมสนามกีฬาพร้อมวงแหวนแสดงความคืบหน้า
  const [progress, setProgress] = useState<number>(18);

  useEffect(() => {
    // จำลองการเพิ่มเปอร์เซ็นต์ความคืบหน้าการโหลดอย่างต่อเนื่อง
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setProgress(75);
      return;
    }

    const intervalId = window.setInterval(() => {
      // ขยับค่าเปอร์เซ็นต์ขึ้นทีละช่วงจนถึง 98%
      setProgress((prev) => {
        if (prev >= 98) return 98;
        if (prev < 65) return Math.min(65, prev + 7);
        if (prev < 88) return Math.min(88, prev + 3);
        return prev + 1;
      });
    }, 180);

    return () => window.clearInterval(intervalId);
  }, []);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progress / 100);

  return (
    <div
      className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-white px-6 py-4 sm:px-10 sm:py-6"
      role="status"
      aria-live="polite"
      aria-label={`กำลังจัดเตรียมระบบและสนาม ${progress}%`}
    >
      {/* Full-viewport sports pitch blueprint frame (always fits all 4 sides & corners) */}
      <div
        className="pointer-events-none absolute inset-3 select-none border-[1.5px] border-slate-300/80 sm:inset-5 md:inset-7"
        aria-hidden="true"
      >
        {/* Top-left corner arc */}
        <svg
          className="absolute left-0 top-0 h-6 w-6 text-slate-300/80 sm:h-7 sm:w-7"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path d="M0 28 A28 28 0 0 0 28 0" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* Top-right corner arc */}
        <svg
          className="absolute right-0 top-0 h-6 w-6 text-slate-300/80 sm:h-7 sm:w-7"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path d="M0 0 A28 28 0 0 0 28 28" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* Bottom-left corner arc */}
        <svg
          className="absolute bottom-0 left-0 h-6 w-6 text-slate-300/80 sm:h-7 sm:w-7"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path d="M0 0 A28 28 0 0 1 28 28" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* Bottom-right corner arc */}
        <svg
          className="absolute bottom-0 right-0 h-6 w-6 text-slate-300/80 sm:h-7 sm:w-7"
          viewBox="0 0 28 28"
          fill="none"
        >
          <path d="M28 0 A28 28 0 0 0 0 28" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* Center halfway line */}
        <div className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-slate-300/80" />

        {/* Left penalty area, goal box, goal mouth, penalty spot & arc */}
        <svg
          className="absolute left-0 top-1/2 h-[58%] w-auto -translate-y-1/2 overflow-visible text-slate-300/80"
          viewBox="0 0 220 400"
          fill="none"
        >
          <rect x="-14" y="152" width="14" height="96" stroke="currentColor" strokeWidth="1.5" />
          <rect x="0" y="96" width="58" height="208" stroke="currentColor" strokeWidth="1.5" />
          <rect x="0" y="8" width="160" height="384" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="110" cy="200" r="3" fill="currentColor" />
          <path d="M160 132 A78 78 0 0 1 160 268" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        {/* Right penalty area, goal box, goal mouth, penalty spot & arc */}
        <svg
          className="absolute right-0 top-1/2 h-[58%] w-auto -translate-y-1/2 overflow-visible text-slate-300/80"
          viewBox="0 0 220 400"
          fill="none"
        >
          <rect x="220" y="152" width="14" height="96" stroke="currentColor" strokeWidth="1.5" />
          <rect x="162" y="96" width="58" height="208" stroke="currentColor" strokeWidth="1.5" />
          <rect x="60" y="8" width="160" height="384" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="110" cy="200" r="3" fill="currentColor" />
          <path d="M60 132 A78 78 0 0 0 60 268" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Main centered content */}
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center text-center">
        {/* Sports track, stopwatch, floating equipment & circular progress ring */}
        <div className="flex w-full items-center justify-center bg-transparent">
          <svg
            className="h-auto w-[min(90vw,520px)] overflow-visible sm:w-[min(82vw,600px)] md:w-[min(78vh,680px)] lg:w-[min(80vh,740px)]"
            viewBox="0 0 360 320"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* ลู่วิ่งสนามกีฬาทรงรีเฉียง (Diagonal Track) */}
            <g transform="rotate(-38 180 160)">
              <rect
                x="46"
                y="88"
                width="268"
                height="144"
                rx="72"
                fill="#47607A"
                stroke="#1E293B"
                strokeWidth="3.5"
              />
              <rect
                x="55"
                y="97"
                width="250"
                height="126"
                rx="63"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <rect
                x="64"
                y="106"
                width="232"
                height="108"
                rx="54"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <rect
                x="73"
                y="115"
                width="214"
                height="90"
                rx="45"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <rect
                x="82"
                y="124"
                width="196"
                height="72"
                rx="36"
                fill="#FFFFFF"
                stroke="#1E293B"
                strokeWidth="3"
              />
              <line
                x1="180"
                y1="124"
                x2="180"
                y2="196"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
              <rect
                x="88"
                y="142"
                width="22"
                height="36"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
              <rect
                x="250"
                y="142"
                width="22"
                height="36"
                stroke="#94A3B8"
                strokeWidth="1.5"
              />
            </g>

            {/* เส้น Motion ล้อมรอบลู่วิ่ง */}
            <path
              className="sfm-dash"
              d="M62 150 C58 118, 76 86, 108 66"
              stroke="#94A3B8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              className="sfm-dash"
              d="M298 170 C302 202, 284 234, 252 254"
              stroke="#94A3B8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* ลูกฟุตบอล (บนซ้าย) */}
            <g transform="translate(86, 86)">
              <g className="sfm-float-a">
                <circle
                  cx="0"
                  cy="0"
                  r="19"
                  fill="#FFFFFF"
                  stroke="#1E293B"
                  strokeWidth="3"
                />
                <polygon points="0,-8 7,-2 4,6 -4,6 -7,-2" fill="#1E293B" />
                <line
                  x1="0"
                  y1="-8"
                  x2="0"
                  y2="-18"
                  stroke="#1E293B"
                  strokeWidth="2.2"
                />
                <line
                  x1="7"
                  y1="-2"
                  x2="17"
                  y2="-5"
                  stroke="#1E293B"
                  strokeWidth="2.2"
                />
                <line
                  x1="4"
                  y1="6"
                  x2="11"
                  y2="15"
                  stroke="#1E293B"
                  strokeWidth="2.2"
                />
                <line
                  x1="-4"
                  y1="6"
                  x2="-11"
                  y2="15"
                  stroke="#1E293B"
                  strokeWidth="2.2"
                />
                <line
                  x1="-7"
                  y1="-2"
                  x2="-17"
                  y2="-5"
                  stroke="#1E293B"
                  strokeWidth="2.2"
                />
              </g>
            </g>

            {/* ไม้เทนนิส (บนกลาง) */}
            <g transform="translate(154, 48) rotate(38)">
              <g className="sfm-float-b">
                <ellipse
                  cx="0"
                  cy="-10"
                  rx="11"
                  ry="15"
                  fill="#FFFFFF"
                  stroke="#1E293B"
                  strokeWidth="2.8"
                />
                <line
                  x1="-6"
                  y1="-10"
                  x2="6"
                  y2="-10"
                  stroke="#94A3B8"
                  strokeWidth="1.2"
                />
                <line
                  x1="0"
                  y1="-22"
                  x2="0"
                  y2="2"
                  stroke="#94A3B8"
                  strokeWidth="1.2"
                />
                <rect
                  x="-2.5"
                  y="5"
                  width="5"
                  height="16"
                  rx="2"
                  fill="#47607A"
                  stroke="#1E293B"
                  strokeWidth="2.5"
                />
              </g>
            </g>

            {/* ลูกบาสเกตบอล (ล่างขวา) */}
            <g transform="translate(274, 232)">
              <g className="sfm-float-c">
                <circle
                  cx="0"
                  cy="0"
                  r="18"
                  fill="#94A3B8"
                  stroke="#1E293B"
                  strokeWidth="3"
                />
                <path
                  d="M-12 -12 C-4 -4, -4 4, -12 12"
                  stroke="#1E293B"
                  strokeWidth="2"
                />
                <path
                  d="M12 -12 C4 -4, 4 4, 12 12"
                  stroke="#1E293B"
                  strokeWidth="2"
                />
                <line
                  x1="-18"
                  y1="0"
                  x2="18"
                  y2="0"
                  stroke="#1E293B"
                  strokeWidth="2"
                />
              </g>
            </g>

            {/* ลูกขนไก่ (ล่างกลาง) */}
            <g transform="translate(206, 272) rotate(-35)">
              <g className="sfm-float-a">
                <polygon
                  points="-10,-12 10,-12 6,4 -6,4"
                  fill="#FFFFFF"
                  stroke="#1E293B"
                  strokeWidth="2.5"
                />
                <path
                  d="M-6,4 L6,4 L5,10 C5,13 -5,13 -5,10 Z"
                  fill="#47607A"
                  stroke="#1E293B"
                  strokeWidth="2.5"
                />
              </g>
            </g>

            {/* นกหวีด (ล่างซ้าย) */}
            <g transform="translate(64, 260) rotate(18)">
              <g className="sfm-float-b">
                <path
                  d="M-14,-6 L12,-6 L12,4 L-2,4 A9,9 0 1,1 -14,-6 Z"
                  fill="#94A3B8"
                  stroke="#1E293B"
                  strokeWidth="2.8"
                />
                <circle cx="-6" cy="3" r="3" fill="#1E293B" />
              </g>
            </g>

            {/* Circular Progress Ring พร้อมตัวเลขเปอร์เซ็นต์ */}
            <g transform="translate(274, 76)">
              <circle cx="0" cy="0" r="32" fill="#FFFFFF" />
              <circle
                cx="0"
                cy="0"
                r={RING_RADIUS}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="6.5"
              />
              <circle
                cx="0"
                cy="0"
                r={RING_RADIUS}
                fill="none"
                stroke="#FDD60A"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90)"
                className="transition-[stroke-dashoffset] duration-200 ease-out motion-reduce:transition-none"
              />
              <text
                x="0"
                y="1"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#1E293B"
                fontSize="13.5"
                fontWeight="700"
                className="font-primary tabular-nums"
              >
                {progress}%
              </text>
            </g>

            {/* นาฬิกาจับเวลาตรงกลาง (Stopwatch) */}
            <g>
              <rect
                x="173"
                y="106"
                width="14"
                height="10"
                rx="2"
                fill="#47607A"
                stroke="#1E293B"
                strokeWidth="3"
              />
              <rect
                x="206"
                y="118"
                width="9"
                height="8"
                rx="2"
                transform="rotate(38 210 122)"
                fill="#47607A"
                stroke="#1E293B"
                strokeWidth="2.8"
              />
              <circle
                cx="180"
                cy="160"
                r="42"
                fill="#47607A"
                stroke="#1E293B"
                strokeWidth="3.5"
              />
              <circle
                cx="180"
                cy="160"
                r="33"
                fill="#FFFFFF"
                stroke="#1E293B"
                strokeWidth="2.5"
              />
              {/* แถบสีเหลือง Brand Yellow (#FDD60A) */}
              <path
                className="sfm-pulse-wedge"
                d="M180 160 L180 130 A30 30 0 0 1 206 145 Z"
                fill="#FDD60A"
              />
              <line
                x1="180"
                y1="131"
                x2="180"
                y2="136"
                stroke="#1E293B"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="209"
                y1="160"
                x2="204"
                y2="160"
                stroke="#1E293B"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="180"
                y1="189"
                x2="180"
                y2="184"
                stroke="#1E293B"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <line
                x1="151"
                y1="160"
                x2="156"
                y2="160"
                stroke="#1E293B"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {/* เข็มนาฬิกาหมุนวนลูป 360 องศา */}
              <g className="sfm-hand">
                <line
                  x1="180"
                  y1="160"
                  x2="180"
                  y2="134"
                  stroke="#1E293B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </g>
              <circle
                cx="180"
                cy="160"
                r="4.5"
                fill="#47607A"
                stroke="#1E293B"
                strokeWidth="2.5"
              />
            </g>
          </svg>
        </div>

        {/* Copy */}
        <h1 className="-mt-2 rounded-full bg-white/85 px-4 py-0.5 font-primary text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          กำลังจัดเตรียม...
        </h1>
      </div>
    </div>
  );
}
