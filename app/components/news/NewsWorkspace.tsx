"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileText, ImageIcon, Layers, Megaphone } from "lucide-react";

import { NewsFeaturedCard } from "@/app/components/news/NewsFeaturedCard";
import { NewsTrendingSection } from "@/app/components/news/NewsTrendingSection";
import { Button } from "@/app/components/ui/Button";
import {
  GuidedSearchInput,
  type GuidedSearchQuickFilter,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  extractAnnouncementPreview,
  formatThaiAnnouncementDate,
  scoreAnnouncementMatch,
} from "@/lib/announcements/format";
import { cn } from "@/lib/utils";
import type {
  AnnouncementMediaFilter,
  PublicAnnouncementItemDTO,
} from "@/types/announcement";

export interface NewsWorkspaceProps {
  readonly initialItems: readonly PublicAnnouncementItemDTO[];
}

const FILTER_OPTIONS: ReadonlyArray<{
  readonly value: AnnouncementMediaFilter;
  readonly label: string;
  readonly icon: "all" | "images" | "documents";
}> = [
    { value: "all", label: "ทั้งหมด", icon: "all" },
    { value: "images", label: "มีรูปภาพ", icon: "images" },
    { value: "documents", label: "เอกสาร PDF", icon: "documents" },
  ];

const SEARCH_HINTS: readonly string[] = [
  "ฟุตซอล",
  "เปิดรับสมัคร",
  "คัดตัวนักกีฬา",
  "ปิดปรับปรุงสนาม",
  "เอกสาร PDF",
];

