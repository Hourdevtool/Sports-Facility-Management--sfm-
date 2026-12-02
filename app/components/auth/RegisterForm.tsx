"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Checkbox } from "@/app/components/ui/checkbox";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { notifyAuthChanged } from "@/lib/auth/client-events";
import { cn } from "@/lib/utils";

interface RegisterFormValues {
  fullName: string;
  username: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

interface RegisterFormErrors {
  fullName?: string;
  username?: string;
  phoneNumber?: string;
  password?: string;
  confirmPassword?: string;
  acceptedTerms?: string;
  form?: string;
}

interface RegisterApiResponse {
  message?: string;
  error?: string;
  redirectTo?: string;
}

export interface RegisterFormProps {
  className?: string;
  onSuccess?: () => void;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,50}$/;
const PHONE_PATTERN = /^0[0-9]{8,9}$/;

function normalizePhoneNumber(value: string): string {
  return value.trim().replace(/[\s-]/g, "");
}

function validateRegisterValues(
  values: RegisterFormValues
): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  const trimmedFullName = values.fullName.trim();
  const trimmedUsername = values.username.trim();
  const normalizedPhone = normalizePhoneNumber(values.phoneNumber);

  if (!trimmedFullName) {
    errors.fullName = "กรุณากรอกชื่อ - นามสกุล";
  } else if (trimmedFullName.length < 2) {
    errors.fullName = "ชื่อ - นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร";
  } else if (trimmedFullName.length > 150) {
    errors.fullName = "ชื่อ - นามสกุลต้องไม่เกิน 150 ตัวอักษร";
  }

  if (!trimmedUsername) {
    errors.username = "กรุณากรอกชื่อผู้ใช้";
  } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
    errors.username = "ใช้ได้ 3–50 ตัวอักษร (a-z, 0-9, ., _, -)";
  }

  if (!normalizedPhone) {
    errors.phoneNumber = "กรุณากรอกเบอร์โทรศัพท์";
  } else if (!PHONE_PATTERN.test(normalizedPhone)) {
    errors.phoneNumber = "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง";
  }

  if (!values.password) {
    errors.password = "กรุณากรอกรหัสผ่าน";
  } else if (values.password.length < 8) {
    errors.password = "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร";
  } else if (values.password.length > 72) {
    errors.password = "รหัสผ่านต้องไม่เกิน 72 ตัวอักษร";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "กรุณายืนยันรหัสผ่าน";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "รหัสผ่านไม่ตรงกัน";
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms =
      "กรุณายอมรับเงื่อนไขการใช้งานและการเก็บข้อมูลส่วนบุคคล";
  }

  return errors;
}

