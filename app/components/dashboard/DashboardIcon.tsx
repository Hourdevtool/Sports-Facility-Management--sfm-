import {
  Activity,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Layers,
  Megaphone,
  QrCode,
  Settings,
  ShieldCheck,
  Target,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import type { DashboardIconKey } from "@/types/dashboard";

const DASHBOARD_ICON_MAP: Readonly<Record<DashboardIconKey, LucideIcon>> = {
  wallet: Wallet,
  building: Building2,
  "clipboard-check": ClipboardCheck,
  megaphone: Megaphone,
  "qr-code": QrCode,
  wrench: Wrench,
  "calendar-clock": CalendarClock,
  "file-text": FileText,
  users: Users,
  activity: Activity,
  target: Target,
  "shield-check": ShieldCheck,
  "user-check": UserCheck,
  settings: Settings,
  "trending-up": TrendingUp,
  award: Award,
  clock: Clock,
  "check-circle": CheckCircle2,
  layers: Layers,
};

export interface DashboardIconProps {
  readonly name: DashboardIconKey;
  readonly className?: string;
}

export function DashboardIcon({ name, className }: DashboardIconProps) {
  // แสดงไอคอน lucide-react ตามคีย์ที่กำหนดในข้อมูล Dashboard
  const Icon = DASHBOARD_ICON_MAP[name];
  return <Icon className={className} aria-hidden="true" />;
}
