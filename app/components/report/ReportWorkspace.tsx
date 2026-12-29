"use client";

import { useCallback, useEffect, useState } from "react";
import { PhoneCall } from "lucide-react";

import {
  ReportFormCard,
  type ReportFormSubmitPayload,
} from "@/app/components/report/ReportFormCard";
import { AUTH_CHANGED_EVENT } from "@/lib/auth/client-events";
import { notify } from "@/lib/notify";
import type { PublicFacilityOptionDTO } from "@/types/facility";

interface ReportWorkspaceProps {
  readonly facilities: readonly PublicFacilityOptionDTO[];
}

interface ApiResponseEnvelope<T = unknown> {
  readonly ok?: boolean;
  readonly data?: T;
  readonly message?: string;
}

interface UploadReportImageResponse {
  readonly imageUrl: string;
}

type AuthCheckStatus = "checking" | "authenticated" | "unauthenticated";

async function checkIsAuthenticated(signal?: AbortSignal): Promise<boolean> {
  // ตรวจสอบสถานะการเข้าสู่ระบบปัจจุบันจาก /api/me
  try {
    const response = await fetch("/api/me", {
      method: "GET",
      cache: "no-store",
      signal,
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function ReportWorkspace({ facilities }: ReportWorkspaceProps) {
  // พื้นที่หลักของหน้าแจ้งปัญหา เชื่อมต่อ API และระบบแจ้งเตือนกลาง (notify)
  const [authStatus, setAuthStatus] = useState<AuthCheckStatus>("checking");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const refreshAuthStatus = useCallback(async (signal?: AbortSignal) => {
    const authenticated = await checkIsAuthenticated(signal);
    if (signal?.aborted) return;
    setAuthStatus(authenticated ? "authenticated" : "unauthenticated");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void refreshAuthStatus(controller.signal);

    const handleAuthChanged = () => {
      void refreshAuthStatus();
    };
    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);

    return () => {
      controller.abort();
      window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
    };
  }, [refreshAuthStatus]);

  const confirmAnonymousSubmit = (): Promise<boolean> => {
    // เปิดกล่องยืนยันกลางแจ้งเตือนกรณีส่งเรื่องแบบไม่ระบุตัวตน
    return notify.confirm({
      title: "แจ้งเตือนการส่งเรื่องแบบไม่ระบุตัวตน",
      description:
        "ท่านส่งเรื่องแบบไม่ระบุตัวตน ระบบจะไม่สามารถแจ้งเตือนได้เมื่อเรื่องถูกดำเนินการเสร็จสิ้น",
      confirmText: "ยืนยันส่งเรื่อง",
      cancelText: "ยกเลิก",
      tone: "warning",
    });
  };

  const uploadReportImage = async (file: File): Promise<string | null> => {
    // อัปโหลดไฟล์รูปภาพประกอบการแจ้งปัญหาไปยัง POST /api/reports/upload
    const formData = new FormData();
    formData.append("file", file);

    const uploadRes = await fetch("/api/reports/upload", {
      method: "POST",
      body: formData,
    });

    const uploadBody = (await uploadRes.json().catch(() => null)) as
      | ApiResponseEnvelope<UploadReportImageResponse>
      | null;

    if (!uploadRes.ok || !uploadBody?.ok || !uploadBody.data?.imageUrl) {
      notify.error(
        uploadBody?.message ?? "ไม่สามารถอัปโหลดรูปภาพได้ กรุณาลองใหม่อีกครั้ง",
      );
      return null;
    }

    return uploadBody.data.imageUrl;
  };

  const submitReportToApi = async (
    payload: ReportFormSubmitPayload,
    confirmAnonymous: boolean,
    preUploadedImageUrl?: string | null,
  ): Promise<boolean> => {
    // ส่งข้อมูลแจ้งปัญหาไปยัง POST /api/reports พร้อมอัปโหลดรูปภาพถ้ามี
    setIsSubmitting(true);

    try {
      let imageUrl: string | null = preUploadedImageUrl ?? null;
      if (payload.file && !imageUrl) {
        imageUrl = await uploadReportImage(payload.file);
        if (!imageUrl) return false;
      }

      const response = await fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          facilityId: payload.facilityId,
          title: payload.title,
          description: payload.description,
          imageUrl,
          confirmAnonymous,
        }),
      });

      const body = (await response.json().catch(() => null)) as
        | ApiResponseEnvelope
        | null;

      if (response.status === 409 && !confirmAnonymous) {
        setAuthStatus("unauthenticated");
        const confirmed = await confirmAnonymousSubmit();
        if (!confirmed) return false;
        return submitReportToApi(payload, true, imageUrl);
      }

      if (!response.ok || !body?.ok) {
        notify.error(
          body?.message ?? "ไม่สามารถส่งเรื่องแจ้งปัญหาได้ กรุณาลองใหม่อีกครั้ง",
        );
        return false;
      }

      notify.success("ส่งเรื่องแจ้งปัญหาเรียบร้อยแล้ว", {
        description: confirmAnonymous
          ? "ทีมงานจะเข้าตรวจสอบโดยเร็วที่สุด (ไม่ระบุตัวตน)"
          : "ทีมงานจะเข้าตรวจสอบและแจ้งเตือนเมื่อดำเนินการเสร็จสิ้น",
      });
      return true;
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReportSubmit = async (
    payload: ReportFormSubmitPayload,
  ): Promise<boolean> => {
    // หากล็อกอินอยู่ให้ส่งเรื่องทันที หากไม่ได้ล็อกอินให้เปิดกล่องยืนยันกลางก่อน
    const isLoggedIn =
      authStatus === "authenticated"
        ? true
        : authStatus === "unauthenticated"
          ? false
          : await checkIsAuthenticated();

    if (authStatus === "checking") {
      setAuthStatus(isLoggedIn ? "authenticated" : "unauthenticated");
    }

    if (isLoggedIn) {
      return submitReportToApi(payload, false);
    }

    const confirmed = await confirmAnonymousSubmit();
    if (!confirmed) return false;

    return submitReportToApi(payload, true);
  };

  return (
    <section aria-labelledby="report-page-heading" className="mx-auto w-full max-w-[720px]">
      <div className="mb-7 text-center sm:mb-8">
        <h1
          id="report-page-heading"
          className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
        >
          แจ้งปัญหา &amp; อัปโหลดรูปถ่าย
        </h1>
        <p className="mx-auto mt-2 max-w-lg font-secondary text-sm leading-relaxed text-slate-500">
          แจ้งอุปกรณ์ชำรุด พื้นสนามเสียหาย หรือสิ่งอำนวยความสะดวก เพื่อให้ทีมดูแลเข้าตรวจสอบและแก้ไข
        </p>
      </div>

      <ReportFormCard
        facilities={facilities}
        onSubmit={handleReportSubmit}
        isSubmitting={isSubmitting}
      />

      <p className="mt-5 flex items-center justify-center gap-2 text-center font-secondary text-xs text-slate-400">
        <PhoneCall className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          หากพบเหตุฉุกเฉินหรืออันตรายเร่งด่วน (เช่น ไฟฟ้าลัดวงจร) กรุณาแจ้งเจ้าหน้าที่หน้าเคาน์เตอร์ทันที
        </span>
      </p>
    </section>
  );
}
