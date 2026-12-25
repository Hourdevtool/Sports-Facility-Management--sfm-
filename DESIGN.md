---
name: SFM (Sports Facility Management)
description: ระบบบริหารจัดการสนามกีฬาชุมชนที่อบอุ่น น่าเชื่อถือ สบายตา และใช้งานง่ายสำหรับผู้ใช้ทุกวัย
colors:
  brand-blue: "#2563EB"
  button-primary: "#3C55D0"
  deep-navy: "#262873"
  navy-surface: "#262873"
  footer-bg: "#161942"
  brand-yellow: "#FDD60A"
  brand-card-yellow: "#FEC20A"
  gold-50: "#fefcf3"
  gold-100: "#fcf6db"
  gold-300: "#f5dc83"
  gold-400: "#f0cb53"
  gold-500: "#e5c100"
  gold-600: "#b89300"
  gold-900: "#3d2b02"
  surface-white: "#ffffff"
  surface-muted: "#f1f5f9"
  surface-input: "#f1f5f9"
  surface-search: "#E5DFDF"
  surface-tint: "#e5e7f0"
  surface-navbar: "#0a0a0a"
  text-primary: "#0f172a"
  text-secondary: "#64748b"
  text-on-dark: "#ffffff"
  border-subtle: "#e2e8f0"
  destructive: "#991b1b"
typography:
  display:
    fontFamily: "Bai Jamjuree, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Bai Jamjuree, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Anuphan, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.5
  body:
    fontFamily: "Anuphan, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "Anuphan, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  control-crisp: "6px"
  panel-crisp: "8px"
  button: "10px"
  input: "12px"
  card-sm: "18px"
  card-auto: "20px"
  card-default: "22px"
  card-lg: "26px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand-yellow}"
    textColor: "#000000"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "8px 16px"
    height: "37px"
  button-secondary:
    backgroundColor: "{colors.button-primary}"
    textColor: "{colors.text-on-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "8px 16px"
    height: "37px"
  button-gold:
    backgroundColor: "{colors.gold-400}"
    textColor: "#000000"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "8px 16px"
    height: "37px"
  button-outline:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "8px 16px"
    height: "37px"
  button-destructive:
    backgroundColor: "{colors.destructive}"
    textColor: "{colors.text-on-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    padding: "8px 16px"
    height: "37px"
  input-default:
    backgroundColor: "{colors.surface-input}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.input}"
    padding: "8px 14px"
    height: "44px"
  card-default:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.card-default}"
    padding: "24px"
---

# Design System: SFM (Sports Facility Management)

## Overview

**Creative North Star: "The Community Civic Club"**

SFM ออกแบบภายใต้บุคลิกของสโมสรกีฬาชุมชนยุคใหม่ที่อบอุ่น น่าเชื่อถือ และเปิดกว้างสำหรับทุกคน ตั้งแต่เยาวชน นักกีฬา โค้ช เจ้าหน้าที่สนาม ไปจนถึงผู้สูงอายุในชุมชน พื้นที่หน้าจอให้ความสำคัญกับความสะอาดตา ความคมชัดของตัวอักษรภาษาไทย และลำดับความสำคัญที่มองปราดเดียวเข้าใจได้ทันที

ระบบเลือกใช้ความแบนเรียบคมชัด (Flat Crisp) แยกชั้นของเนื้อหาด้วยสีพื้นและเส้นขอบที่ชัดเจนแทนการใช้เงาฟุ้งหนักๆ หรือเอฟเฟกต์กระจกเบลอซ้อนกัน องค์ประกอบโต้ตอบถูกออกแบบให้ชัดเจน กดง่าย เป็นมิตร (Clear & Tactile) ด้วยปุ่มขอบมนพอดีมือ ช่องกรอกข้อมูลขนาดใหญ่ และข้อความภาษาไทยที่ตรงไปตรงมา

