import { toast } from "sonner";

export type NotifyToastOptions = {
  readonly description?: string;
  readonly duration?: number;
  readonly id?: string | number;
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
  const current = confirmQueue[0] ?? null;
  confirmListeners.forEach((listener) => listener(current));
}

export function subscribeConfirmQueue(listener: ConfirmListener): () => void {
  confirmListeners.add(listener);
  listener(confirmQueue[0] ?? null);
  return () => {
    confirmListeners.delete(listener);
  };
}

export function settleConfirmRequest(id: number, confirmed: boolean): void {
  const index = confirmQueue.findIndex((item) => item.id === id);
  if (index === -1) return;
  const [removed] = confirmQueue.splice(index, 1);
  if (removed) {
    removed.resolve(confirmed);
  }
  emitCurrentConfirm();
}

function enqueueConfirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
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
    return toast.success(title, {
      description: options?.description,
      duration: options?.duration ?? 3800,
      id: options?.id,
    });
  },

  error(title: string, options?: NotifyToastOptions): string | number {
    return toast.error(title, {
      description: options?.description,
      duration: options?.duration ?? 5000,
      id: options?.id,
    });
  },

  warning(title: string, options?: NotifyToastOptions): string | number {
    return toast.warning(title, {
      description: options?.description,
      duration: options?.duration ?? 4500,
      id: options?.id,
    });
  },

  info(title: string, options?: NotifyToastOptions): string | number {
    return toast.info(title, {
      description: options?.description,
      duration: options?.duration ?? 4000,
      id: options?.id,
    });
  },

  confirm(options: ConfirmOptions): Promise<boolean> {
    return enqueueConfirm(options);
  },

  dismiss(id?: string | number): void {
    toast.dismiss(id);
  },
};