export function RegisterForm({ className, onSuccess }: RegisterFormProps) {
  const router = useRouter();
  const fullNameId = React.useId();
  const usernameId = React.useId();
  const phoneNumberId = React.useId();
  const passwordId = React.useId();
  const confirmPasswordId = React.useId();
  const termsId = React.useId();

  const fullNameErrorId = `${fullNameId}-error`;
  const usernameErrorId = `${usernameId}-error`;
  const phoneNumberErrorId = `${phoneNumberId}-error`;
  const passwordErrorId = `${passwordId}-error`;
  const confirmPasswordErrorId = `${confirmPasswordId}-error`;
  const termsErrorId = `${termsId}-error`;

  const [values, setValues] = React.useState<RegisterFormValues>({
    fullName: "",
    username: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = React.useState<RegisterFormErrors>({});
  const [showPassword, setShowPassword] = React.useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  const handleFieldChange =
    <K extends Exclude<keyof RegisterFormValues, "acceptedTerms">>(field: K) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;
      setValues((prev) => ({ ...prev, [field]: nextValue }));
      if (errors[field] || errors.form) {
        setErrors((prev) => ({
          ...prev,
          [field]: undefined,
          form: undefined,
        }));
      }
    };

  const handleTermsChange = (checked: boolean) => {
    setValues((prev) => ({ ...prev, acceptedTerms: checked }));
    if (errors.acceptedTerms || errors.form) {
      setErrors((prev) => ({
        ...prev,
        acceptedTerms: undefined,
        form: undefined,
      }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationErrors = validateRegisterValues(values);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: values.fullName.trim(),
          username: values.username.trim(),
          phone_number: normalizePhoneNumber(values.phoneNumber),
          password: values.password,
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      let data: RegisterApiResponse | null = null;

      if (contentType.includes("application/json")) {
        const parsed: unknown = await response.json();
        if (parsed && typeof parsed === "object") {
          data = parsed as RegisterApiResponse;
        }
      }

      if (!response.ok) {
        const serverMessage =
          data?.error ??
          data?.message ??
          "ไม่สามารถสมัครใช้งานได้ในขณะนี้ กรุณาตรวจสอบข้อมูลแล้วลองใหม่";
        setErrors({ form: serverMessage });
        return;
      }

      notifyAuthChanged();
      if (onSuccess) {
        onSuccess();
      } else {
        router.push(data?.redirectTo ?? "/");
        router.refresh();
      }
    } catch {
      setErrors({
        form: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn("w-full max-w-[480px]", className)}>
      <header className="mb-7">
        <h1 className="font-primary text-[26px] leading-tight font-bold tracking-tight text-slate-900 sm:text-[30px]">
          สมัครใช้งาน
        </h1>
        <p className="mt-1.5 font-secondary text-sm leading-relaxed text-slate-500">
          กรอกข้อมูลให้ครบเพื่อเริ่มจองสนาม
        </p>
      </header>

      {errors.form ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-destructive/20 bg-red-50/90 px-3.5 py-3 font-secondary text-sm text-destructive"
        >
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span>{errors.form}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Full Name */}
        <div className="space-y-2">
          <Label htmlFor={fullNameId}>ชื่อ - นามสกุล</Label>
          <Input
            id={fullNameId}
            name="full_name"
            type="text"
            autoComplete="name"
            placeholder="กรอกชื่อ - นามสกุล"
            value={values.fullName}
            onChange={handleFieldChange("fullName")}
            disabled={isSubmitting}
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

        {/* Username + Phone Number */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <div className="space-y-2">
            <Label htmlFor={usernameId}>ชื่อผู้ใช้</Label>
            <Input
              id={usernameId}
              name="username"
              type="text"
              inputMode="text"
              autoComplete="username"
              placeholder="somchai.k"
              value={values.username}
              onChange={handleFieldChange("username")}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.username)}
              aria-describedby={errors.username ? usernameErrorId : undefined}
              className="h-12 px-4 text-[15px]"
            />
            {errors.username ? (
              <p
                id={usernameErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.username}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor={phoneNumberId}>เบอร์โทรศัพท์</Label>
            <Input
              id={phoneNumberId}
              name="phone_number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="08x-xxx-xxxx"
              value={values.phoneNumber}
              onChange={handleFieldChange("phoneNumber")}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.phoneNumber)}
              aria-describedby={
                errors.phoneNumber ? phoneNumberErrorId : undefined
              }
              className="h-12 px-4 text-[15px]"
            />
            {errors.phoneNumber ? (
              <p
                id={phoneNumberErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.phoneNumber}
              </p>
            ) : null}
          </div>
        </div>

        {/* Password + Confirm Password */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
          <div className="space-y-2">
            <Label htmlFor={passwordId}>รหัสผ่าน</Label>
            <div className="relative">
              <Input
                id={passwordId}
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="อย่างน้อย 8 ตัวอักษร"
                value={values.password}
                onChange={handleFieldChange("password")}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? passwordErrorId : undefined}
                className="h-12 pr-12 pl-4 text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                aria-pressed={showPassword}
                className="absolute top-1/2 right-1.5 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-slate-500 transition-colors duration-150 hover:bg-brand-blue/8 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="size-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="size-[18px]" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.password ? (
              <p
                id={passwordErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.password}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor={confirmPasswordId}>ยืนยันรหัสผ่าน</Label>
            <div className="relative">
              <Input
                id={confirmPasswordId}
                name="confirm_password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="กรอกรหัสผ่านอีกครั้ง"
                value={values.confirmPassword}
                onChange={handleFieldChange("confirmPassword")}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={
                  errors.confirmPassword ? confirmPasswordErrorId : undefined
                }
                className="h-12 pr-12 pl-4 text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                disabled={isSubmitting}
                aria-label={
                  showConfirmPassword
                    ? "ซ่อนรหัสผ่านยืนยัน"
                    : "แสดงรหัสผ่านยืนยัน"
                }
                aria-pressed={showConfirmPassword}
                className="absolute top-1/2 right-1.5 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-slate-500 transition-colors duration-150 hover:bg-brand-blue/8 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none disabled:opacity-50"
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="size-[18px]" aria-hidden="true" />
                )}
              </button>
            </div>
            {errors.confirmPassword ? (
              <p
                id={confirmPasswordErrorId}
                className="font-secondary text-xs text-destructive"
              >
                {errors.confirmPassword}
              </p>
            ) : null}
          </div>
        </div>

        {/* Terms & Privacy Consent */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-start gap-2.5">
            <Checkbox
              id={termsId}
              name="acceptedTerms"
              checked={values.acceptedTerms}
              onCheckedChange={handleTermsChange}
              disabled={isSubmitting}
              aria-invalid={Boolean(errors.acceptedTerms)}
              aria-describedby={errors.acceptedTerms ? termsErrorId : undefined}
              className="mt-0.5"
            />
            <Label
              htmlFor={termsId}
              className="cursor-pointer leading-snug font-normal text-slate-600"
            >
              ฉันยอมรับเงื่อนไขการใช้งานและการเก็บข้อมูลส่วนบุคคล
            </Label>
          </div>
          {errors.acceptedTerms ? (
            <p
              id={termsErrorId}
              className="pl-7 font-secondary text-xs text-destructive"
            >
              {errors.acceptedTerms}
            </p>
          ) : null}
        </div>

        {/* Primary Submit CTA */}
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          className="mt-1 h-12 w-full rounded-[12px] text-[15px] font-semibold text-slate-950 shadow-[0_8px_20px_rgba(253,214,10,0.28)] hover:bg-gold-500 hover:brightness-100"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>กำลังสมัครใช้งาน...</span>
            </>
          ) : (
            "สมัครใช้งาน"
          )}
        </Button>
      </form>

      {/* Sign In Footer */}
      <p className="mt-7 text-center font-secondary text-sm text-slate-500">
        มีบัญชีแล้ว{" "}
        <Link
          href="/login"
          className="font-semibold text-brand-blue underline-offset-4 transition-colors duration-150 hover:text-button-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          เข้าสู่ระบบ
        </Link>
      </p>
    </div>
  );
}

export default RegisterForm;