**Key Characteristics:**
- พื้นผิวขาวสะอาดตา แยกขอบเขตการ์ดและฟอร์มด้วยเส้นขอบคมชัดมากกว่าเงาหนา
- คู่สีน้ำเงินกรมท่า-น้ำเงินสดและเหลืองทองที่ให้คอนทราสต์สูง อ่านสบายตาทุกช่วงวัย
- ปุ่มและช่องกรอกขนาดกดง่ายบนมือถือ (`44px` สำหรับช่องกรอก และ `37px–44px` สำหรับปุ่ม)
- ไอคอนจาก `lucide-react` เพียงชุดเดียว ไม่ใช้ภาพตกแต่งหรืออีโมจิฟุ่มเฟือย

## Colors

ชุดสีอ้างอิงจาก [sfm-design-system](.agents/skills/sfm-design-system/SKILL.md) และ `app/globals.css` โดยคุมสมดุลระหว่างความน่าเชื่อถือของหน่วยงานชุมชนกับความมีชีวิตชีวาของสนามกีฬา

### Primary
- **Brand Blue (`brand-blue`, `#2563EB`)**: สีหลักประจำแบรนด์ ใช้กับสถานะโฟกัสของช่องกรอก ลิงก์ข้อความ ไอคอนเน้นความสำคัญ และปุ่มสถานะหลัก
- **Button Primary (`button-primary`, `#3C55D0`)**: สีน้ำเงินเข้มขึ้นสำหรับปุ่มรอง (`secondary`), ปุ่มทรงแคปซูลเมื่อ hover และป้ายวงกลมแสดงสถานะผู้ใช้หรืองานรอดำเนินการ
- **Deep Navy (`deep-navy`, `#262873`)**: สีกรมท่าเข้มสำหรับพื้นหลังการ์ดเน้นข้อมูลสำคัญ (High-emphasis Card), กรอบปุ่มแบบ tint และตัวอักษรบนพื้นสีอ่อน (`surface-tint`)

### Secondary
- **Brand Yellow (`brand-yellow`, `#FDD60A`)**: สีเหลืองหลักสำหรับปุ่ม CTA สำคัญที่สุดของหน้า และการ์ดไฮไลต์ (ต้องคู่กับตัวอักษรสีดำเสมอ)
- **Gold Scale (`gold-50` `#fefcf3` ถึง `gold-900` `#3d2b02`)**: โทนสีทองอบอุ่นสำหรับพื้นหลังการ์ดแจ้งเตือน/ข้อมูลเสริม (`gold-50`), เส้นขอบ (`gold-300`), ปุ่มโทนทอง (`gold-400` / `gold-500`) และตัวอักษรเข้มบนพื้นทอง (`gold-900`)

### Neutral
- **Surface White (`surface-white`, `#ffffff`)**: พื้นหลังหลักของหน้าเว็บและการ์ดมาตรฐาน
- **Surface Muted (`surface-muted`, `#f1f5f9`)**: พื้นหลังช่องกรอกข้อมูลและพื้นรองเมื่อ hover
- **Surface Search (`surface-search`, `#E5DFDF`)**: พื้นหลังช่องค้นหาทรงมน
- **Surface Navbar (`surface-navbar`, `#0a0a0a`)**: พื้นหลังแถบนำทางด้านบน
- **Footer Surface (`footer-bg`, `#161942`)**: พื้นหลังส่วนท้ายเว็บไซต์
- **Primary Text (`text-primary`, `#0f172a`)**: สีตัวอักษรหลัก หัวข้อ และค่าตัวเลขสำคัญบนพื้นสว่าง
- **Secondary Text (`text-secondary`, `#64748b`)**: สีคำอธิบายใต้หัวข้อ ป้ายกำกับรอง และข้อความช่วยเหลือ
- **Subtle Border (`border-subtle`, `#e2e8f0`)**: เส้นแบ่งส่วนและเส้นขอบการ์ดมาตรฐาน
- **Destructive (`destructive`, `#991b1b`)**: สีแดงเข้มสำหรับปุ่มลบ การเตือนข้อผิดพลาด และการดำเนินการที่ย้อนกลับไม่ได้

