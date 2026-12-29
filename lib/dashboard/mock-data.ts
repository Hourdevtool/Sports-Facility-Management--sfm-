import {
  formatThaiCurrency,
  formatThaiTodayLabel,
} from "@/lib/dashboard/formatters";
import type {
  AdminDashboardData,
  CoachDashboardData,
  DashboardRole,
  DashboardTimeRange,
  DashboardTimeRangeOption,
  RoleDashboardBundle,
  StaffDashboardData,
} from "@/types/dashboard";
import type { HeatmapRow } from "@/types/ui/dashboard-kit";

export const DASHBOARD_TIME_RANGE_OPTIONS: readonly DashboardTimeRangeOption[] =
  [
    {
      value: "7d",
      label: "7 วันล่าสุด",
      comparisonLabel: "เทียบ 7 วันก่อน",
    },
    {
      value: "30d",
      label: "30 วันล่าสุด",
      comparisonLabel: "เทียบ 30 วันก่อน",
    },
    {
      value: "quarter",
      label: "ไตรมาสนี้",
      comparisonLabel: "เทียบไตรมาสก่อน",
    },
  ];

const HEATMAP_DAY_LABELS: readonly string[] = [
  "อา.",
  "จ.",
  "อ.",
  "พ.",
  "พฤ.",
  "ศ.",
  "ส.",
];

const HEATMAP_TIME_SLOTS: readonly string[] = [
  "06:00",
  "09:00",
  "12:00",
  "15:00",
  "18:00",
  "20:00",
];

// ค่าความหนาแน่นพื้นฐานต่อรอบ 7 วัน (0 = น้อย, 1 = ปานกลาง, 2 = หนาแน่น)
const HEATMAP_BASE_PATTERN: readonly (readonly [number, 0 | 1 | 2][])[] = [
  [
    [8, 1],
    [4, 0],
    [5, 0],
    [4, 0],
    [5, 0],
    [6, 0],
    [10, 1],
  ],
  [
    [14, 1],
    [9, 1],
    [8, 0],
    [10, 1],
    [9, 1],
    [11, 1],
    [16, 2],
  ],
  [
    [11, 1],
    [7, 0],
    [6, 0],
    [7, 0],
    [8, 0],
    [9, 1],
    [13, 1],
  ],
  [
    [17, 2],
    [13, 1],
    [12, 1],
    [14, 1],
    [15, 2],
    [16, 2],
    [19, 2],
  ],
  [
    [22, 2],
    [21, 2],
    [20, 2],
    [23, 2],
    [22, 2],
    [25, 2],
    [24, 2],
  ],
  [
    [12, 1],
    [15, 2],
    [14, 1],
    [16, 2],
    [17, 2],
    [19, 2],
    [15, 2],
  ],
];

function buildHeatmapRows(multiplier: number): readonly HeatmapRow[] {
  return HEATMAP_TIME_SLOTS.map((timeLabel, rowIdx) => ({
    timeLabel,
    cells: HEATMAP_DAY_LABELS.map((dayLabel, dayIndex) => {
      const [baseCount, level] = HEATMAP_BASE_PATTERN[rowIdx][dayIndex];
      const count = Math.round(baseCount * multiplier);
      const levelText =
        level === 2
          ? "ใช้งานหนาแน่น ควรเตรียมเจ้าหน้าที่จุดเช็กอินเพิ่ม"
          : level === 1
            ? "ใช้งานสม่ำเสมอ คล่องตัวดี"
            : "ช่วงเวลาว่าง เหมาะสำหรับทำความสะอาดหรือซ่อมบำรุง";
      return {
        dayIndex,
        dayLabel,
        level,
        count,
        summaryText: levelText,
      };
    }),
  }));
}

