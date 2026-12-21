export interface LocalDraftStoreOptions<T> {
  readonly storageKey: string;
  readonly eventName: string;
  readonly parse: (rawParsed: unknown) => T | null;
}

export interface LocalDraftStore<T> {
  readonly storageKey: string;
  readonly subscribe: (callback: () => void) => () => void;
  readonly readRaw: () => string | null;
  readonly parseRaw: (raw: string | null) => T | null;
  readonly read: () => T | null;
  readonly write: (draft: T) => boolean;
  readonly clear: () => void;
}

export function createLocalDraftStore<T>(
  options: LocalDraftStoreOptions<T>
): LocalDraftStore<T> {
  const { storageKey, eventName, parse } = options;

  const notifyUpdated = (): void => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new Event(eventName));
  };

  const subscribe = (callback: () => void): (() => void) => {
    if (typeof window === "undefined") return () => {};
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey) {
        callback();
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener(eventName, callback);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(eventName, callback);
    };
  };

  const readRaw = (): string | null => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };

  const parseRaw = (raw: string | null): T | null => {
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return parse(parsed);
    } catch {
      return null;
    }
  };

  const read = (): T | null => {
    return parseRaw(readRaw());
  };

  const write = (draft: T): boolean => {
    if (typeof window === "undefined") return false;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
      notifyUpdated();
      return true;
    } catch {
      return false;
    }
  };

  const clear = (): void => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(storageKey);
      notifyUpdated();
    } catch {
      // ignore storage quota / privacy mode errors
    }
  };

  return {
    storageKey,
    subscribe,
    readRaw,
    parseRaw,
    read,
    write,
    clear,
  };
}

export function formatDraftTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
