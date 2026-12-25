import Header from "../components/landing/Header";
import HowItWorks from "../components/landing/HowItWorks";
import Info from "../components/landing/Info";
import SectionIndicator from "../components/landing/SectionIndicator";

export default function Home() {
  // หน้าแรกของเว็บไซต์ แสดงส่วนหัว ขั้นตอนการใช้งาน ข้อมูลระบบ และตัวบอกตำแหน่ง section
  return (
    <main className="relative">
      <Header />
      <HowItWorks />
      <Info />
      <SectionIndicator />
    </main>
  );
}
