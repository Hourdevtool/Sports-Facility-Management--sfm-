import type { Metadata } from "next";

import { ProfileWorkspace } from "@/app/components/profile/ProfileWorkspace";

export const metadata: Metadata = {
  title: "จัดการโปรไฟล์ | SFM",
  description:
    "ตรวจสอบข้อมูลบัญชี แก้ไขชื่อและเบอร์โทรศัพท์ และเปลี่ยนรหัสผ่านสำหรับระบบจัดการสนามกีฬาชุมชน SFM",
};

export default function ProfilePage() {
  // หน้าจัดการข้อมูลโปรไฟล์ส่วนตัวและเปลี่ยนรหัสผ่าน
  return (
    <main className="min-h-dvh bg-white pt-24 pb-16 selection:bg-brand-yellow/40 selection:text-slate-900 sm:pt-28 sm:pb-24">
      <div className="mx-auto w-full max-w-[1120px] px-4 sm:px-8 lg:px-10">
        <ProfileWorkspace />
      </div>
    </main>
  );
}
