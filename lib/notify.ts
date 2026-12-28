import { toast } from "sonner";

export type NotifyToastAction = {
  readonly label: string;
  readonly onClick: () => void;
};

export type NotifyToastOptions = {
  readonly description?: string;
  readonly duration?: number;
  readonly id?: string | number;
  readonly action?: NotifyToastAction;
};

export type ConfirmTone = "primary" | "warning" | "destructive";

export interface ConfirmOptions {
  readonly title: string;
  readonly description?: string;
  readonly confirmText?: string;
  readonly cancelText?: string;
  readonly tone?: ConfirmTone;
  readonly onConfirm?: () => void | Promise<void>;
}

export interface PendingConfirmRequest {
  readonly id: number;
  readonly options: ConfirmOptions;
  readonly resolve: (confirmed: boolean) => void;
}

type ConfirmListener = (request: PendingConfirmRequest | null) => void;

let nextConfirmId = 1;
const confirmQueue: PendingConfirmRequest[] = [];
const confirmListeners = new Set<ConfirmListener>();

function emitCurrentConfirm(): void {
  // แจ้งผู้ติดตามทั้งหมดให้รับรู้รายการยืนยันตัวแรกในคิวปัจจุบัน
  const current = confirmQueue[0] ?? null;
  confirmListeners.forEach((listener) => listener(current));
}

export function subscribeConfirmQueue(listener: ConfirmListener): () => void {
  // สมัครรับฟังการเปลี่ยนแปลงคิวกล่องยืนยัน และคืนฟังก์ชันสำหรับยกเลิกการติดตาม
  confirmListeners.add(listener);
  listener(confirmQueue[0] ?? null);
  return () => {
    // ลบ listener ออกจากชุดผู้ติดตามเมื่อเลิกใช้งาน
    confirmListeners.delete(listener);
  };
}

export function settleConfirmRequest(id: number, confirmed: boolean): void {
  // ปิดคำขอยืนยันตาม id ที่ระบุ พร้อมส่งผลลัพธ์กลับและอัปเดตคิวถัดไป
  const index = confirmQueue.findIndex((item) => item.id === id);
  if (index === -1) return;
  const [removed] = confirmQueue.splice(index, 1);
  if (removed) {
    removed.resolve(confirmed);
  }
  emitCurrentConfirm();
}

function enqueueConfirm(options: ConfirmOptions): Promise<boolean> {
  // เพิ่มคำขอยืนยันเข้าคิวและคืน Promise ที่จะจบเมื่อผู้ใช้กดตอบ
  return new Promise<boolean>((resolve) => {
    // สร้างรายการคำขอใหม่แล้วต่อท้ายคิว
    const request: PendingConfirmRequest = {
      id: nextConfirmId++,
      options,
      resolve,
    };
    confirmQueue.push(request);
    emitCurrentConfirm();
  });
}

export const notify = {
  success(title: string, options?: NotifyToastOptions): string | number {
    // แสดงการแจ้งเตือนแบบสำเร็จ (toast สีเขียว)
    return toast.success(title, {
      description: options?.description,
      duration: options?.duration ?? 3800,
      id: options?.id,
      action: options?.action,
    });
  },

  error(title: string, options?: NotifyToastOptions): string | number {
    // แสดงการแจ้งเตือนข้อผิดพลาด (toast สีแดง)
    return toast.error(title, {
      description: options?.description,
      duration: options?.duration ?? 5000,
      id: options?.id,
    });
  },

  warning(title: string, options?: NotifyToastOptions): string | number {
    // แสดงการแจ้งเตือนคำเตือน (toast สีเหลือง/ส้ม)
    return toast.warning(title, {
      description: options?.description,
      duration: options?.duration ?? 4500,
      id: options?.id,
      action: options?.action,
    });
  },

  info(title: string, options?: NotifyToastOptions): string | number {
    // แสดงการแจ้งเตือนข้อมูลทั่วไป
    return toast.info(title, {
      description: options?.description,
      duration: options?.duration ?? 4000,
      id: options?.id,
      action: options?.action,
    });
  },

  confirm(options: ConfirmOptions): Promise<boolean> {
    // เปิดกล่องโต้ตอบเพื่อขอการยืนยันจากผู้ใช้ผ่านระบบคิว
    return enqueueConfirm(options);
  },

  dismiss(id?: string | number): void {
    // ปิดการแจ้งเตือน toast ตาม id หรือทั้งหมดถ้าไม่ระบุ
    toast.dismiss(id);
  },
};
