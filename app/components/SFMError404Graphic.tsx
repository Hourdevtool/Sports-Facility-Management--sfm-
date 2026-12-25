import { cn } from "@/lib/utils";

type SegmentKey = "a" | "b" | "c" | "d" | "e" | "f" | "g";

const SEGMENT_POLYGONS: Readonly<Record<SegmentKey, string>> = {
  a: "10,2 40,2 44,7 40,12 10,12 6,7",
  b: "45,10 50,15 50,41 45,45 40,41 40,15",
  c: "45,47 50,51 50,77 45,82 40,77 40,51",
  d: "10,80 40,80 44,85 40,90 10,90 6,85",
  e: "5,47 10,51 10,77 5,82 0,77 0,51",
  f: "5,10 10,15 10,41 5,45 0,41 0,15",
  g: "10,41 40,41 44,46 40,51 10,51 6,46",
};

const ALL_SEGMENTS: readonly SegmentKey[] = ["a", "b", "c", "d", "e", "f", "g"];

const DIGIT_ACTIVE_SEGMENTS: Readonly<Record<"4" | "0", readonly SegmentKey[]>> = {
  "4": ["f", "g", "b", "c"],
  "0": ["a", "b", "c", "d", "e", "f"],
};

interface SevenSegmentDigitProps {
  readonly digit: "4" | "0";
  readonly x: number;
  readonly y: number;
}

