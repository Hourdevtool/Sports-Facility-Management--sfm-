"use client";

import * as React from "react";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface GuidedSearchQuickFilter {
  readonly id: string;
  readonly label: string;
  readonly active?: boolean;
  readonly onSelect: () => void;
}

export interface GuidedSearchSuggestion {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly meta?: string;
  readonly badge?: React.ReactNode;
}

export interface GuidedSearchInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly ariaLabel?: string;
  readonly hints?: readonly string[];
  readonly hintsLabel?: string;
  readonly quickFilters?: readonly GuidedSearchQuickFilter[];
  readonly quickFiltersLabel?: string;
  readonly suggestions?: readonly GuidedSearchSuggestion[];
  readonly onSelectSuggestion?: (suggestion: GuidedSearchSuggestion) => void;
  readonly onSubmitQuery?: (query: string) => void;
  readonly inputRef?: React.RefObject<HTMLInputElement | null>;
  readonly trailingAction?: React.ReactNode;
  readonly shortcutHint?: string;
  readonly className?: string;
}

/**
 * Component ค้นหากลางแบบ Guided Search (Linear / Stripe Precision)
 * - ตอนยังไม่พิมพ์: แสดงตัวกรองด่วนและตัวอย่างคำค้นหาที่รองรับ
 * - ตอนพิมพ์: แสดงผลลัพธ์แนะนำแบบทันที รองรับลูกศรขึ้น/ลง + Enter + Escape
 */
