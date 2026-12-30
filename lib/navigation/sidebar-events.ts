export const SIDEBAR_BADGES_CHANGED_EVENT = "sfm:sidebar-badges-changed";

export function notifySidebarBadgesChanged(): void {
  // แจ้งเตือน DashboardShell ให้ดึงจำนวนรายการแจ้งเตือนบนแถบเมนูด้านข้างใหม่ทันที
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SIDEBAR_BADGES_CHANGED_EVENT));
}