### Named Rules
**The Yellow-On-Dark-Text Rule.** ห้ามวางตัวอักษรสีขาวบนพื้นสีเหลืองหรือสีทอง (`brand-yellow`, `brand-card-yellow`, `gold-400`, `gold-500`) โดยเด็ดขาด ต้องใช้ตัวอักษรสีดำ (`#000000`) หรือ `gold-900` (`#3d2b02`) เท่านั้นเพื่อคงระดับคอนทราสต์ WCAG AA สำหรับผู้ใช้ทุกวัย

## Typography

**Display Font:** `Bai Jamjuree` (fallback: `sans-serif`) — น้ำหนัก `400`, `500`, `600`, `700`
**Body Font:** `Anuphan` (fallback: `sans-serif`) — น้ำหนัก `200`, `300`, `400`, `500`, `600`, `700`

**Character:** จับคู่ฟอนต์ไทยหัวตัดที่อ่านง่ายเป็นมิตร `Bai Jamjuree` สำหรับหัวข้อ ตัวเลข และปุ่มกด เข้ากับ `Anuphan` ที่มีความโปร่งสะอาดตาสำหรับเนื้อหาและฟอร์มกรอกข้อมูลยาวๆ

### Hierarchy
- **Display** (`700`, `1.875rem–2.25rem` / `30px–36px`, `line-height: 1.2`): ตัวเลขสถิติ/KPI และหัวข้อระดับหน้า
- **Headline** (`700`, `1.5rem–1.875rem` / `24px–30px`, `line-height: 1.25`): หัวข้อหมวดหลักของหน้า
- **Title** (`500`, `0.875rem–1rem` / `14px–16px`, `line-height: 1.5`): ชื่อการ์ดและหัวข้อย่อยของกลุ่มฟอร์ม
- **Body** (`400`, `0.875rem–1rem` / `14px–16px`, `line-height: 1.625`): เนื้อหาทั่วไป คำอธิบาย และข้อความในฟอร์ม (จำกัดความกว้างอ่านสบายไม่เกิน `65ch–75ch`)
- **Label** (`500`, `0.75rem–0.875rem` / `12px–14px`, `line-height: 1.4`): ป้ายกำกับช่องกรอกข้อมูล, หน่วยนับ และข้อความบนปุ่ม

### Named Rules
**The Thai Role Pairing Rule.** ใช้ `Bai Jamjuree` (`font-primary`) กับหัวข้อ ปุ่ม และตัวเลขสำคัญเสมอ และใช้ `Anuphan` (`font-secondary`) กับป้ายกำกับฟอร์ม คำอธิบาย และเนื้อหายาวเพื่อให้ตัวอักษรไทยอ่านสบายตาไม่แน่นจนเกินไป

## Layout

โครงสร้างหน้าเว็บวางอยู่บนคอนเทนเนอร์ความกว้างสูงสุด `1440px` (`max-w-[1440px] mx-auto`) พร้อมระยะขอบซ้าย-ขวาที่ปรับตามขนาดหน้าจอ (`16px` บนมือถือ, `32px` บนแท็บเล็ต, `48px` บนเดสก์ท็อป)

- **Workspace Rhythm:** หน้าตั้งค่าและจัดการข้อมูล (Operate mode) จัดกลุ่มเนื้อหาเป็นส่วนๆ ชัดเจน เว้นระยะห่างระหว่างกลุ่ม `24px–32px` และระยะห่างภายในฟอร์ม `16px–20px`
- **Mobile-First Reachability:** บนหน้าจอเล็ก ปุ่มหลักและช่องกรอกข้อมูลขยายเต็มความกว้าง (`w-full`) เพื่อให้ง่ายต่อการแตะด้วยนิ้วโป้งและเหมาะกับผู้สูงอายุ