function SevenSegmentDigit({ digit, x, y }: SevenSegmentDigitProps) {
  // แสดงตัวเลข 7-Segment สำหรับป้ายสกอร์บอร์ดดิจิทัล 404
  const activeSet = new Set<SegmentKey>(DIGIT_ACTIVE_SEGMENTS[digit]);

  return (
    <g transform={`translate(${x}, ${y})`}>
      {/* Dim inactive LED segments */}
      {ALL_SEGMENTS.filter((seg) => !activeSet.has(seg)).map((seg) => (
        <polygon
          key={`off-${seg}`}
          points={SEGMENT_POLYGONS[seg]}
          fill="#2B3560"
          stroke="#1E293B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ))}

      {/* Lit glowing yellow LED segments */}
      <g className="sfm-404-led" filter="url(#sfm-404-led-glow)">
        {ALL_SEGMENTS.filter((seg) => activeSet.has(seg)).map((seg) => (
          <polygon
            key={`on-${seg}`}
            points={SEGMENT_POLYGONS[seg]}
            fill="#FDD60A"
            stroke="#1E293B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </g>
  );
}

export interface SFMError404GraphicProps {
  readonly className?: string;
}

export function SFMError404Graphic({ className }: SFMError404GraphicProps) {
  // ภาพกราฟิก SVG ป้ายสกอร์บอร์ด 404 พร้อมอุปกรณ์กีฬาบนมุมสนาม
  return (
    <svg
      viewBox="0 0 420 272"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="ภาพป้ายสกอร์บอร์ดดิจิทัลแสดงตัวเลข 404 พร้อมใบเหลือง ใบแดง นกหวีด ลูกฟุตบอล และกรวยจราจรบนมุมสนามกีฬา"
      className={cn("h-auto w-full overflow-visible", className)}
    >
      <defs>
        {/* Subtle LED glow for 7-segment digits */}
        <filter
          id="sfm-404-led-glow"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
        >
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>

        {/* Clip path for scoreboard inner screen gloss */}
        <clipPath id="sfm-404-screen-clip">
          <rect x="108" y="54" width="204" height="124" rx="10" />
        </clipPath>

        {/* Clip path for red penalty card diagonal split */}
        <clipPath id="sfm-404-red-card-clip">
          <rect x="-22" y="-31" width="44" height="62" rx="6" />
        </clipPath>

        {/* Clip path for soccer ball outer pentagons */}
        <clipPath id="sfm-404-ball-clip">
          <circle cx="0" cy="0" r="33" />
        </clipPath>
      </defs>

      {/* Layer 5: Court corner lines and traffic cone (static) */}
      <g id="court-cone">
        {/* Corner V-lines */}
        <path
          d="M136 218 L210 256 L284 218"
          stroke="#94A3B8"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Corner quadrant arc */}
        <path
          d="M191 246.2 A21 21 0 0 1 229 246.2"
          stroke="#94A3B8"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Small traffic cone on the right corner line */}
        <g transform="translate(248, 224)">
          {/* Diamond base */}
          <polygon
            points="0,-10 21,0 0,10 -21,0"
            fill="#64748B"
            stroke="#1E293B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Base inner shadow */}
          <polygon points="0,-7 15,0 0,7 -15,0" fill="#47607A" opacity="0.55" />

          {/* Cone body */}
          <path
            d="M-12,0 L-3.5,-34 C-2.8,-36.5 2.8,-36.5 3.5,-34 L12,0 C7,4 -7,4 -12,0 Z"
            fill="#64748B"
            stroke="#1E293B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Cone reflective stripes */}
          <path
            d="M-6.6,-22 C-2,-20.2 2,-20.2 6.6,-22 L8.3,-15.5 C2.5,-13.5 -2.5,-13.5 -8.3,-15.5 Z"
            fill="#F1F5F9"
          />
          <path
            d="M-9.7,-9.5 C-3,-7.2 3,-7.2 9.7,-9.5 L11,-4 C3.5,-1.8 -3.5,-1.8 -11,-4 Z"
            fill="#F1F5F9"
          />
          {/* Right-side cone shading */}
          <path
            d="M1,-35.5 C2.5,-35.5 3.2,-34.8 3.5,-34 L12,0 C8.5,2.2 4.5,3 1,3 Z"
            fill="#1E293B"
            opacity="0.16"
          />
          {/* Crisp outer cone outline on top of stripes */}
          <path
            d="M-12,0 L-3.5,-34 C-2.8,-36.5 2.8,-36.5 3.5,-34 L12,0 C7,4 -7,4 -12,0 Z"
            fill="none"
            stroke="#1E293B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
        </g>
      </g>

      {/* Layer 2: Yellow & Red Penalty Cards (swaying around bottom pivot) */}
      <g id="penalty-cards" className="sfm-404-cards">
        {/* Back red card */}
        <g transform="translate(332, 66) rotate(36)">
          <g clipPath="url(#sfm-404-red-card-clip)">
            <rect x="-22" y="-31" width="44" height="62" fill="#64748B" />
            <polygon points="-22,-31 22,-31 22,-4 -22,12" fill="#DC2626" />
          </g>
          <rect
            x="-22"
            y="-31"
            width="44"
            height="62"
            rx="6"
            fill="none"
            stroke="#1E293B"
            strokeWidth="3.2"
          />
        </g>

        {/* Front yellow card */}
        <g transform="translate(314, 52) rotate(12)">
          <rect
            x="-22"
            y="-31"
            width="44"
            height="62"
            rx="6"
            fill="#FDD60A"
            stroke="#1E293B"
            strokeWidth="3.2"
          />
          {/* Subtle top-left card sheen */}
          <path
            d="M-16,-24 L12,-24"
            stroke="#FEF08A"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      </g>

      {/* Layer 1: Digital 404 Scoreboard (static frame, glowing LED digits) */}
      <g id="scoreboard">
        {/* Top-left motion accent arcs */}
        <path
          d="M78 54 C80 41, 89 31, 102 27"
          stroke="#64748B"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M86 62 C88 51, 95 43, 106 39"
          stroke="#64748B"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        {/* Top-right dash accent lines */}
        <line
          x1="238"
          y1="30"
          x2="246"
          y2="30"
          stroke="#64748B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <line
          x1="254"
          y1="30"
          x2="284"
          y2="30"
          stroke="#64748B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Scoreboard feet */}
        <rect
          x="134"
          y="188"
          width="16"
          height="18"
          rx="2"
          fill="#47607A"
          stroke="#1E293B"
          strokeWidth="3.2"
        />
        <rect
          x="270"
          y="188"
          width="16"
          height="18"
          rx="2"
          fill="#47607A"
          stroke="#1E293B"
          strokeWidth="3.2"
        />

        {/* Outer rounded bezel */}
        <rect
          x="96"
          y="42"
          width="228"
          height="148"
          rx="18"
          fill="#55708C"
          stroke="#1E293B"
          strokeWidth="3.5"
        />
        {/* Inner bezel highlight */}
        <rect
          x="101"
          y="47"
          width="218"
          height="138"
          rx="14"
          fill="none"
          stroke="#7C96B2"
          strokeWidth="1.5"
        />

        {/* Inner screen panel */}
        <rect
          x="108"
          y="54"
          width="204"
          height="124"
          rx="10"
          fill="#3E5570"
          stroke="#1E293B"
          strokeWidth="3"
        />

        {/* Subtle diagonal glass reflection */}
        <g clipPath="url(#sfm-404-screen-clip)">
          <polygon
            points="108,54 232,54 152,178 108,178"
            fill="#567291"
            opacity="0.38"
          />
        </g>

        {/* 7-Segment "404" Digits */}
        <SevenSegmentDigit digit="4" x={123} y={70} />
        <SevenSegmentDigit digit="0" x={185} y={70} />
        <SevenSegmentDigit digit="4" x={247} y={70} />
      </g>

      {/* Layer 3: Whistle & pulsing sound lines (bottom-left) */}
      <g id="whistle-group">
        {/* 3 pulsing sound lines above whistle */}
        <g id="whistle-lines" className="animate-pulse motion-reduce:animate-none">
          <line
            x1="64"
            y1="158"
            x2="70"
            y2="167"
            stroke="#47607A"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="sfm-404-whistle-1"
          />
          <line
            x1="78"
            y1="150"
            x2="79"
            y2="162"
            stroke="#47607A"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="sfm-404-whistle-2"
          />
          <line
            x1="91"
            y1="156"
            x2="86"
            y2="166"
            stroke="#47607A"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="sfm-404-whistle-3"
          />
        </g>

        {/* Whistle body */}
        <g transform="translate(80, 198) rotate(36)">
          {/* Keyring loop */}
          <circle
            cx="-28"
            cy="-8"
            r="6.5"
            fill="none"
            stroke="#1E293B"
            strokeWidth="3"
          />

          {/* Whistle main silhouette */}
          <path
            d="M-24,-10 C-24,-22 -12,-28 0,-22 L38,-14 L38,4 L6,6 C2,18 -14,22 -22,12 C-28,5 -28,-3 -24,-10 Z"
            fill="#94A3B8"
            stroke="#1E293B"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />

          {/* Top highlight strip */}
          <path
            d="M-16,-16 C-8,-22 0,-20 6,-18 L34,-12 L34,-4 L4,-9 C-4,-11 -12,-12 -16,-16 Z"
            fill="#E2E8F0"
          />

          {/* Bottom shadow along mouthpiece */}
          <path
            d="M6,0 L35,-2 L35,3 L6,5 Z"
            fill="#47607A"
          />

          {/* Whistle air vent notch */}
          <rect
            x="4"
            y="-16"
            width="12"
            height="6.5"
            rx="1.5"
            fill="#1E293B"
          />

          {/* Circular chamber detail */}
          <circle
            cx="-10"
            cy="1"
            r="9.5"
            fill="#7C92AB"
            stroke="#1E293B"
            strokeWidth="2.6"
          />
          <circle
            cx="-10"
            cy="1"
            r="4.2"
            fill="#47607A"
            stroke="#1E293B"
            strokeWidth="2"
          />
        </g>

        {/* Motion arcs under whistle */}
        <path
          d="M42 204 C44 215, 51 224, 62 229"
          stroke="#64748B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M50 202 C52 210, 57 217, 65 221"
          stroke="#64748B"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Layer 4: Floating Soccer Ball (bottom-right) */}
      <g id="soccer-ball" className="sfm-404-ball">
        <g transform="translate(328, 190)">
          {/* Motion arcs top-right of ball */}
          <path
            d="M25 -32 C35 -26, 42 -16, 44 -4"
            stroke="#64748B"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M20 -25 C28 -20, 34 -12, 36 -3"
            stroke="#64748B"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Ball base sphere */}
          <circle
            cx="0"
            cy="0"
            r="34"
            fill="#FFFFFF"
            stroke="#1E293B"
            strokeWidth="3.2"
          />

          {/* Clipped ball pattern & shading */}
          <g clipPath="url(#sfm-404-ball-clip)">
            {/* Subtle bottom-right sphere shadow */}
            <path
              d="M24,-24 A34,34 0 0 1 -24,24 A30,30 0 0 0 24,-24 Z"
              fill="#CBD5E1"
              opacity="0.7"
            />

            {/* Seam lines from center pentagon to outer panels */}
            <line x1="0" y1="-11" x2="0" y2="-25" stroke="#1E293B" strokeWidth="2.4" />
            <line x1="11" y1="-3" x2="24" y2="-8" stroke="#1E293B" strokeWidth="2.4" />
            <line x1="7" y1="10" x2="15" y2="22" stroke="#1E293B" strokeWidth="2.4" />
            <line x1="-7" y1="10" x2="-15" y2="22" stroke="#1E293B" strokeWidth="2.4" />
            <line x1="-11" y1="-3" x2="-24" y2="-8" stroke="#1E293B" strokeWidth="2.4" />

            {/* Center pentagon */}
            <polygon
              points="0,-12 11.5,-3.5 7,10 -7,10 -11.5,-3.5"
              fill="#1E293B"
            />

            {/* Outer partial pentagons */}
            <polygon points="-10,-36 10,-36 12,-24 0,-21 -12,-24" fill="#1E293B" />
            <polygon points="36,-14 23,-9 26,4 37,8" fill="#1E293B" />
            <polygon points="24,33 14,20 2,26 4,38" fill="#1E293B" />
            <polygon points="-24,33 -14,20 -2,26 -4,38" fill="#1E293B" />
            <polygon points="-36,-14 -23,-9 -26,4 -37,8" fill="#1E293B" />
          </g>

          {/* Crisp outer ball ring */}
          <circle
            cx="0"
            cy="0"
            r="34"
            fill="none"
            stroke="#1E293B"
            strokeWidth="3.2"
          />
        </g>
      </g>
    </svg>
  );
}
