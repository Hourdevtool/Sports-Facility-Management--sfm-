import type { Metadata } from "next";

import { AuthShowcasePanel } from "@/app/components/auth/AuthShowcasePanel";
import { LoginForm } from "@/app/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ | SFM",
  description:
    "เข้าสู่ระบบจัดการสนามกีฬาชุมชน SFM เพื่อดูตารางสนามว่างและจองสนามได้ในไม่กี่ขั้นตอน",
};

export default function LoginPage() {
  // หน้าเข้าสู่ระบบ แสดงฝั่งแนะนำระบบคู่กับฟอร์มล็อกอิน
  return (
    <main className="flex min-h-dvh w-full flex-col bg-brand-blue lg:flex-row lg:bg-white">
      <AuthShowcasePanel />

      <section
        aria-label="ฟอร์มเข้าสู่ระบบ"
        className="relative z-10 -mt-7 flex flex-1 flex-col items-center justify-start rounded-t-[28px] bg-white px-6 pt-8 pb-12 shadow-[0_-10px_30px_rgba(15,23,42,0.12)] sm:px-10 sm:pt-10 lg:mt-0 lg:justify-center lg:rounded-none lg:px-14 lg:py-24 lg:shadow-none xl:px-20"
      >
        <LoginForm />
      </section>
    </main>
  );
}