## Elevation & Depth

ระบบใช้แนวทาง **แบนเรียบคมชัด (Flat Crisp)** แยกชั้นของพื้นผิวด้วยการสลับสีพื้น (`#ffffff` กับ `#f1f5f9` หรือ `#fcf6db`) และเส้นขอบบางสีสว่าง (`1px solid #e2e8f0`) แทนการใช้เงาหนัก การ์ดมาตรฐานคงเงาบางมากๆ (`0 4px 24px rgba(0, 0, 0, 0.05)`) เพียงเพื่อช่วยแยกการ์ดขาวออกจากพื้นหลังขาวเมื่อจำเป็นโดยไม่ให้ดูลอยฟุ้ง

### Named Rules
**The Flat-By-Default Rule.** พื้นผิวและกล่องข้อมูลต้องแบนเรียบและแยกชั้นด้วยเส้นขอบหรือสีพื้นเป็นหลัก ห้ามซ้อนการ์ดหลายชั้นพร้อมเงาฟุ้งหรือใช้พื้นหลังกระจกเบลอ (Glassmorphism)

## Shapes

ภาษารูปทรงแบ่งตามบทบาทของหน้าจอเพื่อให้สมดุลระหว่างความมีชีวิตชีวาของหน้าหลักกับความคมชัดของหน้าตั้งค่า:

- **Operate Mode (หน้าตั้งค่าและฟอร์มจัดการข้อมูล):** ใช้ความโค้งมนแบบคมชัด (`6px` สำหรับปุ่ม, ช่องกรอก, ป้ายสถานะ และ `8px` สำหรับแผงข้อมูลหลัก) เพื่อให้ดูจริงจัง สะอาดตา และไม่ดูเป็นกล่องการ์ดสำเร็จรูป
- **Persuade / Showcase Surfaces (หน้าแรกและการ์ดสถิติ):** ใช้ขอบมนปานกลาง (`10px–12px` สำหรับปุ่ม/ช่องกรอก และ `18px–26px` สำหรับการ์ดแสดงข้อมูล)
- **Pills & Avatar Badges:** ทรงแคปซูลหรือวงกลมสมบูรณ์ (`9999px`) สำหรับปุ่มนำทางหลักหรือจุดเน้นเฉพาะทาง (หลีกเลี่ยงการใช้ทรงแคปซูลซ้อนกันหลายอันในหัวบัตร)

## Components

### Buttons
ปุ่มให้ความรู้สึกชัดเจน กดง่าย และตอบสนองทันที (`duration-200`, `active:scale-[0.98]`)
- **Shape:** ขอบมน (`10px`)
- **Primary:** พื้นเหลืองหลัก (`#FDD60A`) ตัวอักษรดำ (`#000000`), padding `8px 16px`, สูง `37px` (รุ่นใหญ่ `44px`), ปรับความสว่างลงเล็กน้อยเมื่อ hover (`brightness(0.95)`)
- **Secondary:** พื้นน้ำเงิน (`#3C55D0`) ตัวอักษรขาว (`#ffffff`), เพิ่มความสว่างเล็กน้อยเมื่อ hover (`brightness(1.1)`)
- **Outline / Ghost:** พื้นขาว (`#ffffff`) ขอบ `#e2e8f0` (หรือโปร่งใสสำหรับ Ghost) เปลี่ยนพื้นเป็น `#f1f5f9` เมื่อ hover
- **Focus:** วงแหวนโฟกัสสีน้ำเงิน (`3px` จาก `#2563EB` ที่ความโปร่งใส 50%) เพื่อรองรับการใช้งานด้วยคีย์บอร์ด

