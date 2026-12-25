import type { Metadata } from "next";

import { SFMError404Screen } from "@/app/components/SFMError404Screen";

export const metadata: Metadata = {
  title: "404 · ไม่พบหน้านี้ | SFM",
  description: "ไม่พบหน้าที่คุณต้องการในระบบบริหารจัดการสนามกีฬา SFM",
};

export default function NotFound() {
  // หน้าแสดงข้อผิดพลาด 404 เมื่อไม่พบเส้นทางที่ร้องขอ
  return <SFMError404Screen />;
}
