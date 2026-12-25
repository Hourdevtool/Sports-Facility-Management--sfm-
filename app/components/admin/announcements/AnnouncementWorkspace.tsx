"use client";

import * as React from "react";
import {
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Megaphone,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
  Trophy,
  Wrench,
  X,
} from "lucide-react";

import { AnnouncementComposerSheet } from "@/app/components/admin/announcements/AnnouncementComposerSheet";
import { AnnouncementFeedCard } from "@/app/components/admin/announcements/AnnouncementFeedCard";
import { STARTER_TEMPLATES } from "@/app/components/admin/announcements/announcementTemplates";
import { AnnouncementLightbox } from "@/app/components/admin/announcements/AnnouncementLightbox";
import { Button } from "@/app/components/ui/Button";
import { Skeleton } from "@/app/components/ui/skeleton";
import {
  clearAnnouncementDraft,
  formatDraftTime,
  parseAnnouncementDraftRaw,
  readAnnouncementDraftRaw,
  subscribeAnnouncementDraft,
} from "@/lib/announcements/draft";
import { requestJson } from "@/lib/api-client";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  AnnouncementAttachmentDTO,
  AnnouncementItemDTO,
  AnnouncementMediaFilter,
  AnnouncementStarterTemplate,
} from "@/types/announcement";

const FILTER_OPTIONS: readonly {
  readonly value: AnnouncementMediaFilter;
  readonly label: string;
}[] = [
  { value: "all", label: "ทั้งหมด" },
  { value: "images", label: "มีรูปภาพ" },
  { value: "documents", label: "เอกสาร PDF" },
];

function renderTemplateIcon(icon: AnnouncementStarterTemplate["icon"]) {
  // คืนค่าไอคอน lucide-react สำหรับแต่ละแม่แบบประกาศ
  if (icon === "maintenance") {
    return <Wrench className="size-4 shrink-0" aria-hidden="true" />;
  }
  if (icon === "activity") {
    return <Trophy className="size-4 shrink-0" aria-hidden="true" />;
  }
  return <Clock className="size-4 shrink-0" aria-hidden="true" />;
}

export interface AnnouncementWorkspaceProps {
  readonly initialAnnouncements: readonly AnnouncementItemDTO[];
  readonly initialError?: string | null;
}

