"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, Italic, List, ListOrdered, Underline } from "lucide-react";

import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  readonly id?: string;
  readonly value: string;
  readonly onChange: (htmlValue: string, plainText: string) => void;
  readonly onSubmitShortcut?: () => void;
  readonly placeholder?: string;
  readonly maxLength?: number;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly editorRef?: React.RefObject<HTMLDivElement | null>;
}

interface ToolbarAction {
  readonly command: string;
  readonly label: string;
  readonly icon: typeof Bold;
}

const TOOLBAR_ACTIONS: readonly ToolbarAction[] = [
  { command: "bold", label: "ตัวหนา", icon: Bold },
  { command: "italic", label: "ตัวเอียง", icon: Italic },
  { command: "underline", label: "ขีดเส้นใต้", icon: Underline },
  { command: "insertUnorderedList", label: "รายการแบบจุด", icon: List },
  { command: "insertOrderedList", label: "รายการแบบตัวเลข", icon: ListOrdered },
];

export function RichTextEditor({
  id,
  value,
  onChange,
  onSubmitShortcut,
  placeholder = "อธิบายสิ่งที่พบ...",
  maxLength = 500,
  invalid = false,
  describedBy,
  editorRef: externalRef,
}: RichTextEditorProps) {
  // กล่องแก้ไขข้อความแบบจัดรูปแบบได้ (ตัวหนา เอียง ขีดเส้นใต้ และรายการ)
  const internalRef = useRef<HTMLDivElement>(null);
  const editorRef = externalRef ?? internalRef;
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({});
  const [isEmpty, setIsEmpty] = useState(true);

  useEffect(() => {
    // ล้างเนื้อหาในกล่องแก้ไขเมื่อค่า value ถูกรีเซ็ตเป็นค่าว่างจากภายนอก
    const el = editorRef.current;
    if (!el) return;
    if (value === "" && el.innerHTML !== "") {
      el.innerHTML = "";
      setIsEmpty(true);
      setActiveFormats({});
    }
  }, [value, editorRef]);

  const syncActiveFormats = () => {
    // อัปเดตสถานะปุ่มแถบเครื่องมือให้ตรงกับรูปแบบข้อความ ณ ตำแหน่งเคอร์เซอร์
    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      insertUnorderedList: document.queryCommandState("insertUnorderedList"),
      insertOrderedList: document.queryCommandState("insertOrderedList"),
    });
  };

  const handleInput = () => {
    // จำกัดความยาวข้อความ ตรวจสอบค่าว่าง และส่งค่า HTML/ข้อความธรรมดากลับ
    const el = editorRef.current;
    if (!el) return;
    const plainText = el.innerText.replace(/\n$/, "");
    if (plainText.length > maxLength) {
      el.innerText = plainText.slice(0, maxLength);
    }
    const nextPlain = el.innerText.replace(/\n$/, "");
    setIsEmpty(nextPlain.trim().length === 0);
    onChange(el.innerHTML, nextPlain);
    syncActiveFormats();
  };

  const applyCommand = (command: string) => {
    // สั่งจัดรูปแบบข้อความด้วย execCommand แล้วอัปเดตค่าล่าสุด
    editorRef.current?.focus();
    document.execCommand(command, false);
    handleInput();
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border bg-slate-50/80 transition-colors focus-within:bg-white focus-within:ring-2",
        invalid
          ? "border-red-300 focus-within:border-red-500 focus-within:ring-red-500/20"
          : "border-slate-200/80 focus-within:border-brand-blue focus-within:ring-brand-blue/20"
      )}
    >
      <div
        role="toolbar"
        aria-label="เครื่องมือจัดรูปแบบข้อความ"
        className="flex flex-wrap items-center gap-1 border-b border-slate-200/70 bg-white/80 px-2.5 py-1.5"
      >
        {TOOLBAR_ACTIONS.map(({ command, label, icon: Icon }) => {
          // สร้างปุ่มแถบเครื่องมือจัดรูปแบบแต่ละคำสั่ง
          const isActive = Boolean(activeFormats[command]);
          return (
            <button
              key={command}
              type="button"
              onMouseDown={(event) => {
                // ป้องกันการเสียโฟกัสจากกล่องข้อความแล้วสั่งจัดรูปแบบทันที
                event.preventDefault();
                applyCommand(command);
              }}
              aria-label={label}
              aria-pressed={isActive}
              title={label}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors",
                isActive
                  ? "bg-brand-blue/15 text-brand-blue"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="relative">
        {isEmpty ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3.5 left-4 font-secondary text-sm text-slate-400"
          >
            {placeholder}
          </span>
        ) : null}
        <div
          ref={editorRef}
          id={id}
          role="textbox"
          aria-multiline="true"
          aria-required="true"
          aria-invalid={invalid}
          aria-describedby={describedBy}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onKeyUp={syncActiveFormats}
          onMouseUp={syncActiveFormats}
          onKeyDown={(event) => {
            // รองรับคีย์ลัด Ctrl+Enter หรือ Cmd+Enter เพื่อส่งฟอร์ม
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              onSubmitShortcut?.();
            }
          }}
          className="min-h-[120px] w-full px-4 py-3.5 font-secondary text-sm text-slate-900 focus:outline-none [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>
    </div>
  );
}
