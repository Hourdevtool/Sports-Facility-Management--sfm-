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

interface LoginFormValues {
  identifier: string;
  password: string;
  rememberMe: boolean;
}

interface LoginFormErrors {
  identifier?: string;
  password?: string;
  form?: string;
}

interface LoginApiResponse {
  ok?: boolean;
  message?: string;
  error?: string;
  data?: {
    redirectTo?: string;
  };
}
export interface LoginFormProps {
  className?: string;
  onSuccess?: () => void;
}

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;
const PHONE_PATTERN = /^0\d{8,9}$/;
const PHONE_ATTEMPT_PATTERN = /^[\d\s-]+$/;

function validateLoginValues(values: LoginFormValues): LoginFormErrors {
  const errors: LoginFormErrors = {};
  const trimmedIdentifier = values.identifier.trim();

  if (!trimmedIdentifier) {
    errors.identifier = "กรุณากรอกชื่อผู้ใช้หรือเบอร์โทรศัพท์";
  } else if (PHONE_ATTEMPT_PATTERN.test(trimmedIdentifier)) {
    const normalizedPhone = trimmedIdentifier.replace(/[\s-]/g, "");
    if (!PHONE_PATTERN.test(normalizedPhone)) {
      errors.identifier = "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง";
    }
  } else if (!USERNAME_PATTERN.test(trimmedIdentifier)) {
    errors.identifier = "ชื่อผู้ใช้ต้องมี 3–32 ตัวอักษร (a-z, 0-9, ., _, -)";
  }

  if (!values.password) {
    errors.password = "กรุณากรอกรหัสผ่าน";
  }

  return errors;
}

export function LoginForm({ className, onSuccess }: LoginFormProps) {
  const router = useRouter();
  const identifierId = React.useId();
  const passwordId = React.useId();
  const rememberId = React.useId();
  const identifierErrorId = `${identifierId}-error`;
  const passwordErrorId = `${passwordId}-error`;

  const [values, setValues] = React.useState<LoginFormValues>({
    identifier: "",
    password: "",
    rememberMe: true,
  });
  const [errors, setErrors] = React.useState<LoginFormErrors>({});
  const [showPassword, setShowPassword] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  const handleIdentifierChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, identifier: nextValue }));
    if (errors.identifier || errors.form) {
      setErrors((prev) => ({
        ...prev,
        identifier: undefined,
        form: undefined,
      }));
    }
  };

  const handlePasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;
    setValues((prev) => ({ ...prev, password: nextValue }));
    if (errors.password || errors.form) {
      setErrors((prev) => ({ ...prev, password: undefined, form: undefined }));
    }
  };

  const handleRememberChange = (checked: boolean) => {
    setValues((prev) => ({ ...prev, rememberMe: checked }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const validationErrors = validateLoginValues(values);
    if (validationErrors.identifier || validationErrors.password) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const nextParam = new URLSearchParams(window.location.search).get("next");
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: values.identifier.trim(),
          password: values.password,
          rememberMe: values.rememberMe,
          ...(nextParam ? { next: nextParam } : {}),
        }),
      });

      const contentType = response.headers.get("content-type") ?? "";
      let data: LoginApiResponse | null = null;

      if (contentType.includes("application/json")) {
        const parsed: unknown = await response.json();
        if (parsed && typeof parsed === "object") {
          data = parsed as LoginApiResponse;
        }
      }

      if (!response.ok) {
        const serverMessage =
          data?.error ??
          data?.message ??
          "ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาตรวจสอบข้อมูลแล้วลองใหม่";
        setErrors({ form: serverMessage });
        return;
      }

      notifyAuthChanged();
      if (onSuccess) {
        onSuccess();
      } else {
        router.replace(data?.data?.redirectTo ?? "/");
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
    <div className={cn("w-full max-w-[400px]", className)}>
      <header className="mb-7">
        <h1 className="font-primary text-[26px] leading-tight font-bold tracking-tight text-slate-900 sm:text-[30px]">
          เข้าสู่ระบบ
        </h1>
        <p className="mt-1.5 font-secondary text-sm leading-relaxed text-slate-500">
          ใช้บัญชีที่ลงทะเบียนไว้กับสนามกีฬาชุมชน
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
        {/* Username or Phone Field */}
        <div className="space-y-2">
          <Label htmlFor={identifierId}>ชื่อผู้ใช้หรือเบอร์โทรศัพท์</Label>
          <Input
            id={identifierId}
            name="identifier"
            type="text"
            inputMode="text"
            autoComplete="username"
            placeholder="username หรือ 081-234-5678"
            value={values.identifier}
            onChange={handleIdentifierChange}
            disabled={isSubmitting}
            aria-invalid={Boolean(errors.identifier)}
            aria-describedby={errors.identifier ? identifierErrorId : undefined}
            className="h-12 px-4 text-[15px]"
          />
          {errors.identifier ? (
            <p
              id={identifierErrorId}
              className="font-secondary text-xs text-destructive"
            >
              {errors.identifier}
            </p>
          ) : null}
        </div>

        {/* Password Field */}
        <div className="space-y-2">
          <Label htmlFor={passwordId}>รหัสผ่าน</Label>
          <div className="relative">
            <Input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={values.password}
              onChange={handlePasswordChange}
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

        {/* Remember Me & Forgot Password */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-2.5">
            <Checkbox
              id={rememberId}
              name="rememberMe"
              checked={values.rememberMe}
              onCheckedChange={handleRememberChange}
              disabled={isSubmitting}
            />
            <Label
              htmlFor={rememberId}
              className="cursor-pointer font-normal text-slate-600"
            >
              จดจำการเข้าสู่ระบบ
            </Label>
          </div>

          <Link
            href="/forgot-password"
            className="font-secondary text-sm font-semibold text-brand-blue underline-offset-4 transition-colors duration-150 hover:text-button-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
          >
            ลืมรหัสผ่าน
          </Link>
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
              <span>กำลังเข้าสู่ระบบ...</span>
            </>
          ) : (
            "เข้าสู่ระบบ"
          )}
        </Button>
      </form>

      {/* Sign Up Footer */}
      <p className="mt-7 text-center font-secondary text-sm text-slate-500">
        ยังไม่มีบัญชี{" "}
        <Link
          href="/register"
          className="font-semibold text-brand-blue underline-offset-4 transition-colors duration-150 hover:text-button-primary hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          สมัครใช้งาน
        </Link>
      </p>
    </div>
  );
}

export default LoginForm;
