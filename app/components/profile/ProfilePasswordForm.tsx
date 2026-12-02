"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";

export interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface PasswordFormErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
  form?: string;
}

export interface ProfilePasswordFormProps {
  values: PasswordFormValues;
  errors: PasswordFormErrors;
  successMessage: string;
  isSaving: boolean;
  isAccountSuspended?: boolean;
  resetSignal: number;
  errorFocusKey?: number;
  onFieldChange: (
    field: keyof PasswordFormValues
  ) => (event: React.ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

interface PasswordFieldProps {
  id: string;
  name: string;
  label: string;
  placeholder: string;
  autoComplete: "current-password" | "new-password";
  value: string;
  error?: string;
  extraDescribedBy?: string;
  disabled: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

function PasswordField({
  id,
  name,
  label,
  placeholder,
  autoComplete,
  value,
  error,
  extraDescribedBy,
  disabled,
  inputRef,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState<boolean>(false);
  const errorId = `${id}-error`;

  const describedBy = [extraDescribedBy, error ? errorId : undefined]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm font-medium text-slate-900">
        {label}
      </Label>
      <div className="relative">
        <Input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy || undefined}
          className="h-11 rounded-md border-slate-300 bg-white pr-12 pl-3.5 text-base"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? `ซ่อน${label}` : `แสดง${label}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="size-[18px]" aria-hidden="true" />
          ) : (
            <Eye className="size-[18px]" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p
          id={errorId}
          className="flex items-center gap-1.5 font-secondary text-sm text-destructive"
        >
          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface PasswordRuleItemProps {
  met: boolean;
  label: string;
}

function PasswordRuleItem({ met, label }: PasswordRuleItemProps) {
  return (
    <li
      className={`flex items-center gap-2 font-secondary text-sm ${
        met ? "text-emerald-800" : "text-slate-600"
      }`}
    >
      {met ? (
        <CheckCircle2
          className="size-4 shrink-0 text-emerald-600"
          aria-hidden="true"
        />
      ) : (
        <Circle className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
      )}
      <span>
        <span className="sr-only">{met ? "ผ่านแล้ว: " : "ยังไม่ผ่าน: "}</span>
        {label}
      </span>
    </li>
  );
}

export function ProfilePasswordForm({
  values,
  errors,
  successMessage,
  isSaving,
  isAccountSuspended = false,
  resetSignal,
  errorFocusKey = 0,
  onFieldChange,
  onReset,
  onSubmit,
}: ProfilePasswordFormProps) {
  const currentPasswordId = React.useId();
  const newPasswordId = React.useId();
  const confirmPasswordId = React.useId();
  const rulesListId = React.useId();

  const currentPasswordRef = React.useRef<HTMLInputElement>(null);
  const newPasswordRef = React.useRef<HTMLInputElement>(null);
  const confirmPasswordRef = React.useRef<HTMLInputElement>(null);
  const formAlertRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (errorFocusKey === 0) return;
    if (errors.currentPassword) {
      currentPasswordRef.current?.focus();
    } else if (errors.newPassword) {
      newPasswordRef.current?.focus();
    } else if (errors.confirmPassword) {
      confirmPasswordRef.current?.focus();
    } else if (errors.form) {
      formAlertRef.current?.focus();
    }
  }, [
    errorFocusKey,
    errors.currentPassword,
    errors.newPassword,
    errors.confirmPassword,
    errors.form,
  ]);

  const hasInput =
    values.currentPassword.length > 0 ||
    values.newPassword.length > 0 ||
    values.confirmPassword.length > 0;

  const hasMinLength = values.newPassword.length >= 8;
  const differsFromCurrent =
    values.currentPassword.length > 0 &&
    values.newPassword.length > 0 &&
    values.newPassword !== values.currentPassword;
  const matchesConfirm =
    values.confirmPassword.length > 0 &&
    values.confirmPassword === values.newPassword;

  const fieldsDisabled = isSaving || isAccountSuspended;

  const handleResetClick = () => {
    onReset();
    requestAnimationFrame(() => {
      currentPasswordRef.current?.focus();
    });
  };

  return (
    <section
      aria-labelledby="profile-password-heading"
      className="border-t border-slate-200 pt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="profile-password-heading"
            className="scroll-mt-28 font-primary text-xl font-bold tracking-tight text-slate-900"
          >
            เปลี่ยนรหัสผ่าน
          </h2>
          <p className="mt-1 font-secondary text-sm text-slate-600">
            ตั้งรหัสผ่านใหม่ที่ปลอดภัยและจำได้ง่ายสำหรับบัญชีของคุณ
          </p>
        </div>

        {hasInput ? (
          <span
            role="status"
            className="inline-flex shrink-0 items-center rounded-md border border-gold-300 bg-gold-50 px-2.5 py-1 font-secondary text-xs font-medium text-gold-900"
          >
            มีการกรอกข้อมูลค้างไว้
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
        <div className="space-y-5">
          <PasswordField
            key={`current-${resetSignal}`}
            inputRef={currentPasswordRef}
            id={currentPasswordId}
            name="current_password"
            label="รหัสผ่านปัจจุบัน"
            placeholder="กรอกรหัสผ่านปัจจุบัน"
            autoComplete="current-password"
            value={values.currentPassword}
            error={errors.currentPassword}
            disabled={fieldsDisabled}
            onChange={onFieldChange("currentPassword")}
          />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <PasswordField
              key={`new-${resetSignal}`}
              inputRef={newPasswordRef}
              id={newPasswordId}
              name="new_password"
              label="รหัสผ่านใหม่"
              placeholder="อย่างน้อย 8 ตัวอักษร"
              autoComplete="new-password"
              value={values.newPassword}
              error={errors.newPassword}
              extraDescribedBy={rulesListId}
              disabled={fieldsDisabled}
              onChange={onFieldChange("newPassword")}
            />

            <PasswordField
              key={`confirm-${resetSignal}`}
              inputRef={confirmPasswordRef}
              id={confirmPasswordId}
              name="confirm_password"
              label="ยืนยันรหัสผ่านใหม่"
              placeholder="กรอกรหัสผ่านอีกครั้ง"
              autoComplete="new-password"
              value={values.confirmPassword}
              error={errors.confirmPassword}
              disabled={fieldsDisabled}
              onChange={onFieldChange("confirmPassword")}
            />
          </div>

          <ul
            id={rulesListId}
            aria-label="เงื่อนไขรหัสผ่านใหม่"
            className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3"
          >
            <PasswordRuleItem met={hasMinLength} label="อย่างน้อย 8 ตัวอักษร" />
            <PasswordRuleItem
              met={differsFromCurrent}
              label="ไม่ซ้ำรหัสผ่านเดิม"
            />
            <PasswordRuleItem
              met={matchesConfirm}
              label="ยืนยันรหัสผ่านตรงกัน"
            />
          </ul>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={!hasInput || fieldsDisabled}
            onClick={handleResetClick}
            className="h-11 w-full rounded-md px-5 sm:w-auto"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>ล้างข้อมูล</span>
          </Button>

          <Button
            type="submit"
            variant="primary"
            disabled={!hasInput || fieldsDisabled}
            className="h-11 w-full rounded-md px-6 text-sm font-semibold sm:w-auto"
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>กำลังอัปเดตรหัสผ่าน...</span>
              </>
            ) : (
              "อัปเดตรหัสผ่าน"
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default ProfilePasswordForm;