function buildAdminRangeData(
  timeRange: DashboardTimeRange,
  dateLabel: string
): AdminDashboardData {
  const configs: Readonly<
    Record<
      DashboardTimeRange,
      {
        readonly comparisonLabel: string;
        readonly remainingBudget: string;
        readonly remainingDelta: string;
        readonly spentTotal: number;
        readonly spentDelta: string;
        readonly pendingCount: number;
        readonly pendingAmount: number;
        readonly readyCourtsLabel: string;
        readonly readyPercent: string;
        readonly readyDelta: string;
        readonly breakdown: readonly {
          readonly id: string;
          readonly label: string;
          readonly value: number;
          readonly sharePercent: number;
          readonly deltaLabel: string;
          readonly deltaTrend: "up" | "down" | "flat";
          readonly tone: "brand" | "navy" | "warning" | "neutral";
          readonly detailText: string;
        }[];
        readonly trendData: readonly {
          readonly label: string;
          readonly values: Readonly<Record<string, number>>;
        }[];
        readonly utilization: readonly number[];
        readonly topFacilityDelta: string;
        readonly folders: readonly [number, number, number];
        readonly folderCounts: readonly [string, string, string];
        readonly budgetTargetPercent: number;
        readonly budgetTargetCurrent: string;
        readonly readyTargetPercent: number;
        readonly readyTargetCurrent: string;
      }
    >
  > = {
    "7d": {
      comparisonLabel: "เทียบ 7 วันก่อน",
      remainingBudget: formatThaiCurrency(482500),
      remainingDelta: "-9.8%",
      spentTotal: 118000,
      spentDelta: "+6.4%",
      pendingCount: 3,
      pendingAmount: 32500,
      readyCourtsLabel: "10 / 12",
      readyPercent: "83%",
      readyDelta: "ปิดซ่อม 2",
      breakdown: [
        {
          id: "cat-maint",
          label: "ซ่อมบำรุง",
          value: 49560,
          sharePercent: 42,
          deltaLabel: "+4%",
          deltaTrend: "up",
          tone: "brand",
          detailText: "เปลี่ยนโคมไฟสปอตไลต์สนามฟุตซอล A และตรวจระบบไฟฟ้า",
        },
        {
          id: "cat-equip",
          label: "อุปกรณ์กีฬา",
          value: 30680,
          sharePercent: 26,
          deltaLabel: "-2%",
          deltaTrend: "down",
          tone: "navy",
          detailText: "จัดซื้อตาข่ายวอลเลย์บอลและลูกแบดมินตันมาตรฐาน",
        },
        {
          id: "cat-util",
          label: "สาธารณูปโภค",
          value: 23600,
          sharePercent: 20,
          deltaLabel: "0%",
          deltaTrend: "flat",
          tone: "warning",
          detailText: "ค่าน้ำประปาและค่าไฟส่องสว่างอาคารในร่มประจำสัปดาห์",
        },
        {
          id: "cat-event",
          label: "กิจกรรมชุมชน",
          value: 14160,
          sharePercent: 12,
          deltaLabel: "+1%",
          deltaTrend: "up",
          tone: "neutral",
          detailText: "สนับสนุนสนามคัดตัวเยาวชนและป้ายประชาสัมพันธ์",
        },
      ],
      trendData: [
        { label: "จ.", values: { allocated: 25000, approved: 16200 } },
        { label: "อ.", values: { allocated: 25000, approved: 19400 } },
        { label: "พ.", values: { allocated: 25000, approved: 14800 } },
        { label: "พฤ.", values: { allocated: 30000, approved: 22600 } },
        { label: "ศ.", values: { allocated: 30000, approved: 18500 } },
        { label: "ส.", values: { allocated: 22000, approved: 15100 } },
        { label: "อา.", values: { allocated: 20000, approved: 11400 } },
      ],
      utilization: [88, 92, 79, 68, 74],
      topFacilityDelta: "+5%",
      folders: [67, 22, 11],
      folderCounts: ["8 รายการ", "3 รายการ", "1 รายการ"],
      budgetTargetPercent: 60,
      budgetTargetCurrent: "เบิกจ่ายแล้ว ฿717,500",
      readyTargetPercent: 83,
      readyTargetCurrent: "เปิดใช้ 10 สนาม",
    },
    "30d": {
      comparisonLabel: "เทียบ 30 วันก่อน",
      remainingBudget: formatThaiCurrency(482500),
      remainingDelta: "-14.2%",
      spentTotal: 385000,
      spentDelta: "+11.5%",
      pendingCount: 5,
      pendingAmount: 86400,
      readyCourtsLabel: "10 / 12",
      readyPercent: "85%",
      readyDelta: "คงที่",
      breakdown: [
        {
          id: "cat-maint",
          label: "ซ่อมบำรุง",
          value: 169400,
          sharePercent: 44,
          deltaLabel: "+7%",
          deltaTrend: "up",
          tone: "brand",
          detailText: "งานปรับปรุงพื้นยางอาคารแบดมินตันและไฟสนามกลางแจ้ง",
        },
        {
          id: "cat-equip",
          label: "อุปกรณ์กีฬา",
          value: 96250,
          sharePercent: 25,
          deltaLabel: "-3%",
          deltaTrend: "down",
          tone: "navy",
          detailText: "เติมสต็อกอุปกรณ์ฝึกซ้อมและตาข่ายสำรองทุกโซน",
        },
        {
          id: "cat-util",
          label: "สาธารณูปโภค",
          value: 73150,
          sharePercent: 19,
          deltaLabel: "+2%",
          deltaTrend: "up",
          tone: "warning",
          detailText: "ค่าไฟฟ้าแสงสว่างรอบค่ำและระบบระบายอากาศ",
        },
        {
          id: "cat-event",
          label: "กิจกรรมชุมชน",
          value: 46200,
          sharePercent: 12,
          deltaLabel: "-1%",
          deltaTrend: "down",
          tone: "neutral",
          detailText: "จัดแข่งขันกีฬาชุมชนและค่ายฝึกทักษะเยาวชน",
        },
      ],
      trendData: [
        { label: "1-3", values: { allocated: 48000, approved: 32000 } },
        { label: "4-6", values: { allocated: 48000, approved: 36500 } },
        { label: "7-9", values: { allocated: 48000, approved: 41000 } },
        { label: "10-12", values: { allocated: 52000, approved: 38200 } },
        { label: "13-15", values: { allocated: 52000, approved: 44800 } },
        { label: "16-18", values: { allocated: 52000, approved: 35600 } },
        { label: "19-21", values: { allocated: 55000, approved: 46200 } },
        { label: "22-24", values: { allocated: 55000, approved: 39400 } },
        { label: "25-27", values: { allocated: 55000, approved: 37800 } },
        { label: "28-30", values: { allocated: 50000, approved: 33500 } },
      ],
      utilization: [84, 91, 78, 66, 73],
      topFacilityDelta: "+8%",
      folders: [62, 25, 13],
      folderCounts: ["15 รายการ", "6 รายการ", "3 รายการ"],
      budgetTargetPercent: 60,
      budgetTargetCurrent: "เบิกจ่ายแล้ว ฿717,500",
      readyTargetPercent: 85,
      readyTargetCurrent: "พร้อมบริการ 85%",
    },
    quarter: {
      comparisonLabel: "เทียบไตรมาสก่อน",
      remainingBudget: formatThaiCurrency(482500),
      remainingDelta: "-22.4%",
      spentTotal: 717500,
      spentDelta: "+16.8%",
      pendingCount: 9,
      pendingAmount: 164800,
      readyCourtsLabel: "11 / 12",
      readyPercent: "90%",
      readyDelta: "+4%",
      breakdown: [
        {
          id: "cat-maint",
          label: "ซ่อมบำรุง",
          value: 322875,
          sharePercent: 45,
          deltaLabel: "+9%",
          deltaTrend: "up",
          tone: "brand",
          detailText: "ปรับปรุงโครงสร้างสนามกลางแจ้งและระบบไฟสปอตไลต์ทั้งศูนย์",
        },
        {
          id: "cat-equip",
          label: "อุปกรณ์กีฬา",
          value: 172200,
          sharePercent: 24,
          deltaLabel: "-4%",
          deltaTrend: "down",
          tone: "navy",
          detailText: "จัดซื้อชุดอุปกรณ์ประจำฤดูกาลและอุปกรณ์ทดสอบสมรรถภาพ",
        },
        {
          id: "cat-util",
          label: "สาธารณูปโภค",
          value: 136325,
          sharePercent: 19,
          deltaLabel: "+3%",
          deltaTrend: "up",
          tone: "warning",
          detailText: "ค่าสาธารณูปโภครวมตลอดไตรมาสช่วงเปิดบริการเต็มวัน",
        },
        {
          id: "cat-event",
          label: "กิจกรรมชุมชน",
          value: 86100,
          sharePercent: 12,
          deltaLabel: "+2%",
          deltaTrend: "up",
          tone: "neutral",
          detailText: "โครงการกีฬาเยาวชนและการแข่งขันระดับชุมชน",
        },
      ],
      trendData: [
        { label: "ส.1", values: { allocated: 72000, approved: 51000 } },
        { label: "ส.2", values: { allocated: 72000, approved: 56400 } },
        { label: "ส.3", values: { allocated: 72000, approved: 54200 } },
        { label: "ส.4", values: { allocated: 78000, approved: 63800 } },
        { label: "ส.5", values: { allocated: 78000, approved: 59500 } },
        { label: "ส.6", values: { allocated: 78000, approved: 61200 } },
        { label: "ส.7", values: { allocated: 80000, approved: 65900 } },
        { label: "ส.8", values: { allocated: 80000, approved: 58400 } },
        { label: "ส.9", values: { allocated: 80000, approved: 64100 } },
        { label: "ส.10", values: { allocated: 82000, approved: 60800 } },
        { label: "ส.11", values: { allocated: 82000, approved: 62500 } },
        { label: "ส.12", values: { allocated: 82000, approved: 59700 } },
      ],
      utilization: [86, 89, 81, 71, 76],
      topFacilityDelta: "+11%",
      folders: [70, 20, 10],
      folderCounts: ["28 รายการ", "8 รายการ", "4 รายการ"],
      budgetTargetPercent: 60,
      budgetTargetCurrent: "เบิกจ่ายแล้ว ฿717,500",
      readyTargetPercent: 90,
      readyTargetCurrent: "เฉลี่ยพร้อมใช้ 90%",
    },
  };

  const c = configs[timeRange];
  const scaleFactor =
    timeRange === "7d" ? 0.31 : timeRange === "30d" ? 1 : 1.86;

  return {
    role: "admin",
    roleLabel: "คณะกรรมการบริหาร",
    pageTitle: "ภาพรวมศูนย์กีฬา",
    subtitle:
      "วิเคราะห์การเบิกจ่ายงบประมาณ อัตราการใช้งานสนาม และสถานะเป้าหมายประจำงวด",
    dateLabel,
    timeRange,
    headerActions: [
      {
        label: "ตรวจคำขอเบิกงบ",
        href: "/admin/budgets",
        icon: "wallet",
        variant: "primary",
      },
      {
        label: "ลงประกาศใหม่",
        href: "/admin/announcements",
        icon: "megaphone",
        variant: "outline",
      },
    ],
    kpis: [
      {
        id: "admin-kpi-remaining",
        label: "งบประมาณคงเหลือปี 2569",
        value: c.remainingBudget,
        trend: "down",
        deltaLabel: c.remainingDelta,
        comparisonLabel: "จากวงเงินจัดสรร ฿1,200,000",
        tone: "brand",
        icon: "wallet",
        tooltipText: "ยอดงบประมาณที่ยังเบิกจ่ายได้หลังหักรายการอนุมัติแล้ว",
      },
      {
        id: "admin-kpi-approved",
        label: "รายจ่ายอนุมัติแล้ว",
        value: formatThaiCurrency(c.spentTotal),
        trend: "up",
        deltaLabel: c.spentDelta,
        comparisonLabel: c.comparisonLabel,
        tone: "navy",
        icon: "trending-up",
        tooltipText: "ยอดรวมคำขอเบิกงบและเงินสดย่อยที่อนุมัติในช่วงเวลานี้",
      },
      {
        id: "admin-kpi-pending",
        label: "คำขอรออนุมัติ",
        value: `${c.pendingCount}`,
        unit: "รายการ",
        trend: "up",
        deltaLabel: formatThaiCurrency(c.pendingAmount),
        comparisonLabel: c.comparisonLabel,
        tone: "warning",
        icon: "clipboard-check",
        tooltipText: "คำขอเบิกจ่ายจากเจ้าหน้าที่ที่รอคณะกรรมการพิจารณา",
      },
      {
        id: "admin-kpi-readiness",
        label: "อัตราความพร้อมสนาม",
        value: c.readyPercent,
        unit: `(${c.readyCourtsLabel} สนาม)`,
        trend: "up",
        deltaLabel: c.readyDelta,
        comparisonLabel: c.comparisonLabel,
        tone: "success",
        icon: "building",
        tooltipText: "สัดส่วนสนามที่เปิดให้บริการได้ตามปกติในช่วงที่เลือก",
      },
    ],
    budgetBreakdown: {
      title: "สัดส่วนรายจ่ายแยกตามหมวด",
      subtitle: "คลิกแต่ละแท่งเพื่อดูรายละเอียดการใช้งบในหมวดนั้น",
      href: "/admin/budgets",
      items: c.breakdown.map((item) => ({
        ...item,
        formattedValue: formatThaiCurrency(item.value),
      })),
    },
    cashflowTrend: {
      title: "แนวโน้มวงเงินจัดสรรและรายจ่าย",
      subtitle: "เปรียบเทียบวงเงินแผนกับรายจ่ายที่อนุมัติจริง",
      href: "/admin/budgets",
      valueUnit: "",
      series: [
        {
          key: "allocated",
          label: "วงเงินจัดสรร",
          color: "#2563EB",
          defaultVisible: true,
        },
        {
          key: "approved",
          label: "รายจ่ายอนุมัติ",
          color: "#E5C100",
          defaultVisible: true,
        },
      ],
      data: c.trendData,
    },
    facilityUtilization: {
      title: "อัตราการใช้งานสนามหลัก",
      subtitle: "เทียบความหนาแน่นการใช้งานแต่ละโซนกีฬา",
      href: "/admin/facilities",
      valueUnit: "%",
      items: [
        {
          id: "fac-badminton",
          label: "อาคารแบดมินตัน",
          value: c.utilization[1],
          formattedValue: `${c.utilization[1]}%`,
          maxValue: 100,
          highlighted: true,
          deltaBadge: c.topFacilityDelta,
          icon: "award",
          detailText:
            "ยอดจองเต็มต่อเนื่องช่วง 17:00-21:00 น. มีคิวรอใช้งานเฉลี่ย 4 กลุ่ม/วัน",
        },
        {
          id: "fac-futsal-a",
          label: "สนามฟุตซอล A",
          value: c.utilization[0],
          formattedValue: `${c.utilization[0]}%`,
          maxValue: 100,
          icon: "building",
          detailText:
            "ความต้องการใช้งานสูงช่วงเย็น ปิดเปลี่ยนโคมไฟบางส่วนชั่วคราว",
        },
        {
          id: "fac-basketball",
          label: "สนามบาสเกตบอล 1",
          value: c.utilization[2],
          formattedValue: `${c.utilization[2]}%`,
          maxValue: 100,
          icon: "activity",
          detailText: "ชมรมชุมชนและเยาวชนจองใช้งานสม่ำเสมอตลอดสัปดาห์",
        },
        {
          id: "fac-volleyball",
          label: "สนามวอลเลย์บอลในร่ม",
          value: c.utilization[4],
          formattedValue: `${c.utilization[4]}%`,
          maxValue: 100,
          icon: "users",
          detailText: "ใช้ร่วมกันระหว่างตารางซ้อมทีมเยาวชนและการจองทั่วไป",
        },
        {
          id: "fac-tennis",
          label: "สนามเทนนิส 1-2",
          value: c.utilization[3],
          formattedValue: `${c.utilization[3]}%`,
          maxValue: 100,
          icon: "target",
          detailText: "ยังมีช่วงเวลาว่างช่วงสายวันธรรมดา สามารถเปิดกิจกรรมเพิ่มได้",
        },
      ],
    },
    insightTable: {
      title: "สรุปรายสนามและศูนย์ต้นทุน",
      subtitle: "คลิกลูกศรหน้าแถวเพื่อดูข้อเสนอแนะและแนวโน้มล่าสุด",
      href: "/admin/budgets",
      searchPlaceholder: "ค้นหาชื่อสนามหรือหมวดงาน...",
      columns: [
        {
          key: "spent",
          label: "รายจ่ายสะสม",
          align: "right",
          sortable: true,
        },
        {
          key: "utilization",
          label: "อัตราใช้งาน",
          align: "right",
          sortable: true,
        },
        {
          key: "requests",
          label: "คำขอเบิก",
          align: "right",
          sortable: true,
          hideOnMobile: true,
        },
      ],
      rows: [
        {
          id: "admin-row-futsal",
          title: "สนามฟุตซอล A",
          categoryLabel: "รอเปลี่ยนโคมไฟ",
          categoryTone: "warning",
          categoryIcon: "building",
          cells: {
            spent: formatThaiCurrency(Math.round(142500 * scaleFactor)),
            utilization: `${c.utilization[0]}%`,
            requests: `${Math.max(1, Math.round(4 * scaleFactor))} รายการ`,
          },
          sortValues: {
            spent: Math.round(142500 * scaleFactor),
            utilization: c.utilization[0],
            requests: Math.max(1, Math.round(4 * scaleFactor)),
          },
          sparkline: [72, 76, 81, 79, 85, c.utilization[0]],
          sparklineTone: "warning",
          insightText:
            "มีคำขอเปลี่ยนสปอตไลต์ ฿42,500 รออนุมัติ หากอนุมัติภายในสัปดาห์นี้จะกลับมาเปิดรับรอบค่ำได้เต็มความจุ",
          insightTone: "warning",
          detailHref: "/admin/budgets",
          detailLinkLabel: "เปิดรายการอนุมัติงบ",
          defaultExpanded: true,
        },
        {
          id: "admin-row-badminton",
          title: "อาคารแบดมินตัน",
          categoryLabel: "ใช้งานสูงสุด",
          categoryTone: "success",
          categoryIcon: "award",
          cells: {
            spent: formatThaiCurrency(Math.round(98400 * scaleFactor)),
            utilization: `${c.utilization[1]}%`,
            requests: `${Math.max(1, Math.round(3 * scaleFactor))} รายการ`,
          },
          sortValues: {
            spent: Math.round(98400 * scaleFactor),
            utilization: c.utilization[1],
            requests: Math.max(1, Math.round(3 * scaleFactor)),
          },
          sparkline: [84, 86, 88, 90, 91, c.utilization[1]],
          sparklineTone: "success",
          insightText:
            "อัตราการใช้งานเกิน 88% ต่อเนื่อง ควรกันงบสำรองสำหรับบำรุงรักษาพื้นยางคอร์ต 3 ในรอบถัดไป",
          insightTone: "brand",
          detailHref: "/admin/facilities",
          detailLinkLabel: "ดูข้อมูลสนาม",
        },
        {
          id: "admin-row-basketball",
          title: "สนามบาสเกตบอล 1",
          categoryLabel: "ปกติ",
          categoryTone: "brand",
          categoryIcon: "activity",
          cells: {
            spent: formatThaiCurrency(Math.round(64200 * scaleFactor)),
            utilization: `${c.utilization[2]}%`,
            requests: `${Math.max(1, Math.round(2 * scaleFactor))} รายการ`,
          },
          sortValues: {
            spent: Math.round(64200 * scaleFactor),
            utilization: c.utilization[2],
            requests: Math.max(1, Math.round(2 * scaleFactor)),
          },
          sparkline: [70, 74, 75, 76, 78, c.utilization[2]],
          sparklineTone: "brand",
          insightText:
            "งบตีเส้นสนามและเปลี่ยนตาข่ายอยู่ในกรอบแผน ใช้งบเงินสดย่อยจัดการได้รวดเร็ว",
          insightTone: "brand",
          detailHref: "/admin/budgets",
          detailLinkLabel: "ดูรายละเอียดงบ",
        },
        {
          id: "admin-row-volleyball",
          title: "สนามวอลเลย์บอลในร่ม",
          categoryLabel: "สมดุล",
          categoryTone: "success",
          categoryIcon: "users",
          cells: {
            spent: formatThaiCurrency(Math.round(45900 * scaleFactor)),
            utilization: `${c.utilization[4]}%`,
            requests: `${Math.max(1, Math.round(2 * scaleFactor))} รายการ`,
          },
          sortValues: {
            spent: Math.round(45900 * scaleFactor),
            utilization: c.utilization[4],
            requests: Math.max(1, Math.round(2 * scaleFactor)),
          },
          sparkline: [68, 70, 71, 73, 72, c.utilization[4]],
          sparklineTone: "success",
          insightText:
            "รองรับทั้งการฝึกซ้อมเยาวชนและการจองทั่วไปได้ลงตัว ไม่มีใบงานซ่อมค้าง",
          insightTone: "success",
          detailHref: "/admin/facilities",
          detailLinkLabel: "ดูตารางสนาม",
        },
        {
          id: "admin-row-tennis",
          title: "สนามเทนนิส 1-2",
          categoryLabel: "ใช้งานต่ำกว่าเป้า",
          categoryTone: "danger",
          categoryIcon: "target",
          cells: {
            spent: formatThaiCurrency(Math.round(34000 * scaleFactor)),
            utilization: `${c.utilization[3]}%`,
            requests: `${Math.max(1, Math.round(1 * scaleFactor))} รายการ`,
          },
          sortValues: {
            spent: Math.round(34000 * scaleFactor),
            utilization: c.utilization[3],
            requests: Math.max(1, Math.round(1 * scaleFactor)),
          },
          sparkline: [72, 70, 69, 67, 65, c.utilization[3]],
          sparklineTone: "danger",
          insightText:
            "ช่วง 09:00-15:00 น. มีผู้ใช้บริการน้อย แนะนำจัดโปรโมชันหรือรอบซ้อมเยาวชนช่วงสาย",
          insightTone: "danger",
          detailHref: "/admin/announcements",
          detailLinkLabel: "สร้างประกาศประชาสัมพันธ์",
        },
      ],
    },
    goalTracking: {
      title: "ติดตามเป้าหมายศูนย์กีฬา",
      subtitle: "สรุปสถานะตัวชี้วัดตามกรอบเวลาที่เลือก",
      href: "/admin/budgets",
      folders: [
        {
          id: "admin-folder-ontrack",
          label: "ตามเป้า",
          percent: c.folders[0],
          tone: "success",
          countLabel: c.folderCounts[0],
        },
        {
          id: "admin-folder-watch",
          label: "ต้องเฝ้าระวัง",
          percent: c.folders[1],
          tone: "warning",
          countLabel: c.folderCounts[1],
        },
        {
          id: "admin-folder-delayed",
          label: "ล่าช้า",
          percent: c.folders[2],
          tone: "danger",
          countLabel: c.folderCounts[2],
        },
      ],
      targets: [
        {
          id: "admin-target-budget",
          title: "อัตราเบิกจ่ายตามแผนประจำงวด",
          currentLabel: c.budgetTargetCurrent,
          targetLabel: "กรอบแผน ฿1,200,000",
          percent: c.budgetTargetPercent,
          tone: "brand",
          icon: "wallet",
        },
        {
          id: "admin-target-readiness",
          title: "ความพร้อมสนามเปิดให้บริการ",
          currentLabel: c.readyTargetCurrent,
          targetLabel: "เป้าหมาย 95%",
          percent: c.readyTargetPercent,
          tone: "success",
          icon: "check-circle",
        },
      ],
    },
  };
}

