"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";

export interface ProfileFormValues {
  fullName: string;
  phoneNumber: string;
}

export interface ProfileFormErrors {
  fullName?: string;
  phoneNumber?: string;
  form?: string;
}

export interface ProfileDetailsFormProps {
  values: ProfileFormValues;
  errors: ProfileFormErrors;
  successMessage: string;
  isDirty: boolean;
  isSaving: boolean;
  onFieldChange: (
    field: keyof ProfileFormValues
  ) => (event: React.ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

export function ProfileDetailsForm({
  values,
  errors,
  successMessage,
  isDirty,
  isSaving,
  onFieldChange,
  onReset,
  onSubmit,
}: ProfileDetailsFormProps) {
  const fullNameId = React.useId();
  const phoneId = React.useId();
  const fullNameErrorId = `${fullNameId}-error`;
  const phoneErrorId = `${phoneId}-error`;

  return (
    <section
      aria-labelledby="profile-details-heading"
      className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_4px_24px_rgba(0,0,0,0.05)] sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="profile-details-heading"
            className="font-primary text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            ข้อมูลส่วนตัวที่แก้ไขได้
          </h2>
          <p className="mt-1 font-secondary text-sm text-slate-500">
            แก้ไขชื่อที่แสดงและเบอร์โทรศัพท์สำหรับติดต่อเรื่องการจองสนาม
          </p>
        </div>

        {isDirty ? (
          <span
            role="status"
            className="inline-flex items-center rounded-full border border-gold-300 bg-gold-50 px-3 py-1 font-secondary text-xs font-medium text-gold-900"
          >
            มีการแก้ไขที่ยังไม่บันทึก
          </span>
        ) : null}
      </div>

      {successMessage ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-emerald-200 bg-emerald-50 px-4 py-3 font-secondary text-sm text-emerald-900"
        >
          <CheckCircle2
            className="mt-0.5 size-4 shrink-0 text-emerald-600"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {errors.form ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-[12px] border border-destructive/20 bg-red-50 px-4 py-3 font-secondary text-sm text-destructive"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span>{errors.form}</span>
        </div>
      ) : null}

      <form onSubmit={onSubmit} noValidate className="mt-6">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor={fullNameId}>ชื่อ - นามสกุล</Label>
            <Input
              id={fullNameId}
              name="full_name"
              type="text"
              autoComplete="name"
              placeholder="กรอกชื่อ - นามสกุล"
              value={values.fullName}
              onChange={onFieldChange("fullName")}
              disabled={isSaving}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? fullNameErrorId : undefined}
              className="h-12 px-4 text-[15px]"
            />
            {errors.fullName ? (
              <p
                id={fullNameErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.fullName}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor={phoneId}>เบอร์โทรศัพท์</Label>
            <Input
              id={phoneId}
              name="phone_number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812345678"
              value={values.phoneNumber}
              onChange={onFieldChange("phoneNumber")}
              disabled={isSaving}
              aria-invalid={Boolean(errors.phoneNumber)}
              aria-describedby={errors.phoneNumber ? phoneErrorId : undefined}
              className="h-12 px-4 text-[15px] tabular-nums"
            />
            {errors.phoneNumber ? (
              <p
                id={phoneErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.phoneNumber}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || isSaving}
            onClick={onReset}
            className="h-11 w-full px-5 sm:w-auto"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>ยกเลิกการแก้ไข</span>
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={!isDirty || isSaving}
            className="h-11 w-full px-6 text-sm font-semibold text-slate-950 hover:bg-gold-500 hover:brightness-100 sm:w-auto"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>กำลังบันทึก...</span>
              </>
            ) : (
              "บันทึกการเปลี่ยนแปลง"
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default ProfileDetailsForm;
