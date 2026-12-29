import { DashboardAnalyticsWorkspace } from "@/app/components/dashboard/DashboardAnalyticsWorkspace";
import type { RoleDashboardBundle } from "@/types/dashboard";

export interface DashboardWorkspaceProps {
  readonly bundle: RoleDashboardBundle;
  readonly userFullName?: string;
  readonly initialError?: string | null;
}

export function DashboardWorkspace({
  bundle,
  userFullName,
  initialError,
}: DashboardWorkspaceProps) {
  // ตัวประกอบหลักของหน้า Dashboard ส่งต่อชุดข้อมูลหลายช่วงเวลาไปยังส่วนแสดงผลเชิงวิเคราะห์
  return (
    <DashboardAnalyticsWorkspace
      bundle={bundle}
      userFullName={userFullName}
      initialError={initialError}
    />
  );
}