### Cards / Containers
การ์ดทำหน้าที่จัดระเบียบข้อมูลให้สแกนง่ายและไม่ปนกัน
- **Corner Style:** ขอบมน (`22px` สำหรับการ์ดมาตรฐานและ `w-full`, `18px` สำหรับขนาดเล็ก, `26px` สำหรับขนาดใหญ่)
- **Background:** ขาวสะอาด (`#ffffff`) เป็นค่าเริ่มต้น พร้อมทางเลือกสีกรมท่า (`#262873`), น้ำเงิน (`#2563EB`), ทองอ่อน (`#fefcf3`) สำหรับการ์ดเน้นข้อมูล
- **Border:** เส้นขอบ `1px` สีอ่อน (`#f1f5f9` หรือ `#e2e8f0`) หรือ `#f5dc83` สำหรับการ์ดโทนทอง
- **Internal Padding:** `20px–24px` (`16px` สำหรับขนาดเล็ก)

### Inputs / Fields
ช่องกรอกข้อมูลออกแบบให้เห็นขอบเขตชัดเจนและอ่านง่ายบนมือถือ
- **Style (Operate Mode):** สูง `44px`, ขอบมนคมชัด (`6px`), พื้นหลังขาว (`#ffffff`), เส้นขอบชัดเจน (`1px solid #cbd5e1`) เพื่อคอนทราสต์สูงสุดสำหรับผู้ใช้ทุกวัย
- **Style (Default UI Primitive):** สูง `44px`, ขอบมน (`12px`), พื้นหลังเทาอ่อน (`#f1f5f9` ความโปร่งใส 85%), เส้นขอบ `1px solid rgba(226, 232, 240, 0.8)`
- **Focus:** พื้นหลังขาว (`#ffffff`), ขอบเป็นสีน้ำเงินแบรนด์ (`#2563EB`) พร้อมวงแหวนโฟกัส `3px`
- **Error / Disabled:** ขอบสีแดงเข้ม (`#991b1b`) บนพื้นขาวเมื่อไม่ถูกต้อง; ลดความชัดเหลือ `50%` เมื่อปิดใช้งาน

### Navigation
- **Top Navbar:** แถบลอยด้านบนพื้นดำสนิท (`#0a0a0a`) คู่กับโลโก้ `/icon.svg` และปุ่มนำทางทรงแคปซูล
- **Footer:** พื้นหลังกรมท่าเข้ม (`#161942`) ตัวอักษรขาวพร้อมสีเน้นเมื่อ hover เป็นเหลืองหลัก (`#FDD60A`)

## Do's and Don'ts

### Do:
- **Do** ใช้ไอคอนจาก `lucide-react` เท่านั้น และใส่ `aria-label` ภาษาไทยที่สื่อความหมายให้ปุ่มที่มีแต่ไอคอนทุกปุ่ม
- **Do** แยกชั้นข้อมูลด้วยสีพื้นอ่อน (`#f1f5f9`, `#fefcf3`) และเส้นขอบคมชัด (`#e2e8f0`) ตามแนวทาง Flat Crisp
- **Do** เขียนข้อความป้ายกำกับ ปุ่ม และคำแจ้งเตือนเป็นภาษาไทยที่สุภาพ เป็นธรรมชาติ และเข้าใจง่ายสำหรับคนทุกวัย
- **Do** คงขนาดพื้นที่กดขั้นต่ำที่ใช้งานสะดวกบนมือถือ (`37px–44px`) และเคารพ `prefers-reduced-motion`

### Don't:
- **Don't** ใช้ gradient สีฉูดฉาดหรือพื้นหลังแบบ Glassmorphism เบลอซ้อนหลายชั้น
- **Don't** ใส่อีโมจิหรือไอคอนตกแต่งฟุ่มเฟือยที่ไม่ช่วยอธิบายการทำงานของระบบ
- **Don't** ซ้อนการ์ดหลายชั้นร่วมกับเงาฟุ้งหนักๆ จนทำให้หน้าจอดูรกและล้าสายตา
- **Don't** ใช้ภาษาราชการที่แข็งเกินจำเป็นหรือคำแปลตรงตัวจากภาษาอังกฤษบนปุ่มและข้อความแจ้งเตือน