function buildStaffRangeData(
  timeRange: DashboardTimeRange,
  dateLabel: string
): StaffDashboardData {
  const configs: Readonly<
    Record<
      DashboardTimeRange,
      {
        readonly comparisonLabel: string;
        readonly booked: number;
        readonly verified: number;
        readonly checkedIn: number;
        readonly completed: number;
        readonly ontimePercent: number;
        readonly ontimeDelta: string;
        readonly readyCourts: string;
        readonly readyDelta: string;
        readonly openTickets: number;
        readonly urgentTickets: number;
        readonly heatmapMultiplier: number;
        readonly ratio: readonly [number, number, number];
        readonly courtCounts: readonly [number, number, number, number, number];
        readonly topCourtDelta: string;
        readonly folders: readonly [number, number, number];
        readonly folderCounts: readonly [string, string, string];
        readonly slaTicketPercent: number;
      }
    >
  > = {
    "7d": {
      comparisonLabel: "เทียบ 7 วันก่อน",
      booked: 160,
      verified: 149,
      checkedIn: 138,
      completed: 131,
      ontimePercent: 86,
      ontimeDelta: "+3%",
      readyCourts: "5 / 6",
      readyDelta: "ปิดซ่อม 1",
      openTickets: 4,
      urgentTickets: 1,
      heatmapMultiplier: 1,
      ratio: [22, 34, 44],
      courtCounts: [44, 38, 28, 16, 12],
      topCourtDelta: "+9%",
      folders: [64, 24, 12],
      folderCounts: ["11 งาน", "4 งาน", "2 งาน"],
      slaTicketPercent: 78,
    },
    "30d": {
      comparisonLabel: "เทียบ 30 วันก่อน",
      booked: 640,
      verified: 589,
      checkedIn: 544,
      completed: 512,
      ontimePercent: 89,
      ontimeDelta: "+4%",
      readyCourts: "5 / 6",
      readyDelta: "ใช้งานอยู่ 3",
      openTickets: 7,
      urgentTickets: 2,
      heatmapMultiplier: 4,
      ratio: [20, 35, 45],
      courtCounts: [176, 148, 112, 62, 46],
      topCourtDelta: "+12%",
      folders: [68, 22, 10],
      folderCounts: ["27 งาน", "9 งาน", "4 งาน"],
      slaTicketPercent: 82,
    },
    quarter: {
      comparisonLabel: "เทียบไตรมาสก่อน",
      booked: 1820,
      verified: 1656,
      checkedIn: 1529,
      completed: 1438,
      ontimePercent: 91,
      ontimeDelta: "+6%",
      readyCourts: "6 / 6",
      readyDelta: "เฉลี่ย 94%",
      openTickets: 14,
      urgentTickets: 3,
      heatmapMultiplier: 11.5,
      ratio: [21, 33, 46],
      courtCounts: [498, 422, 314, 171, 124],
      topCourtDelta: "+15%",
      folders: [73, 19, 8],
      folderCounts: ["54 งาน", "14 งาน", "6 งาน"],
      slaTicketPercent: 88,
    },
  };

  const c = configs[timeRange];
  const verifiedPct = Math.round((c.verified / c.booked) * 100);
  const checkedInPct = Math.round((c.checkedIn / c.booked) * 100);
  const completedPct = Math.round((c.completed / c.booked) * 100);

  return {
    role: "staff",
    roleLabel: "เจ้าหน้าที่ดูแลสนาม",
    pageTitle: "งานปฏิบัติการหน้าสนาม",
    subtitle:
      "ติดตามความคืบหน้าการเช็กอิน Digital Pass ช่วงเวลาหนาแน่น และสถานะใบงานซ่อมบำรุง",
    dateLabel,
    timeRange,
    headerActions: [
      {
        label: "เช็กอินด้วยรหัสจอง",
        href: "/staff/checkin",
        icon: "qr-code",
        variant: "primary",
      },
      {
        label: "แจ้งซ่อมใหม่",
        href: "/staff/maintenance",
        icon: "wrench",
        variant: "outline",
      },
    ],
    kpis: [
      {
        id: "staff-kpi-checkins",
        label: "ยอดเช็กอินรวม",
        value: c.checkedIn.toLocaleString("th-TH"),
        unit: "รายการ",
        trend: "up",
        deltaLabel: `${checkedInPct}% ของยอดจอง`,
        comparisonLabel: c.comparisonLabel,
        tone: "brand",
        icon: "qr-code",
        tooltipText: "จำนวนกลุ่มผู้ใช้งานที่สแกนหรือยืนยันรหัสเข้าสนามสำเร็จ",
      },
      {
        id: "staff-kpi-ontime",
        label: "อัตราเช็กอินตรงเวลา",
        value: `${c.ontimePercent}%`,
        trend: "up",
        deltaLabel: c.ontimeDelta,
        comparisonLabel: c.comparisonLabel,
        tone: "success",
        icon: "clock",
        tooltipText: "สัดส่วนผู้จองที่เข้าเช็กอินภายใน 15 นาทีแรกของรอบเวลา",
      },
      {
        id: "staff-kpi-courts",
        label: "สนามพร้อมใช้งาน",
        value: c.readyCourts,
        unit: "สนาม",
        trend: "flat",
        deltaLabel: c.readyDelta,
        comparisonLabel: "อัปเดตสถานะล่าสุดวันนี้",
        tone: "navy",
        icon: "building",
        tooltipText: "จำนวนสนามที่เปิดให้บริการได้ในความรับผิดชอบของทีมหน้าสนาม",
      },
      {
        id: "staff-kpi-tickets",
        label: "ใบงานซ่อมคงค้าง",
        value: `${c.openTickets}`,
        unit: "ใบงาน",
        trend: "down",
        deltaLabel: `เร่งด่วน ${c.urgentTickets}`,
        comparisonLabel: c.comparisonLabel,
        tone: "warning",
        icon: "wrench",
        tooltipText: "ใบแจ้งซ่อมที่อยู่ระหว่างดำเนินการหรือรอตั้งงบประมาณ",
      },
    ],
    checkinFunnel: {
      title: "ขั้นตอนการเช็กอินและใช้สนาม",
      subtitle: "คลิกแต่ละขั้นตอนเพื่อดูอัตราการเปลี่ยนผ่านและจุดหลุดคิว",
      href: "/staff/checkin",
      items: [
        {
          id: "funnel-booked",
          label: "จองทั้งหมด",
          value: c.booked,
          formattedValue: `${c.booked.toLocaleString("th-TH")}`,
          sharePercent: 100,
          tone: "brand",
          detailText: `คำขอจองทั้งหมด ${c.booked.toLocaleString("th-TH")} รายการผ่านระบบออนไลน์`,
        },
        {
          id: "funnel-verified",
          label: "ยืนยันรหัส",
          value: c.verified,
          formattedValue: `${c.verified.toLocaleString("th-TH")}`,
          sharePercent: verifiedPct,
          deltaLabel: `-${100 - verifiedPct}%`,
          deltaTrend: "down",
          tone: "navy",
          detailText: `ผู้จองถือ Digital Pass พร้อมใช้งาน ${verifiedPct}% ของยอดจองทั้งหมด`,
        },
        {
          id: "funnel-checkedin",
          label: "เช็กอินเข้าสนาม",
          value: c.checkedIn,
          formattedValue: `${c.checkedIn.toLocaleString("th-TH")}`,
          sharePercent: checkedInPct,
          deltaLabel: `-${verifiedPct - checkedInPct}%`,
          deltaTrend: "down",
          tone: "warning",
          detailText: `เช็กอินหน้าสนามสำเร็จ ${c.checkedIn.toLocaleString("th-TH")} กลุ่ม`,
        },
        {
          id: "funnel-completed",
          label: "จบการใช้งานครบ",
          value: c.completed,
          formattedValue: `${c.completed.toLocaleString("th-TH")}`,
          sharePercent: completedPct,
          deltaLabel: `-${checkedInPct - completedPct}%`,
          deltaTrend: "down",
          tone: "success",
          detailText: `คืนพื้นที่และตรวจอุปกรณ์เรียบร้อย ${completedPct}%`,
        },
      ],
    },
    activityHeatmap: {
      title: "ความหนาแน่นการเข้าใช้สนาม",
      subtitle: "แยกตามวันและช่วงเวลาเพื่อจัดเวรจุดเช็กอิน",
      href: "/staff/facilities",
      dayLabels: HEATMAP_DAY_LABELS,
      rows: buildHeatmapRows(c.heatmapMultiplier),
      ratioSegments: [
        { id: "seg-morning", label: "เช้า", percent: c.ratio[0], tone: "brand" },
        {
          id: "seg-afternoon",
          label: "บ่าย",
          percent: c.ratio[1],
          tone: "navy",
        },
        { id: "seg-evening", label: "เย็น", percent: c.ratio[2], tone: "gold" },
      ],
      legendLabels: ["น้อย", "ปานกลาง", "หนาแน่น"],
      insightText:
        "ช่วง 18:00-21:00 น. มีผู้ใช้หนาแน่นที่สุด ควรประจำเจ้าหน้าที่อย่างน้อย 2 คนที่จุดสแกน Digital Pass",
    },
    courtUsage: {
      title: "จำนวนรอบใช้งานแยกตามสนาม",
      subtitle: "จัดลำดับสนามที่มีปริมาณกลุ่มผู้เล่นสูงสุด",
      href: "/staff/facilities",
      valueUnit: "รอบ",
      items: [
        {
          id: "court-bad-1",
          label: "คอร์ตแบดมินตัน 1",
          value: c.courtCounts[0],
          formattedValue: `${c.courtCounts[0].toLocaleString("th-TH")} รอบ`,
          highlighted: true,
          deltaBadge: c.topCourtDelta,
          icon: "award",
          detailText: "ความถี่การเปลี่ยนกลุ่มสูงที่สุด ต้องตรวจเช็กพื้นคอร์ตทุก 2 ชั่วโมง",
        },
        {
          id: "court-bad-2",
          label: "คอร์ตแบดมินตัน 2",
          value: c.courtCounts[1],
          formattedValue: `${c.courtCounts[1].toLocaleString("th-TH")} รอบ`,
          icon: "layers",
          detailText: "รองรับผู้จองต่อเนื่องคู่กับคอร์ต 1 ในช่วงเย็น",
        },
        {
          id: "court-bball-1",
          label: "สนามบาสเกตบอล 1",
          value: c.courtCounts[2],
          formattedValue: `${c.courtCounts[2].toLocaleString("th-TH")} รอบ`,
          icon: "activity",
          detailText: "กลุ่มผู้เล่นเฉลี่ย 10 คน/รอบ ควรตรวจความตึงตาข่ายแป้นบาส",
        },
        {
          id: "court-futsal-a",
          label: "สนามฟุตซอล A",
          value: c.courtCounts[3],
          formattedValue: `${c.courtCounts[3].toLocaleString("th-TH")} รอบ`,
          icon: "building",
          detailText: "จำกัดรอบค่ำชั่วคราวระหว่างรอเปลี่ยนโคมไฟสปอตไลต์",
        },
        {
          id: "court-tennis-1",
          label: "สนามเทนนิส 1",
          value: c.courtCounts[4],
          formattedValue: `${c.courtCounts[4].toLocaleString("th-TH")} รอบ`,
          icon: "target",
          detailText: "ใช้งานสม่ำเสมอช่วง 16:00-19:00 น.",
        },
      ],
    },
    insightTable: {
      title: "สถานะสนามและงานหน้าด่านรายจุด",
      subtitle: "ค้นหาหรือเรียงลำดับเพื่อดูจุดที่ต้องเข้าดูแลก่อน",
      href: "/staff/maintenance",
      searchPlaceholder: "ค้นหาชื่อสนามหรือประเภทงาน...",
      columns: [
        {
          key: "occupancy",
          label: "ใช้งาน",
          align: "right",
          sortable: true,
        },
        {
          key: "turnaround",
          label: "เวลาเช็กอิน",
          align: "right",
          sortable: true,
          hideOnMobile: true,
        },
        {
          key: "tickets",
          label: "ใบงานซ่อม",
          align: "right",
          sortable: true,
        },
      ],
      rows: [
        {
          id: "staff-row-futsal-a",
          title: "สนามฟุตซอล A",
          categoryLabel: "ปิดซ่อมบางส่วน",
          categoryTone: "danger",
          categoryIcon: "wrench",
          cells: {
            occupancy: "68%",
            turnaround: "6 นาที",
            tickets: "2 ใบงาน",
          },
          sortValues: {
            occupancy: 68,
            turnaround: 6,
            tickets: 2,
          },
          sparkline: [85, 82, 74, 70, 66, 68],
          sparklineTone: "danger",
          insightText:
            "โคมไฟสปอตไลต์ฝั่งเหนือดับ 4 ดวง ส่งคำขอ BR-2569-041 แล้ว ควรแจ้งสลับผู้จองรอบค่ำไปสนาม B",
          insightTone: "danger",
          detailHref: "/staff/maintenance",
          detailLinkLabel: "ติดตามใบงานซ่อม",
          defaultExpanded: true,
        },
        {
          id: "staff-row-bad-1",
          title: "คอร์ตแบดมินตัน 1-3",
          categoryLabel: "ใช้งานหนาแน่น",
          categoryTone: "brand",
          categoryIcon: "qr-code",
          cells: {
            occupancy: "94%",
            turnaround: "3 นาที",
            tickets: "1 ใบงาน",
          },
          sortValues: {
            occupancy: 94,
            turnaround: 3,
            tickets: 1,
          },
          sparkline: [86, 89, 91, 92, 95, 94],
          sparklineTone: "success",
          insightText:
            "เช็กอินตรงเวลาดีเยี่ยม มีแจ้งพื้นคอร์ต 3 ลื่นเล็กน้อย ควรเช็ดถูแห้งก่อนเปิดรอบ 13:00 น.",
          insightTone: "warning",
          detailHref: "/staff/checkin",
          detailLinkLabel: "ไปหน้าเช็กอิน",
        },
        {
          id: "staff-row-bball",
          title: "สนามบาสเกตบอล 1",
          categoryLabel: "ปกติ",
          categoryTone: "success",
          categoryIcon: "building",
          cells: {
            occupancy: "82%",
            turnaround: "4 นาที",
            tickets: "1 ใบงาน",
          },
          sortValues: {
            occupancy: 82,
            turnaround: 4,
            tickets: 1,
          },
          sparkline: [75, 78, 80, 79, 81, 82],
          sparklineTone: "brand",
          insightText:
            "กำลังเปลี่ยนตาข่ายแป้นบาสด้วยงบเงินสดย่อย คาดว่าแล้วเสร็จก่อนรอบเย็นวันนี้",
          insightTone: "brand",
          detailHref: "/staff/facilities",
          detailLinkLabel: "อัปเดตสถานะสนาม",
        },
        {
          id: "staff-row-volley",
          title: "สนามวอลเลย์บอลในร่ม",
          categoryLabel: "พร้อมใช้งาน",
          categoryTone: "success",
          categoryIcon: "check-circle",
          cells: {
            occupancy: "76%",
            turnaround: "3 นาที",
            tickets: "0 ใบงาน",
          },
          sortValues: {
            occupancy: 76,
            turnaround: 3,
            tickets: 0,
          },
          sparkline: [70, 72, 74, 75, 74, 76],
          sparklineTone: "success",
          insightText:
            "ไม่พบปัญหาอุปกรณ์หรือความล่าช้าในการเช็กอิน ทีมเยาวชนเข้าใช้ช่วงบ่ายเป็นหลัก",
          insightTone: "success",
          detailHref: "/staff/facilities",
          detailLinkLabel: "ดูตารางสนาม",
        },
      ],
    },
    goalTracking: {
      title: "ติดตามมาตรฐานหน้าสนาม",
      subtitle: "วัดผลการเช็กอินและการปิดใบงานตามกรอบเวลา",
      href: "/staff/checkin",
      folders: [
        {
          id: "staff-folder-ontrack",
          label: "ตามเป้า",
          percent: c.folders[0],
          tone: "success",
          countLabel: c.folderCounts[0],
        },
        {
          id: "staff-folder-watch",
          label: "ต้องเฝ้าระวัง",
          percent: c.folders[1],
          tone: "warning",
          countLabel: c.folderCounts[1],
        },
        {
          id: "staff-folder-delayed",
          label: "ล่าช้า",
          percent: c.folders[2],
          tone: "danger",
          countLabel: c.folderCounts[2],
        },
      ],
      targets: [
        {
          id: "staff-target-checkin",
          title: "เช็กอินตรงเวลาภายใน 15 นาที",
          currentLabel: `ทำได้ ${c.ontimePercent}%`,
          targetLabel: "เป้าหมาย 90%",
          percent: c.ontimePercent,
          tone: "brand",
          icon: "qr-code",
        },
        {
          id: "staff-target-tickets",
          title: "ปิดใบงานซ่อมตามกำหนด",
          currentLabel: `ปิดงานทันเวลา ${c.slaTicketPercent}%`,
          targetLabel: "เป้าหมาย 85%",
          percent: c.slaTicketPercent,
          tone: "success",
          icon: "wrench",
        },
      ],
    },
  };
}