export function AnnouncementWorkspace({
  initialAnnouncements,
  initialError = null,
}: AnnouncementWorkspaceProps) {
  // พื้นที่ทำงานหลักสำหรับดู ค้นหา สร้าง แก้ไข และลบประกาศประชาสัมพันธ์
  const [announcements, setAnnouncements] =
    React.useState<readonly AnnouncementItemDTO[]>(initialAnnouncements);
  const [loadError, setLoadError] = React.useState<string | null>(initialError);
  const [retrying, setRetrying] = React.useState<boolean>(false);
  const [deletingPostId, setDeletingPostId] = React.useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [mediaFilter, setMediaFilter] =
    React.useState<AnnouncementMediaFilter>("all");

  const [composerOpen, setComposerOpen] = React.useState<boolean>(false);
  const [editingPost, setEditingPost] =
    React.useState<AnnouncementItemDTO | null>(null);
  const [selectedTemplateHtml, setSelectedTemplateHtml] = React.useState<
    string | null
  >(null);
  const [submitting, setSubmitting] = React.useState<boolean>(false);

  const rawDraft = React.useSyncExternalStore(
    subscribeAnnouncementDraft,
    readAnnouncementDraftRaw,
    () => null
  );
  const savedDraft = React.useMemo(
    () => parseAnnouncementDraftRaw(rawDraft),
    [rawDraft]
  );

  const [lightboxState, setLightboxState] = React.useState<{
    readonly images: readonly AnnouncementAttachmentDTO[];
    readonly index: number;
  } | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    // กดปุ่ม / เพื่อโฟกัสช่องค้นหาประกาศอย่างรวดเร็วเมื่อไม่ได้พิมพ์อยู่ในช่องกรอกอื่น
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      ) {
        return;
      }
      if (composerOpen || lightboxState !== null) return;

      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable)
      ) {
        return;
      }

      if (searchInputRef.current) {
        event.preventDefault();
        searchInputRef.current.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [composerOpen, lightboxState]);

  const filteredAnnouncements = React.useMemo(() => {
    // กรองรายการประกาศตามประเภทไฟล์แนบและคำค้นหา
    const query = searchQuery.trim().toLowerCase();

    return announcements.filter((item) => {
      if (mediaFilter === "images") {
        const hasImages = item.attachments.some((att) => att.kind === "image");
        if (!hasImages) return false;
      } else if (mediaFilter === "documents") {
        const hasDocs = item.attachments.some((att) => att.kind === "pdf");
        if (!hasDocs) return false;
      }

      if (!query) return true;
      const inText = item.plainText.toLowerCase().includes(query);
      const inAuthor = item.author.fullName.toLowerCase().includes(query);
      const inFiles = item.attachments.some((att) =>
        att.fileName.toLowerCase().includes(query)
      );
      return inText || inAuthor || inFiles;
    });
  }, [announcements, searchQuery, mediaFilter]);

  const handleRetryLoad = async () => {
    // โหลดรายการประกาศใหม่เมื่อโหลดครั้งแรกไม่สำเร็จ
    if (retrying) return;
    setRetrying(true);
    try {
      const res = await requestJson<readonly AnnouncementItemDTO[]>(
        "/api/admin/announcements",
        "GET"
      );
      if (!res.ok) {
        setLoadError(res.message);
        return;
      }
      setAnnouncements(res.data);
      setLoadError(null);
    } finally {
      setRetrying(false);
    }
  };

  const handleOpenCreate = () => {
    // เปิดลิ้นชักสำหรับสร้างประกาศใหม่
    setEditingPost(null);
    setSelectedTemplateHtml(null);
    setComposerOpen(true);
  };

  const handleOpenTemplate = (templateHtml: string) => {
    // เปิดลิ้นชักสร้างประกาศใหม่พร้อมข้อความเริ่มต้นจากแม่แบบที่เลือก
    setEditingPost(null);
    setSelectedTemplateHtml(templateHtml);
    setComposerOpen(true);
  };

  const handleOpenEdit = (post: AnnouncementItemDTO) => {
    // เปิดลิ้นชักสำหรับแก้ไขประกาศที่เลือก
    setEditingPost(post);
    setSelectedTemplateHtml(null);
    setComposerOpen(true);
  };

  const handleCloseComposer = () => {
    // ปิดลิ้นชักเขียนประกาศและล้างโพสต์ที่กำลังแก้ไขหรือแม่แบบที่เลือก
    setComposerOpen(false);
    setEditingPost(null);
    setSelectedTemplateHtml(null);
  };

  const handleDiscardDraftBanner = async () => {
    // ถามยืนยันก่อนล้างฉบับร่างที่บันทึกค้างไว้จากแบนเนอร์แจ้งเตือน
    const confirmed = await notify.confirm({
      title: "ล้างฉบับร่างที่บันทึกไว้?",
      description: "เนื้อหาและรายการไฟล์ในฉบับร่างนี้จะถูกลบออกจากเครื่อง",
      confirmText: "ล้างฉบับร่าง",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });

    if (!confirmed) return;

    clearAnnouncementDraft();
    notify.info("ล้างฉบับร่างที่บันทึกไว้แล้ว");
  };

  const handleSubmitAnnouncement = async (payload: {
    readonly descriptionHtml: string;
    readonly filePaths: readonly string[];
  }): Promise<boolean> => {
    // ส่งข้อมูลสร้างหรือแก้ไขประกาศไปยัง API และอัปเดตฟีดประกาศ
    setSubmitting(true);
    try {
      if (editingPost) {
        const res = await requestJson<AnnouncementItemDTO>(
          `/api/admin/announcements/${editingPost.id}`,
          "PATCH",
          payload
        );
        if (!res.ok) {
          notify.error("บันทึกการแก้ไขไม่สำเร็จ", { description: res.message });
          return false;
        }

        setAnnouncements((prev) =>
          prev.map((item) => (item.id === res.data.id ? res.data : item))
        );
        notify.success("อัปเดตประกาศเรียบร้อยแล้ว");
        setComposerOpen(false);
        setEditingPost(null);
        setSelectedTemplateHtml(null);
        return true;
      }

      const res = await requestJson<AnnouncementItemDTO>(
        "/api/admin/announcements",
        "POST",
        payload
      );
      if (!res.ok) {
        notify.error("เผยแพร่ประกาศไม่สำเร็จ", { description: res.message });
        return false;
      }

      setAnnouncements((prev) => [res.data, ...prev]);
      notify.success("เผยแพร่ประกาศเรียบร้อยแล้ว");
      setComposerOpen(false);
      setSelectedTemplateHtml(null);
      return true;
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAnnouncement = async (post: AnnouncementItemDTO) => {
    // ถามยืนยันและลบประกาศออกจากระบบ
    if (deletingPostId) return;
    const previewSnippet =
      post.plainText.length > 60
        ? `${post.plainText.slice(0, 60)}...`
        : post.plainText || "ประกาศพร้อมไฟล์แนบ";

    const confirmed = await notify.confirm({
      title: "ยืนยันการลบประกาศนี้?",
      description: `"${previewSnippet}" และไฟล์แนบทั้งหมดจะถูกลบออกจากระบบอย่างถาวร`,
      confirmText: "ลบประกาศ",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });

    if (!confirmed) return;

    setDeletingPostId(post.id);
    try {
      const res = await requestJson<{ readonly id: string }>(
        `/api/admin/announcements/${post.id}`,
        "DELETE"
      );

      if (!res.ok) {
        notify.error("ลบประกาศไม่สำเร็จ", { description: res.message });
        return;
      }

      setAnnouncements((prev) => prev.filter((item) => item.id !== post.id));
      notify.success("ลบประกาศเรียบร้อยแล้ว");
    } finally {
      setDeletingPostId(null);
    }
  };

  const hasAnnouncements = announcements.length > 0;
  const hasLoadError = loadError !== null;
  const showLoadError = hasLoadError && !hasAnnouncements;
  const hasActiveFilters =
    searchQuery.trim().length > 0 || mediaFilter !== "all";

  return (
    <main className="min-h-dvh w-full flex-1 bg-white px-5 py-6 sm:px-6 lg:px-8">
      <div className="w-full">
        {/* Top Page Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="min-w-0">
            <h1 className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              ประชาสัมพันธ์
            </h1>
            <p
              aria-live="polite"
              aria-atomic="true"
              className="mt-1 font-secondary text-sm text-slate-500"
            >
              {showLoadError ? (
                <>ข่าวสารและประกาศสำหรับประชาชน</>
              ) : hasAnnouncements && hasActiveFilters ? (
                <>
                  แสดง{" "}
                  <span className="font-medium text-slate-900 tabular-nums">
                    {filteredAnnouncements.length.toLocaleString("th-TH")}
                  </span>{" "}
                  จาก{" "}
                  <span className="tabular-nums">
                    {announcements.length.toLocaleString("th-TH")}
                  </span>{" "}
                  ประกาศ
                </>
              ) : (
                <>
                  ข่าวสารและประกาศสำหรับประชาชน ·{" "}
                  <span className="tabular-nums">
                    {announcements.length.toLocaleString("th-TH")}
                  </span>{" "}
                  ประกาศ
                </>
              )}
            </p>
          </div>

          {hasAnnouncements ? (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <a
                href="/news"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3.5 font-secondary text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
              >
                <ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                <span>ดูหน้าข่าวสารประชาชน</span>
              </a>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={handleOpenCreate}
                className="flex-1 sm:flex-none"
              >
                <Plus className="size-4" aria-hidden="true" />
                <span>สร้างประกาศ</span>
              </Button>
            </div>
          ) : null}
        </header>

        <div className="pt-6">
          {/* Canva-style LocalStorage Draft Resume Banner */}
          {savedDraft ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-300 bg-gold-50 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold-200/80 text-gold-900">
                  <PenLine className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-primary text-sm font-semibold text-gold-900">
                    มีฉบับร่างที่บันทึกอัตโนมัติไว้
                  </p>
                  <p className="truncate font-secondary text-xs text-gold-800">
                    บันทึกล่าสุด {formatDraftTime(savedDraft.savedAt)} น.
                    {savedDraft.attachments.length > 0
                      ? ` · แนบแล้ว ${savedDraft.attachments.length} ไฟล์`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="gold"
                  size="sm"
                  onClick={handleOpenCreate}
                >
                  เขียนต่อ
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    void handleDiscardDraftBanner();
                  }}
                  aria-label="ล้างฉบับร่างที่บันทึกไว้"
                  className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-gold-800 transition-colors hover:bg-gold-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}

          {/* Inline Quick Composer Bar (FB/IG style, full-width when posts exist) */}
          {!hasLoadError && hasAnnouncements ? (
            <section
              aria-label="เริ่มเขียนประกาศอย่างรวดเร็ว"
              className="mb-5 rounded-[20px] border border-slate-200/90 bg-white p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-button-primary/10 text-button-primary"
                >
                  <Megaphone className="size-5" />
                </div>
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="min-h-11 flex-1 cursor-pointer rounded-full border border-slate-200/80 bg-slate-50 px-4 text-left font-secondary text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  เริ่มเขียนประกาศ ปิดปรับปรุงสนาม หรือกิจกรรมให้ชุมชน...
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-secondary text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <ImageIcon
                    className="size-4 text-brand-blue"
                    aria-hidden="true"
                  />
                  <span>เพิ่มรูปภาพ</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-secondary text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <FileText
                    className="size-4 text-navy-surface"
                    aria-hidden="true"
                  />
                  <span>แนบเอกสาร PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenTemplate(STARTER_TEMPLATES[0].html)}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-secondary text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  <Wrench
                    className="size-4 text-gold-700"
                    aria-hidden="true"
                  />
                  <span>ปิดปรับปรุงสนาม</span>
                </button>
              </div>
            </section>
          ) : null}

          {/* Minimal Search & Media Filter Bar (shown only when announcements exist) */}
          {hasAnnouncements ? (
            <section
              aria-label="ค้นหาและกรองประกาศ"
              className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="ค้นหาข้อความ ชื่อผู้ประกาศ หรือชื่อไฟล์..."
                  aria-label="ค้นหาประกาศประชาสัมพันธ์"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/85 pr-11 pl-10 font-secondary text-sm text-slate-900 placeholder:text-slate-500 transition-colors focus:border-brand-blue focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-blue/25"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="ล้างคำค้นหา"
                    className="absolute top-1/2 right-0.5 inline-flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center justify-center rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-secondary text-xs font-medium text-slate-400 sm:inline-flex"
                  >
                    /
                  </kbd>
                )}
              </div>

              <div
                role="group"
                aria-label="ตัวกรองประเภทไฟล์แนบ"
                className="flex shrink-0 flex-wrap items-center gap-2"
              >
                {FILTER_OPTIONS.map((opt) => {
                  const active = mediaFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMediaFilter(opt.value)}
                      className={cn(
                        "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 font-secondary text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                        active
                          ? "bg-navy-surface text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                      )}
                    >
                      {opt.value === "images" ? (
                        <ImageIcon className="size-3.5" aria-hidden="true" />
                      ) : opt.value === "documents" ? (
                        <FileText className="size-3.5" aria-hidden="true" />
                      ) : null}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Social-Style Feed Stream */}
          {showLoadError ? (
            <section
              role="alert"
              className="flex flex-col items-center rounded-[20px] border border-red-200 bg-red-50/60 px-5 py-12 text-center"
            >
              <div className="flex size-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                <TriangleAlert className="size-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-primary text-base font-semibold text-slate-900">
                โหลดรายการประกาศไม่สำเร็จ
              </h2>
              <p className="mt-1 max-w-md font-secondary text-sm text-slate-600">
                {loadError}
              </p>
              <Button
                type="button"
                variant="outline"
                size="default"
                disabled={retrying}
                onClick={() => {
                  void handleRetryLoad();
                }}
                className="mt-5"
              >
                <RefreshCw
                  className={cn("size-4", retrying && "animate-spin")}
                  aria-hidden="true"
                />
                <span>{retrying ? "กำลังโหลด..." : "ลองโหลดใหม่"}</span>
              </Button>
            </section>
          ) : filteredAnnouncements.length > 0 ? (
            <section aria-label="ฟีดประกาศประชาสัมพันธ์" className="space-y-5">
              {filteredAnnouncements.map((post, index) => (
                <AnnouncementFeedCard
                  key={post.id}
                  post={post}
                  isLatest={!hasActiveFilters && index === 0}
                  onEdit={handleOpenEdit}
                  isBusy={deletingPostId === post.id}
                  onDelete={(target) => {
                    void handleDeleteAnnouncement(target);
                  }}
                  onOpenLightbox={(images, imageIndex) =>
                    setLightboxState({ images, index: imageIndex })
                  }
                />
              ))}
            </section>
          ) : hasActiveFilters ? (
            <section className="rounded-[20px] border border-slate-200 bg-slate-50/50 px-6 py-14 text-center">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-slate-200/70 text-slate-500">
                <Search className="size-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-primary text-base font-semibold text-slate-900">
                ไม่พบประกาศที่ตรงกับเงื่อนไข
              </h2>
              <p className="mt-1 font-secondary text-sm text-slate-500">
                ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูประกาศทั้งหมด
              </p>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => {
                  setSearchQuery("");
                  setMediaFilter("all");
                }}
                className="mt-5"
              >
                ล้างตัวกรอง
              </Button>
            </section>
          ) : (
            <section aria-label="เริ่มสร้างประกาศ" className="py-4">
              <div className="flex flex-col items-center px-2 pt-6 pb-10 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">
                  <Megaphone className="size-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-primary text-lg font-bold text-slate-900">
                  ยังไม่มีประกาศประชาสัมพันธ์
                </h2>
                <p className="mt-1.5 max-w-md font-secondary text-sm leading-relaxed text-slate-500">
                  เริ่มสร้างประกาศแรกเพื่อแจ้งข่าวสาร กิจกรรม
                  หรือกำหนดการปิดปรับปรุงสนามให้ประชาชนในชุมชนทราบ
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={handleOpenCreate}
                  className="mt-6 w-full sm:w-auto"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>สร้างประกาศแรก</span>
                </Button>
              </div>

              <div className="border-t border-slate-200/80 pt-7">
                <p className="mb-3 font-secondary text-sm font-medium text-slate-500">
                  หรือเริ่มเขียนเร็วจากแม่แบบประกาศสนามกีฬา
                </p>
                <ul className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {STARTER_TEMPLATES.map((template) => (
                    <li key={template.id}>
                      <button
                        type="button"
                        onClick={() => handleOpenTemplate(template.html)}
                        className="group flex min-h-14 w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/40"
                      >
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue/10 text-brand-blue transition-colors group-hover:bg-brand-blue group-hover:text-white">
                          {renderTemplateIcon(template.icon)}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                          <span className="font-primary text-sm font-semibold text-slate-900 sm:shrink-0">
                            {template.label}
                          </span>
                          <span className="font-secondary text-xs leading-relaxed text-slate-500 sm:text-sm">
                            {template.description}
                          </span>
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-slate-700"
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Slide-Over Composer Sheet (Create & Edit) */}
      <AnnouncementComposerSheet
        open={composerOpen}
        editingPost={editingPost}
        initialTemplateHtml={selectedTemplateHtml}
        submitting={submitting}
        onClose={handleCloseComposer}
        onSubmit={handleSubmitAnnouncement}
      />

      {/* Fullscreen Image Lightbox */}
      <AnnouncementLightbox
        images={lightboxState?.images ?? []}
        activeIndex={lightboxState?.index ?? null}
        onClose={() => setLightboxState(null)}
        onChangeIndex={(nextIndex) =>
          setLightboxState((prev) =>
            prev ? { ...prev, index: nextIndex } : null
          )
        }
      />
    </main>
  );
}

export function AnnouncementWorkspaceSkeleton() {
  // แสดงโครงร่างแบบกระชับระหว่างรอโหลดหน้าประกาศประชาสัมพันธ์
  return (
    <main
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าประชาสัมพันธ์"
      className="min-h-dvh w-full flex-1 bg-white px-5 py-6 sm:px-6 lg:px-8"
    >
      <div className="w-full">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
          <div className="space-y-2">
            <Skeleton className="h-8 w-40 rounded-lg" />
            <Skeleton className="h-4 w-52 rounded-md" />
          </div>
          <Skeleton className="h-10 w-32 rounded-[10px]" />
        </div>

        <div className="space-y-4 pt-6">
          <Skeleton className="h-11 w-full rounded-xl" />
          <div className="space-y-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-[20px] border border-slate-200 p-5"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-3.5 w-32 rounded-md" />
                    <Skeleton className="h-3 w-20 rounded-md" />
                  </div>
                </div>
                <div className="mt-3.5 space-y-2">
                  <Skeleton className="h-4 w-full rounded-md" />
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}