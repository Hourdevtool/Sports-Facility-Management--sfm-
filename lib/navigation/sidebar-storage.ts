const SIDEBAR_COLLAPSED_STORAGE_KEY = "sfm:sidebar-collapsed";
const SIDEBAR_COLLAPSED_EVENT = "sfm:sidebar-collapsed-change";

export function readSidebarCollapsed(): boolean {
  // อ่านสถานะการย่อแถบเมนูด้านข้างจาก localStorage อย่างปลอดภัยบนฝั่งเบราว์เซอร์
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSidebarCollapsed(collapsed: boolean): void {
  // บันทึกสถานะการย่อแถบเมนูด้านข้างลง localStorage และแจ้งผู้ติดตามให้ซิงก์ทันที
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SIDEBAR_COLLAPSED_STORAGE_KEY,
      collapsed ? "1" : "0"
    );
    window.dispatchEvent(new Event(SIDEBAR_COLLAPSED_EVENT));
  } catch {
    // ข้ามข้อผิดพลาดกรณีเบราว์เซอร์จำกัดสิทธิ์การจัดเก็บข้อมูล
  }
}

export function subscribeSidebarCollapsed(
  onStoreChange: () => void
): () => void {
  // สมัครรับฟังการเปลี่ยนแปลงสถานะแถบเมนูทั้งในแท็บปัจจุบันและข้ามแท็บ
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SIDEBAR_COLLAPSED_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener(SIDEBAR_COLLAPSED_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SIDEBAR_COLLAPSED_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}