function buildCoachRangeData(
  timeRange: DashboardTimeRange,
  dateLabel: string
): CoachDashboardData {
  const configs: Readonly<
    Record<
      DashboardTimeRange,
      {
        readonly comparisonLabel: string;
        readonly athleteCount: number;
        readonly totalSessionsLogged: number;
        readonly attendanceRate: number;
        readonly attendanceDelta: string;
        readonly evaluatedCount: number;
        readonly consentCount: number;
        readonly readinessScore: number;
        readonly avgFitness: number;
        readonly avgDedication: number;
        readonly trendData: readonly {
          readonly label: string;
          readonly values: Readonly<Record<string, number>>;
        }[];
        readonly squadRates: readonly [number, number, number, number, number];
        readonly topSquadDelta: string;
        readonly folders: readonly [number, number, number];
        readonly folderCounts: readonly [string, string, string];
      }
    >
  > = {
    "7d": {
      comparisonLabel: "เทียบ 7 วันก่อน",
      athleteCount: 32,
      totalSessionsLogged: 186,
      attendanceRate: 88,
      attendanceDelta: "+4%",
      evaluatedCount: 26,
      consentCount: 29,
      readinessScore: 87,
      avgFitness: 8.4,
      avgDedication: 8.9,
      trendData: [
        { label: "จ.", values: { actual: 84, target: 85 } },
        { label: "อ.", values: { actual: 91, target: 85 } },
        { label: "พ.", values: { actual: 81, target: 85 } },
        { label: "พฤ.", values: { actual: 94, target: 85 } },
        { label: "ศ.", values: { actual: 88, target: 85 } },
        { label: "ส.", values: { actual: 91, target: 85 } },
        { label: "อา.", values: { actual: 87, target: 85 } },
      ],
      squadRates: [94, 90, 79, 86, 84],
      topSquadDelta: "+6%",
      folders: [66, 25, 9],
      folderCounts: ["21 คน", "8 คน", "3 คน"],
    },
    "30d": {
      comparisonLabel: "เทียบ 30 วันก่อน",
      athleteCount: 34,
      totalSessionsLogged: 742,
      attendanceRate: 86,
      attendanceDelta: "+3%",
      evaluatedCount: 29,
      consentCount: 31,
      readinessScore: 85,
      avgFitness: 8.3,
      avgDedication: 8.8,
      trendData: [
        { label: "1-3", values: { actual: 82, target: 85 } },
        { label: "4-6", values: { actual: 84, target: 85 } },
        { label: "7-9", values: { actual: 85, target: 85 } },
        { label: "10-12", values: { actual: 83, target: 85 } },
        { label: "13-15", values: { actual: 87, target: 85 } },
        { label: "16-18", values: { actual: 89, target: 85 } },
        { label: "19-21", values: { actual: 86, target: 85 } },
        { label: "22-24", values: { actual: 88, target: 85 } },
        { label: "25-27", values: { actual: 87, target: 85 } },
        { label: "28-30", values: { actual: 89, target: 85 } },
      ],
      squadRates: [92, 88, 77, 85, 83],
      topSquadDelta: "+5%",
      folders: [68, 23, 9],
      folderCounts: ["23 คน", "8 คน", "3 คน"],
    },
    quarter: {
      comparisonLabel: "เทียบไตรมาสก่อน",
      athleteCount: 38,
      totalSessionsLogged: 2140,
      attendanceRate: 85,
      attendanceDelta: "+5%",
      evaluatedCount: 35,
      consentCount: 36,
      readinessScore: 86,
      avgFitness: 8.5,
      avgDedication: 8.9,
      trendData: [
        { label: "ส.1", values: { actual: 79, target: 85 } },
        { label: "ส.2", values: { actual: 81, target: 85 } },
        { label: "ส.3", values: { actual: 83, target: 85 } },
        { label: "ส.4", values: { actual: 82, target: 85 } },
        { label: "ส.5", values: { actual: 84, target: 85 } },
        { label: "ส.6", values: { actual: 86, target: 85 } },
        { label: "ส.7", values: { actual: 85, target: 85 } },
        { label: "ส.8", values: { actual: 87, target: 85 } },
        { label: "ส.9", values: { actual: 86, target: 85 } },
        { label: "ส.10", values: { actual: 88, target: 85 } },
        { label: "ส.11", values: { actual: 87, target: 85 } },
        { label: "ส.12", values: { actual: 89, target: 85 } },
      ],
      squadRates: [93, 89, 78, 86, 84],
      topSquadDelta: "+7%",
      folders: [71, 21, 8],
      folderCounts: ["27 คน", "8 คน", "3 คน"],
    },
  };

  const c = configs[timeRange];
  const evalPercent = Math.round((c.evaluatedCount / c.athleteCount) * 100);
  const consentPercent = Math.round((c.consentCount / c.athleteCount) * 100);
  const pendingConsentCount = c.athleteCount - c.consentCount;

  return {
    role: "coach",
    roleLabel: "โค้ชผู้ฝึกสอน",
    pageTitle: "ภาพรวมการฝึกซ้อมและนักกีฬา",
    subtitle:
      "วิเคราะห์สถิติการเข้าซ้อม ดัชนีความพร้อมทีม และความคืบหน้าการประเมินคัดตัว",
    dateLabel,
    timeRange,
    headerActions: [
      {
        label: "บันทึกการซ้อมวันนี้",
        href: "/coach/training",
        icon: "clipboard-check",
        variant: "primary",
      },
      {
        label: "ประเมินและคัดตัว",
        href: "/coach/evaluations",
        icon: "target",
        variant: "outline",
      },
    ],
    kpis: [
      {
        id: "coach-kpi-athletes",
        label: "นักกีฬาในความดูแล",
        value: `${c.athleteCount}`,
        unit: "คน",
        trend: "up",
        deltaLabel: `${c.totalSessionsLogged.toLocaleString("th-TH")} ครั้งซ้อม`,
        comparisonLabel: c.comparisonLabel,
        tone: "navy",
        icon: "users",
        tooltipText: "จำนวนนักกีฬาที่ลงทะเบียนซ้อมและยอดเช็กชื่อสะสมในช่วงเวลา",
      },
      {
        id: "coach-kpi-attendance",
        label: "อัตราเข้าซ้อมเฉลี่ย",
        value: `${c.attendanceRate}%`,
        trend: "up",
        deltaLabel: c.attendanceDelta,
        comparisonLabel: c.comparisonLabel,
        tone: "brand",
        icon: "activity",
        tooltipText: "สัดส่วนการเข้าซ้อมจริงเทียบกับตารางฝึกซ้อมที่กำหนด",
      },
      {
        id: "coach-kpi-eval",
        label: "ความคืบหน้าการประเมิน",
        value: `${evalPercent}%`,
        unit: `(${c.evaluatedCount}/${c.athleteCount} คน)`,
        trend: "up",
        deltaLabel: `รอ ${c.athleteCount - c.evaluatedCount} คน`,
        comparisonLabel: "รอบคัดตัวปัจจุบัน",
        tone: "warning",
        icon: "target",
        tooltipText: "จำนวนนักกีฬาที่บันทึกคะแนนสมรรถภาพและคัดตัวครบแล้ว",
      },
      {
        id: "coach-kpi-consent",
        label: "ความยินยอมผู้ปกครอง",
        value: `${consentPercent}%`,
        unit: `(${c.consentCount}/${c.athleteCount} คน)`,
        trend: pendingConsentCount > 0 ? "flat" : "up",
        deltaLabel:
          pendingConsentCount > 0
            ? `รอ ${pendingConsentCount} ฉบับ`
            : "ครบถ้วน",
        comparisonLabel: "เอกสารรับรองเข้าร่วมคัดตัว",
        tone: "success",
        icon: "shield-check",
        tooltipText: "สัดส่วนนักกีฬาที่ส่งเอกสารยินยอมผู้ปกครองเรียบร้อยแล้ว",
      },
    ],
    attendanceTrend: {
      title: "แนวโน้มการเข้าซ้อมเทียบเป้าหมาย",
      subtitle: "ติดตามความสม่ำเสมอของทีมเทียบเกณฑ์มาตรฐาน 85%",
      href: "/coach/training",
      valueUnit: "%",
      series: [
        {
          key: "actual",
          label: "เข้าซ้อมจริง (%)",
          color: "#2563EB",
          defaultVisible: true,
        },
        {
          key: "target",
          label: "เป้าหมายทีม (%)",
          color: "#E5C100",
          defaultVisible: true,
        },
      ],
      data: c.trendData,
    },
    readinessGauge: {
      title: "ดัชนีความพร้อมของทีม",
      subtitle: "คำนวณจากความสม่ำเสมอ สมรรถภาพ และความทุ่มเท",
      href: "/coach/evaluations",
      score: c.readinessScore,
      maxScore: 100,
      scoreLabel: `${c.readinessScore}`,
      caption: "ดัชนีความพร้อมทีมรวม",
      tone: "brand",
      subMetrics: [
        {
          id: "sub-fitness",
          label: "ความฟิตเฉลี่ย",
          value: c.avgFitness,
          maxValue: 10,
          formattedValue: `${c.avgFitness.toFixed(1)} / 10`,
          tone: "brand",
        },
        {
          id: "sub-dedication",
          label: "ความทุ่มเทเฉลี่ย",
          value: c.avgDedication,
          maxValue: 10,
          formattedValue: `${c.avgDedication.toFixed(1)} / 10`,
          tone: "success",
        },
      ],
      footnote:
        pendingConsentCount > 0
          ? `ยังรอเอกสารความยินยอมผู้ปกครอง ${pendingConsentCount} คน ก่อนสรุปผลคัดตัว`
          : "เอกสารความยินยอมผู้ปกครองครบถ้วน พร้อมส่งรายชื่อคัดตัว",
    },
    squadComparison: {
      title: "เปรียบเทียบการเข้าซ้อมรายกลุ่ม",
      subtitle: "อัตราการเข้าร่วมฝึกซ้อมแยกตามรุ่นและชนิดกีฬา",
      href: "/coach/athletes",
      valueUnit: "%",
      items: [
        {
          id: "squad-volley-u16",
          label: "วอลเลย์บอล U-16",
          value: c.squadRates[0],
          formattedValue: `${c.squadRates[0]}%`,
          maxValue: 100,
          highlighted: true,
          deltaBadge: c.topSquadDelta,
          icon: "award",
          detailText:
            "เข้าซ้อมสม่ำเสมอสูงสุด คะแนนความฟิตและความทุ่มเทเฉลี่ยเกิน 9.0",
        },
        {
          id: "squad-futsal-u18",
          label: "ฟุตซอล U-18",
          value: c.squadRates[1],
          formattedValue: `${c.squadRates[1]}%`,
          maxValue: 100,
          icon: "target",
          detailText: "มีนักกีฬาที่ยังรอประเมินคัดตัวอีก 2 คนในสัปดาห์นี้",
        },
        {
          id: "squad-fitness",
          label: "กรีฑาและฟิตเนส",
          value: c.squadRates[3],
          formattedValue: `${c.squadRates[3]}%`,
          maxValue: 100,
          icon: "activity",
          detailText: "รอบเช้า 06:30 น. ทำสถิติสม่ำเสมอดี",
        },
        {
          id: "squad-badminton",
          label: "แบดมินตันเยาวชน",
          value: c.squadRates[4],
          formattedValue: `${c.squadRates[4]}%`,
          maxValue: 100,
          icon: "users",
          detailText: "พัฒนาทักษะเฉพาะทางต่อเนื่อง รอทดสอบความคล่องตัวรอบถัดไป",
        },
        {
          id: "squad-futsal-open",
          label: "ฟุตซอลรุ่นทั่วไป",
          value: c.squadRates[2],
          formattedValue: `${c.squadRates[2]}%`,
          maxValue: 100,
          icon: "calendar-clock",
          detailText:
            "มีสมาชิกติดภารกิจงานประจำช่วงเย็น ควรจัดรอบเสริมวันเสาร์",
        },
      ],
    },
    insightTable: {
      title: "สรุปรายกลุ่มฝึกซ้อมและนักกีฬา",
      subtitle: "ติดตามคะแนนความฟิตและความคืบหน้าคัดตัวแต่ละกลุ่ม",
      href: "/coach/evaluations",
      searchPlaceholder: "ค้นหาชื่อกลุ่มหรือชนิดกีฬา...",
      columns: [
        {
          key: "attendance",
          label: "เข้าซ้อม",
          align: "right",
          sortable: true,
        },
        {
          key: "fitness",
          label: "ความฟิต",
          align: "right",
          sortable: true,
          hideOnMobile: true,
        },
        {
          key: "evalProgress",
          label: "ประเมินแล้ว",
          align: "right",
          sortable: true,
        },
      ],
      rows: [
        {
          id: "coach-row-futsal-open",
          title: "ฟุตซอลรุ่นทั่วไป",
          categoryLabel: "ต้องติดตาม",
          categoryTone: "warning",
          categoryIcon: "calendar-clock",
          cells: {
            attendance: `${c.squadRates[2]}%`,
            fitness: "7.9 / 10",
            evalProgress: "71%",
          },
          sortValues: {
            attendance: c.squadRates[2],
            fitness: 7.9,
            evalProgress: 71,
          },
          sparkline: [84, 82, 80, 78, 76, c.squadRates[2]],
          sparklineTone: "warning",
          insightText:
            "อัตราเข้าซ้อมต่ำกว่าเกณฑ์ทีม 85% หลังย้ายเวลาซ้อมเย็น แนะนำนัดเช็กชื่อและประเมินความฟิตเพิ่มเติมวันเสาร์",
          insightTone: "warning",
          detailHref: "/coach/training",
          detailLinkLabel: "เปิดบันทึกการซ้อม",
          defaultExpanded: true,
        },
        {
          id: "coach-row-volley-u16",
          title: "วอลเลย์บอล U-16",
          categoryLabel: "พร้อมคัดตัว",
          categoryTone: "success",
          categoryIcon: "award",
          cells: {
            attendance: `${c.squadRates[0]}%`,
            fitness: "9.0 / 10",
            evalProgress: "92%",
          },
          sortValues: {
            attendance: c.squadRates[0],
            fitness: 9.0,
            evalProgress: 92,
          },
          sparkline: [88, 90, 91, 92, 93, c.squadRates[0]],
          sparklineTone: "success",
          insightText:
            "ผลงานเด่นที่สุดในรอบนี้ เหลือเพียงตรวจเอกสารความยินยอมผู้ปกครองของ พิมพ์ชนก แก้วมณี",
          insightTone: "brand",
          detailHref: "/coach/athletes",
          detailLinkLabel: "ตรวจเอกสารนักกีฬา",
        },
        {
          id: "coach-row-futsal-u18",
          title: "ฟุตซอล U-18",
          categoryLabel: "กำลังประเมิน",
          categoryTone: "brand",
          categoryIcon: "target",
          cells: {
            attendance: `${c.squadRates[1]}%`,
            fitness: "8.7 / 10",
            evalProgress: "83%",
          },
          sortValues: {
            attendance: c.squadRates[1],
            fitness: 8.7,
            evalProgress: 83,
          },
          sparkline: [83, 85, 87, 88, 89, c.squadRates[1]],
          sparklineTone: "brand",
          insightText:
            "เหลือบันทึกผล Radar สมรรถภาพอีก 2 คนก่อนปิดรอบคัดตัวสิ้นเดือน",
          insightTone: "brand",
          detailHref: "/coach/evaluations",
          detailLinkLabel: "กรอกผลประเมิน",
        },
        {
          id: "coach-row-fitness",
          title: "กรีฑาและฟิตเนส",
          categoryLabel: "สม่ำเสมอ",
          categoryTone: "success",
          categoryIcon: "activity",
          cells: {
            attendance: `${c.squadRates[3]}%`,
            fitness: "8.5 / 10",
            evalProgress: "88%",
          },
          sortValues: {
            attendance: c.squadRates[3],
            fitness: 8.5,
            evalProgress: 88,
          },
          sparkline: [80, 82, 83, 84, 85, c.squadRates[3]],
          sparklineTone: "success",
          insightText:
            "ความอึดพื้นฐานดีขึ้นต่อเนื่องจากโปรแกรมฝึกช่วงเช้า",
          insightTone: "success",
          detailHref: "/coach/evaluations",
          detailLinkLabel: "ดูผลทดสอบ",
        },
      ],
    },
    goalTracking: {
      title: "ติดตามเป้าหมายนักกีฬา",
      subtitle: "สถานะความพร้อมและการส่งเอกสารประกอบการคัดตัว",
      href: "/coach/evaluations",
      folders: [
        {
          id: "coach-folder-ontrack",
          label: "ตามเป้า",
          percent: c.folders[0],
          tone: "success",
          countLabel: c.folderCounts[0],
        },
        {
          id: "coach-folder-watch",
          label: "ต้องเฝ้าระวัง",
          percent: c.folders[1],
          tone: "warning",
          countLabel: c.folderCounts[1],
        },
        {
          id: "coach-folder-delayed",
          label: "ล่าช้า",
          percent: c.folders[2],
          tone: "danger",
          countLabel: c.folderCounts[2],
        },
      ],
      targets: [
        {
          id: "coach-target-eval",
          title: "นักกีฬาประเมินคัดตัวครบตามกำหนด",
          currentLabel: `ประเมินแล้ว ${c.evaluatedCount} คน`,
          targetLabel: `ทั้งหมด ${c.athleteCount} คน`,
          percent: evalPercent,
          tone: "brand",
          icon: "target",
        },
        {
          id: "coach-target-consent",
          title: "เอกสารความยินยอมผู้ปกครองสมบูรณ์",
          currentLabel: `ยืนยันแล้ว ${c.consentCount} ฉบับ`,
          targetLabel: `ทั้งหมด ${c.athleteCount} ฉบับ`,
          percent: consentPercent,
          tone: "success",
          icon: "shield-check",
        },
      ],
    },
  };
}

