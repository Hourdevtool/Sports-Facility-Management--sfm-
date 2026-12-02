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
  isAccountSuspended?: boolean;
  errorFocusKey?: number;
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
  isAccountSuspended = false,
  errorFocusKey = 0,
  onFieldChange,
  onReset,
  onSubmit,
}: ProfileDetailsFormProps) {
  const fullNameId = React.useId();
  const phoneId = React.useId();
  const fullNameErrorId = `${fullNameId}-error`;
  const phoneErrorId = `${phoneId}-error`;
  const phoneHelpId = `${phoneId}-help`;

  const fullNameRef = React.useRef<HTMLInputElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  const formAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (errorFocusKey === 0) return;
    if (errors.fullName) {
      fullNameRef.current?.focus();
    } else if (errors.phoneNumber) {
      phoneRef.current?.focus();
    } else if (errors.form) {
      formAlertRef.current?.focus();
    }
  }, [errorFocusKey, errors.fullName, errors.phoneNumber, errors.form]);

  const handleResetClick = () => {
    onReset();
    requestAnimationFrame(() => {
      fullNameRef.current?.focus();
    });
  };

  const fieldsDisabled = isSaving || isAccountSuspended;

  return (
    <section
      aria-labelledby="profile-details-heading"
      className="border-t border-slate-200 pt-8 lg:border-t-0 lg:pt-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="profile-details-heading"
            className="scroll-mt-28 font-primary text-xl font-bold tracking-tight text-slate-900"
          >
            ข้อมูลส่วนตัวที่แก้ไขได้
          </h2>
          <p className="mt-1 font-secondary text-sm text-slate-600">
            แก้ไขชื่อที่แสดงและเบอร์โทรศัพท์สำหรับติดต่อเรื่องการจองสนาม
          </p>
        </div>

        {isDirty ? (
          <span
            role="status"
            className="inline-flex shrink-0 items-center rounded-md border border-gold-300 bg-gold-50 px-2.5 py-1 font-secondary text-xs font-medium text-gold-900"
          >
            มีการแก้ไขที่ยังไม่บันทึก
          </span>
        ) : null}
      </div>

      {successMessage ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-secondary text-sm text-emerald-900"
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
          ref={formAlertRef}
          tabIndex={-1}
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-red-50 px-4 py-3 font-secondary text-sm text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive/30"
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
            <Label
              htmlFor={fullNameId}
              className="text-sm font-medium text-slate-900"
            >
              ชื่อ - นามสกุล
            </Label>
            <Input
              ref={fullNameRef}
              id={fullNameId}
              name="full_name"
              type="text"
              autoComplete="name"
              placeholder="กรอกชื่อ - นามสกุล"
              value={values.fullName}
              onChange={onFieldChange("fullName")}
              disabled={fieldsDisabled}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? fullNameErrorId : undefined}
              className="h-11 rounded-md border-slate-300 bg-white px-3.5 text-base"
            />
            {errors.fullName ? (
              <p
                id={fullNameErrorId}
                className="flex items-center gap-1.5 font-secondary text-sm text-destructive"
              >
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.fullName}</span>
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label
              htmlFor={phoneId}
              className="text-sm font-medium text-slate-900"
            >
              เบอร์โทรศัพท์
            </Label>
            <Input
              ref={phoneRef}
              id={phoneId}
              name="phone_number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812345678"
              value={values.phoneNumber}
              onChange={onFieldChange("phoneNumber")}
              disabled={fieldsDisabled}
              aria-invalid={Boolean(errors.phoneNumber)}
              aria-describedby={
                errors.phoneNumber ? `${phoneHelpId} ${phoneErrorId}` : phoneHelpId
              }
              className="h-11 rounded-md border-slate-300 bg-white px-3.5 text-base tabular-nums"
            />
            <p id={phoneHelpId} className="font-secondary text-sm text-slate-600">
              กรอกตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678 (ใช้แจ้งเตือนเรื่องการจองสนาม)
            </p>
            {errors.phoneNumber ? (
              <p
                id={phoneErrorId}
                className="flex items-center gap-1.5 font-secondary text-sm text-destructive"
              >
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.phoneNumber}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || fieldsDisabled}
            onClick={handleResetClick}
            className="h-11 w-full rounded-md px-5 sm:w-auto"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>ยกเลิกการแก้ไข</span>
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={!isDirty || fieldsDisabled}
            className="h-11 w-full rounded-md px-6 text-sm font-semibold sm:w-auto"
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
