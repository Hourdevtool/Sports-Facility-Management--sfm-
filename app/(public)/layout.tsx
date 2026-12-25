import type { ReactNode } from "react";
import Footer from "@/app/components/Footer";
import Navbar from "@/app/components/Navbar";

export default function PublicLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  // Layout สำหรับหน้าสาธารณะ ครอบด้วยแถบนำทางด้านบนและส่วนท้ายเว็บ
  return (
    <>
      <Navbar />
      {children}
      <Footer />
    </>
  );
}
