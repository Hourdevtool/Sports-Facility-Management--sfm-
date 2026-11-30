"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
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
  resetSignal: number;
  onFieldChange: (
    field: keyof PasswordFormValues
  ) => (event: React.ChangeEvent<HTMLInputElement>) => void;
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
  disabled: boolean;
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
  disabled,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState<boolean>(false);
  const errorId = `${id}-error`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className="h-12 pr-12 pl-4 text-[15px]"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? `ซ่อน${label}` : `แสดง${label}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-slate-500 transition-colors duration-150 hover:bg-brand-blue/8 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none disabled:opacity-50"
        >
          {visible ? (
            <EyeOff className="size-[18px]" aria-hidden="true" />
          ) : (
            <Eye className="size-[18px]" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="font-secondary text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function ProfilePasswordForm({
  values,
  errors,
  successMessage,
  isSaving,
  resetSignal,
  onFieldChange,
  onSubmit,
}: ProfilePasswordFormProps) {
  const currentPasswordId = React.useId();
  const newPasswordId = React.useId();
  const confirmPasswordId = React.useId();

  const hasInput =
    values.currentPassword.length > 0 ||
    values.newPassword.length > 0 ||
    values.confirmPassword.length > 0;

  return (
    <section
      aria-labelledby="profile-password-heading"
      className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_4px_24px_rgba(0,0,0,0.05)] sm:p-7"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-button-primary/10 text-button-primary">
          <KeyRound className="size-[18px]" aria-hidden="true" />
        </div>
        <div>
          <h2
            id="profile-password-heading"
            className="font-primary text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            เปลี่ยนรหัสผ่าน
          </h2>
          <p className="mt-1 font-secondary text-sm text-slate-500">
            รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร และไม่ซ้ำกับรหัสผ่านปัจจุบัน
          </p>
        </div>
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <PasswordField
              key={`current-${resetSignal}`}
              id={currentPasswordId}
              name="current_password"
              label="รหัสผ่านปัจจุบัน"
              placeholder="กรอกรหัสผ่านปัจจุบัน"
              autoComplete="current-password"
              value={values.currentPassword}
              error={errors.currentPassword}
              disabled={isSaving}
              onChange={onFieldChange("currentPassword")}
            />
          </div>

          <PasswordField
            key={`new-${resetSignal}`}
            id={newPasswordId}
            name="new_password"
            label="รหัสผ่านใหม่"
            placeholder="อย่างน้อย 8 ตัวอักษร"
            autoComplete="new-password"
            value={values.newPassword}
            error={errors.newPassword}
            disabled={isSaving}
            onChange={onFieldChange("newPassword")}
          />

          <PasswordField
            key={`confirm-${resetSignal}`}
            id={confirmPasswordId}
            name="confirm_password"
            label="ยืนยันรหัสผ่านใหม่"
            placeholder="กรอกรหัสผ่านอีกครั้ง"
            autoComplete="new-password"
            value={values.confirmPassword}
            error={errors.confirmPassword}
            disabled={isSaving}
            onChange={onFieldChange("confirmPassword")}
          />
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
          <Button
            type="submit"
            variant="secondary"
            disabled={!hasInput || isSaving}
            className="h-11 w-full px-6 text-sm font-semibold sm:w-auto"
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