export function GuidedSearchInput({
  value,
  onChange,
  placeholder = "ค้นหาข้อมูล...",
  ariaLabel = "ค้นหาข้อมูล",
  hints = [],
  hintsLabel = "คำค้นหาแนะนำ",
  quickFilters = [],
  quickFiltersLabel = "กรองสถานะ",
  suggestions = [],
  onSelectSuggestion,
  onSubmitQuery,
  inputRef: externalInputRef,
  trailingAction,
  shortcutHint,
  className,
}: GuidedSearchInputProps) {
  // ช่องค้นหาอัจฉริยะพร้อมตัวกรองด่วน คำแนะนำ และรายการผลลัพธ์แบบโต้ตอบ
  const [open, setOpen] = React.useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState<number>(-1);
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const internalInputRef = React.useRef<HTMLInputElement | null>(null);
  const inputRef = externalInputRef ?? internalInputRef;
  const inputId = React.useId();
  const popoverId = React.useId();
  const listboxId = React.useId();

  React.useEffect(() => {
    // ปิดกล่องแนะนำเมื่อผู้ใช้คลิกนอกพื้นที่ช่องค้นหา
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      // ตรวจสอบว่าตำแหน่งคลิกอยู่นอก container หรือไม่
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    // ลบตัวดักจับการคลิกเมื่อปิดกล่องหรือถอดคอมโพเนนต์
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const hasQuery = value.trim().length > 0;
  const visibleSuggestions = hasQuery ? suggestions.slice(0, 5) : [];
  const hasPopoverContent =
    hasQuery || hints.length > 0 || quickFilters.length > 0;
  const isSuggestionsOpen = open && hasQuery && visibleSuggestions.length > 0;
  const activeOptionId =
    isSuggestionsOpen &&
      highlightedIndex >= 0 &&
      highlightedIndex < visibleSuggestions.length
      ? `${listboxId}-option-${highlightedIndex}`
      : undefined;

  const handleContainerBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    // ปิดกล่องแนะนำเมื่อโฟกัสย้ายออกไปนอกกรอบช่องค้นหา
    const nextFocused = event.relatedTarget as Node | null;
    if (!containerRef.current?.contains(nextFocused)) {
      setOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // รองรับการนำทางรายการแนะนำด้วยคีย์บอร์ด (Escape, ลูกศรขึ้น/ลง, Enter)
    if (event.key === "Escape") {
      setOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (event.key === "Enter") {
      if (open && visibleSuggestions.length > 0 && highlightedIndex >= 0) {
        event.preventDefault();
        const chosen = visibleSuggestions[highlightedIndex];
        if (chosen) {
          onSelectSuggestion?.(chosen);
          setOpen(false);
          setHighlightedIndex(-1);
        }
        return;
      }

      if (onSubmitQuery) {
        event.preventDefault();
        onSubmitQuery(value);
        setOpen(false);
        setHighlightedIndex(-1);
      }
      return;
    }

    if (!open || visibleSuggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev < visibleSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : visibleSuggestions.length - 1
      );
    }
  };

  return (
    <div
      ref={containerRef}
      onBlur={handleContainerBlur}
      className={cn("relative w-full", className)}
    >
      <label htmlFor={inputId} className="sr-only">
        {ariaLabel}
      </label>

      <div
        className={cn(
          "flex min-h-11 w-full items-center gap-2 rounded-lg border bg-white px-3 transition-[border-color,box-shadow] duration-150 sm:min-h-9",
          open
            ? "border-brand-blue ring-2 ring-brand-blue/15"
            : "border-slate-200/90 hover:border-slate-300"
        )}
      >
        <Search
          className={cn(
            "size-4 shrink-0 transition-colors sm:size-3.5",
            open ? "text-brand-blue" : "text-slate-500"
          )}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open && hasPopoverContent}
          aria-controls={
            open && hasPopoverContent
              ? isSuggestionsOpen
                ? listboxId
                : popoverId
              : undefined
          }
          aria-activedescendant={activeOptionId}
          aria-autocomplete="list"
          value={value}
          // เปิดกล่องแนะนำเมื่อช่องค้นหาได้รับโฟกัส
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            // อัปเดตคำค้นหาและรีเซ็ตตำแหน่งไฮไลต์เมื่อผู้ใช้พิมพ์
            onChange(e.target.value);
            setOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="h-full w-full min-w-0 bg-transparent font-secondary text-sm text-slate-900 caret-brand-blue placeholder:text-slate-600 outline-none"
        />
        {hasQuery ? (
          <button
            type="button"
            onClick={() => {
              // ล้างคำค้นหาและคืนโฟกัสกลับไปที่ช่องพิมพ์
              onChange("");
              setHighlightedIndex(-1);
              inputRef.current?.focus();
            }}
            aria-label="ล้างคำค้นหา"
            className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:size-7"
          >
            <X className="size-4 sm:size-3.5" aria-hidden="true" />
          </button>
        ) : shortcutHint ? (
          <kbd className="hidden shrink-0 items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-primary text-xs font-medium text-slate-600 sm:inline-flex">
            {shortcutHint}
          </kbd>
        ) : null}
        {trailingAction ? (
          <div className="flex shrink-0 items-center">{trailingAction}</div>
        ) : null}
      </div>

      {open && hasPopoverContent ? (
        <div
          id={!isSuggestionsOpen ? popoverId : undefined}
          className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
        >
          {quickFilters.length > 0 ? (
            <div className="border-b border-slate-100 px-3 py-2.5">
              <p className="font-secondary text-xs font-medium text-slate-600">
                {quickFiltersLabel}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {quickFilters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => {
                      // เลือกตัวกรองด่วนแล้วปิดกล่องแนะนำ
                      filter.onSelect();
                      setOpen(false);
                    }}
                    className={cn(
                      "inline-flex min-h-9 cursor-pointer items-center rounded-md border px-3 font-secondary text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-7 sm:px-2.5",
                      filter.active
                        ? "border-brand-blue/30 bg-blue-50/80 text-brand-blue"
                        : "border-slate-200/80 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {!hasQuery && hints.length > 0 ? (
            <div className="px-3 py-2.5">
              <p className="font-secondary text-xs font-medium text-slate-600">
                {hintsLabel}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {hints.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => {
                      // ใส่คำแนะนำที่เลือกลงในช่องค้นหาและโฟกัสต่อ
                      onChange(hint);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex min-h-9 cursor-pointer items-center rounded-md border border-slate-200/80 bg-slate-50/80 px-2.5 font-secondary text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-7 sm:px-2"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {hasQuery ? (
            <div className="py-1">
              {visibleSuggestions.length > 0 ? (
                <>
                  <p className="px-3 py-1 font-secondary text-xs font-medium text-slate-600 tabular-nums">
                    ผลลัพธ์ที่ตรงกัน ({suggestions.length})
                  </p>
                  <div
                    id={listboxId}
                    role="listbox"
                    aria-label="ผลลัพธ์การค้นหาที่แนะนำ"
                  >
                    {visibleSuggestions.map((item, idx) => {
                      const isHighlighted = idx === highlightedIndex;
                      return (
                        <button
                          key={item.id}
                          id={`${listboxId}-option-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isHighlighted}
                          // ไฮไลต์รายการเมื่อเลื่อนเมาส์มาวาง
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          onClick={() => {
                            // เลือกรายการแนะนำแล้วปิดกล่อง
                            onSelectSuggestion?.(item);
                            setOpen(false);
                            setHighlightedIndex(-1);
                          }}
                          className={cn(
                            "flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left transition-colors",
                            isHighlighted
                              ? "bg-slate-100/80"
                              : "hover:bg-slate-50"
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-secondary text-sm font-medium text-slate-900">
                              {item.title}
                            </p>
                            {item.subtitle || item.meta ? (
                              <p className="truncate font-secondary text-xs text-slate-500 tabular-nums">
                                {[item.subtitle, item.meta]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            ) : null}
                          </div>
                          {item.badge ? (
                            <div className="shrink-0">{item.badge}</div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <p className="px-3 py-4 text-center font-secondary text-xs text-slate-500">
                  ไม่พบรายการที่ตรงกับ &ldquo;{value.trim()}&rdquo;
                </p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