export function NewsWorkspace({ initialItems }: NewsWorkspaceProps) {
  // พื้นที่แสดงผลหน้าประชาสัมพันธ์สำหรับผู้ใช้ทั่วไป พร้อมค้นหาแบบมีคำแนะนำและลิงก์ไปหน้ารายละเอียด
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [mediaFilter, setMediaFilter] =
    React.useState<AnnouncementMediaFilter>("all");

  const mediaFilteredItems = React.useMemo(() => {
    return initialItems.filter((item) => {
      if (
        mediaFilter === "images" &&
        !item.attachments.some((a) => a.kind === "image")
      ) {
        return false;
      }
      if (
        mediaFilter === "documents" &&
        !item.attachments.some((a) => a.kind === "pdf")
      ) {
        return false;
      }
      return true;
    });
  }, [initialItems, mediaFilter]);

  const rankedMatches = React.useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      return mediaFilteredItems;
    }

    return mediaFilteredItems
      .map((item) => ({
        item,
        score: scoreAnnouncementMatch(item, trimmed),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }, [mediaFilteredItems, searchQuery]);

  const searchSuggestions = React.useMemo<readonly GuidedSearchSuggestion[]>(
    () => {
      const trimmed = searchQuery.trim();
      if (!trimmed) return [];

      return rankedMatches.slice(0, 5).map((item) => {
        const preview = extractAnnouncementPreview(
          item.plainText,
          item.attachments
        );
        return {
          id: item.id,
          title: preview.title,
          subtitle: preview.summary,
          meta: formatThaiAnnouncementDate(item.createdAt),
          badge: (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-brand-blue/10 text-brand-blue">
              <Megaphone className="h-3.5 w-3.5" />
            </span>
          ),
        };
      });
    },
    [rankedMatches, searchQuery]
  );

  const quickFilters = React.useMemo<readonly GuidedSearchQuickFilter[]>(
    () =>
      FILTER_OPTIONS.map((option) => ({
        id: option.value,
        label: option.label,
        active: mediaFilter === option.value,
        onSelect: () => setMediaFilter(option.value),
      })),
    [mediaFilter]
  );

  const featuredItems = rankedMatches.slice(0, 3);
  const trendingItems = rankedMatches.slice(3);

  const handleResetFilters = () => {
    setSearchQuery("");
    setMediaFilter("all");
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* แถบค้นหาอัจฉริยะด้านบนสุดแบบ Sticky ติดตามเมื่อเลื่อนหน้าจอ */}
      <div className="sticky top-14 z-40 flex flex-col gap-3 rounded-[22px] border border-slate-200/90 bg-white/95 p-3 shadow-[0_10px_30px_rgba(15,23,42,0.08)] backdrop-blur-md sm:top-16 lg:flex-row lg:items-center">
        <div className="flex-1">
          <GuidedSearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="พิมพ์คำค้นหา เช่น ฟุตซอล, เปิดรับสมัคร, สนาม, กิจกรรม..."
            ariaLabel="ค้นหาข่าวประชาสัมพันธ์"
            hints={SEARCH_HINTS}
            hintsLabel="คำค้นหาแนะนำ (คลิกเพื่อค้นหา)"
            quickFilters={quickFilters}
            quickFiltersLabel="กรองประเภทประกาศ"
            suggestions={searchSuggestions}
            onSelectSuggestion={(suggestion) =>
              router.push(`/news/${suggestion.id}`)
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FILTER_OPTIONS.map((option) => {
            const isActive = mediaFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setMediaFilter(option.value)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 font-secondary text-xs font-medium transition-all duration-200 sm:text-sm",
                  isActive
                    ? "bg-brand-blue text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                )}
              >
                {option.icon === "all" && <Layers className="h-3.5 w-3.5" />}
                {option.icon === "images" && (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                {option.icon === "documents" && (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ส่วนหัวหน้าประชาสัมพันธ์ (Hero Header) */}
      <header className="space-y-2">
        <span className="inline-flex items-center gap-2 rounded-full border border-brand-blue/20 bg-brand-blue/10 px-3.5 py-1 font-secondary text-xs font-medium text-brand-blue">
          <Megaphone className="h-3.5 w-3.5" />
          SFM Announcements
        </span>
        <h1 className="font-primary text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          <span className="text-brand-blue">ประชาสัมพันธ์</span>{" "}
          <span>&amp; ข่าวสารกีฬา</span>
        </h1>
        <p className="max-w-2xl font-secondary text-sm leading-relaxed text-slate-600 sm:text-base">
          ติดตามประกาศสำคัญ กิจกรรมกีฬา ตารางเปิด-ปิดสนาม
          และข่าวสารล่าสุดจากศูนย์กีฬา
        </p>
      </header>

      {/* กรณีไม่พบประกาศ */}
      {rankedMatches.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-[26px] border border-dashed border-slate-300 bg-white/80 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blue/10 text-brand-blue">
            <Megaphone className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-primary text-lg font-bold text-slate-900">
              {initialItems.length === 0
                ? "ยังไม่มีประกาศประชาสัมพันธ์ในขณะนี้"
                : "ไม่พบประกาศที่ตรงกับเงื่อนไขการค้นหา"}
            </h2>
            <p className="font-secondary text-sm text-slate-500">
              {initialItems.length === 0
                ? "โปรดกลับมาติดตามข่าวสารและกิจกรรมจากศูนย์กีฬาอีกครั้ง"
                : "ลองเปลี่ยนคำค้นหา หรือล้างตัวกรองเพื่อดูประกาศทั้งหมด"}
            </p>
          </div>
          {(searchQuery || mediaFilter !== "all") && (
            <Button
              type="button"
              variant="secondary"
              onClick={handleResetFilters}
            >
              แสดงประกาศทั้งหมด
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* ส่วนที่ 1: ประกาศเด่น 3 คอลัมน์ */}
          <section className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                ประกาศล่าสุด
              </h2>
              <span className="font-secondary text-xs text-slate-500 sm:text-sm">
                ทั้งหมด {rankedMatches.length} รายการ
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {featuredItems.map((item) => (
                <NewsFeaturedCard key={item.id} item={item} />
              ))}
            </div>
          </section>

          {/* ส่วนที่ 2: ข่าวสารเพิ่มเติมแบบ Trending News (1 ใหญ่ซ้าย + 3 เล็กขวา) */}
          {trendingItems.length > 0 && (
            <NewsTrendingSection items={trendingItems} />
          )}
        </>
      )}
    </div>
  );
}
