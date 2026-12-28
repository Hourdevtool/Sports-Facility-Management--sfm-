interface DocumentWithViewTransition {
  startViewTransition?: (callback: () => void) => {
    finished: Promise<void>;
  };
}

export function runWithViewTransition(update: () => void): void {
  // ใช้ View Transitions API แบบค่อยเป็นค่อยไปเมื่อเบราว์เซอร์รองรับและผู้ใช้ไม่ปิดแอนิเมชัน
  if (typeof window === "undefined" || typeof document === "undefined") {
    update();
    return;
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const doc = document as unknown as DocumentWithViewTransition;

  if (prefersReducedMotion || typeof doc.startViewTransition !== "function") {
    update();
    return;
  }

  try {
    doc.startViewTransition(() => {
      update();
    });
  } catch {
    update();
  }
}
