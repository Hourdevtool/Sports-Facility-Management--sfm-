import type { Metadata } from "next";

import { AuthShowcasePanel } from "@/app/components/auth/AuthShowcasePanel";
import { RegisterForm } from "@/app/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "สมัครใช้งาน | SFM",
  description:
    "สมัครใช้งานระบบจัดการสนามกีฬาชุมชน SFM ครั้งเดียว จองได้ทุกสนามในชุมชนพร้อมรหัสยืนยันการจอง",
};

export default function RegisterPage() {
  // หน้าสมัครใช้งานระบบ แสดงฝั่งแนะนำระบบคู่กับฟอร์มลงทะเบียน
  return (
    <main className="flex min-h-dvh w-full flex-col bg-brand-blue lg:flex-row-reverse lg:bg-white">
      <AuthShowcasePanel
        titleLines={["สมัครครั้งเดียว", "จองได้ทุกสนามในชุมชน"]}
        subtitle="ตรวจสอบสิทธิ์อัตโนมัติ และยืนยันการจองด้วยรหัส"
        className="lg:pt-24 xl:pt-24"
      />

      <section
        aria-label="ฟอร์มสมัครใช้งาน"
        className="relative z-10 -mt-7 flex flex-1 flex-col items-center justify-start rounded-t-[28px] bg-white px-6 pt-8 pb-12 shadow-[0_-10px_30px_rgba(15,23,42,0.12)] sm:px-10 sm:pt-10 lg:mt-0 lg:justify-center lg:rounded-none lg:px-14 lg:py-24 lg:shadow-none xl:px-20"
      >
        <RegisterForm />
      </section>
    </main>
  );
}