export function getMockDashboardBundleByRole(
  role: DashboardRole
): RoleDashboardBundle {
  const dateLabel = formatThaiTodayLabel();

  switch (role) {
    case "admin":
      return {
        role: "admin",
        defaultRange: "30d",
        timeRangeOptions: DASHBOARD_TIME_RANGE_OPTIONS,
        byRange: {
          "7d": buildAdminRangeData("7d", dateLabel),
          "30d": buildAdminRangeData("30d", dateLabel),
          quarter: buildAdminRangeData("quarter", dateLabel),
        },
      };
    case "staff":
      return {
        role: "staff",
        defaultRange: "30d",
        timeRangeOptions: DASHBOARD_TIME_RANGE_OPTIONS,
        byRange: {
          "7d": buildStaffRangeData("7d", dateLabel),
          "30d": buildStaffRangeData("30d", dateLabel),
          quarter: buildStaffRangeData("quarter", dateLabel),
        },
      };
    case "coach":
      return {
        role: "coach",
        defaultRange: "30d",
        timeRangeOptions: DASHBOARD_TIME_RANGE_OPTIONS,
        byRange: {
          "7d": buildCoachRangeData("7d", dateLabel),
          "30d": buildCoachRangeData("30d", dateLabel),
          quarter: buildCoachRangeData("quarter", dateLabel),
        },
      };
  }
}
