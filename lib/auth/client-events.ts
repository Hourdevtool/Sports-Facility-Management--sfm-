export const AUTH_CHANGED_EVENT = "sfm:auth-changed";

export function notifyAuthChanged(): void {
  // แจ้งเตือนคอมโพเนนต์ฝั่ง client ว่าสถานะการเข้าสู่ระบบมีการเปลี่ยนแปลง
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  }
}
