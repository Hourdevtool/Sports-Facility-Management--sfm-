"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, LogOut, RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import {
  ProfileDetailsForm,
  type ProfileFormErrors,
  type ProfileFormValues,
} from "@/app/components/profile/ProfileDetailsForm";
import {
  ProfileIdentityHeader,
  ProfilePageHeader,
} from "@/app/components/profile/ProfileIdentityHeader";
import {
  ProfilePasswordForm,
  type PasswordFormErrors,
  type PasswordFormValues,
} from "@/app/components/profile/ProfilePasswordForm";
import { notifyAuthChanged } from "@/lib/auth/client-events";
import type { UserProfileDTO } from "@/types/auth";

type LoadState = "loading" | "ready" | "error" | "unauthenticated";

interface MeSuccessResponse {
  ok: true;
  data: {
    user: UserProfileDTO;
  };
}

interface ApiErrorResponse {
  ok: false;
  message?: string;
}

const PHONE_REGEX = /^0[0-9]{8,9}$/;

function normalizePhone(value: string): string {
  return value.trim().replace(/[\s-]/g, "");
}

function isMeSuccessResponse(raw: unknown): raw is MeSuccessResponse {
  if (typeof raw !== "object" || raw === null) return false;
  const record = raw as Record<string, unknown>;
  if (
    record.ok !== true ||
    typeof record.data !== "object" ||
    record.data === null
  ) {
    return false;
  }
  const data = record.data as Record<string, unknown>;
  if (typeof data.user !== "object" || data.user === null) return false;
  const user = data.user as Record<string, unknown>;
  return (
    typeof user.user_id === "string" &&
    typeof user.username === "string" &&
    typeof user.full_name === "string" &&
    typeof user.phone_number === "string" &&
    typeof user.role === "string"
  );
}

function extractErrorMessage(raw: unknown, fallback: string): string {
  if (typeof raw === "object" && raw !== null) {
    const record = raw as ApiErrorResponse;
    if (
      typeof record.message === "string" &&
      record.message.trim().length > 0
    ) {
      return record.message;
    }
  }
  return fallback;
}

function validateProfileValues(values: ProfileFormValues): ProfileFormErrors {
  const errors: ProfileFormErrors = {};
  const trimmedName = values.fullName.trim();
  const normalizedPhone = normalizePhone(values.phoneNumber);

  if (!trimmedName) {
    errors.fullName = "กรุณากรอกชื่อ - นามสกุล";
  } else if (trimmedName.length < 2) {
    errors.fullName = "ชื่อ - นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร";
  } else if (trimmedName.length > 150) {
    errors.fullName = "ชื่อ - นามสกุลต้องไม่เกิน 150 ตัวอักษร";
  }

  if (!normalizedPhone) {
    errors.phoneNumber = "กรุณากรอกเบอร์โทรศัพท์";
  } else if (!PHONE_REGEX.test(normalizedPhone)) {
    errors.phoneNumber = "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง (เช่น 0812345678)";
  }

  return errors;
}

function validatePasswordValues(
  values: PasswordFormValues
): PasswordFormErrors {
  const errors: PasswordFormErrors = {};

  if (!values.currentPassword) {
    errors.currentPassword = "กรุณากรอกรหัสผ่านปัจจุบัน";
  }

  if (!values.newPassword) {
    errors.newPassword = "กรุณากรอกรหัสผ่านใหม่";
  } else if (values.newPassword.length < 8) {
    errors.newPassword = "รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัวอักษร";
  } else if (values.newPassword.length > 72) {
    errors.newPassword = "รหัสผ่านใหม่ยาวเกินกำหนด กรุณาตั้งให้สั้นลง";
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "กรุณายืนยันรหัสผ่านใหม่";
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = "รหัสผ่านใหม่ไม่ตรงกัน";
  }

  return errors;
}

function ProfileSkeleton() {
  return (
    <div
      role="status"
      className="space-y-8"
      aria-busy="true"
      aria-label="กำลังโหลดข้อมูลโปรไฟล์"
    >
      <div className="space-y-3 border-b border-slate-200 pb-6">
        <div className="h-4 w-24 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
        <div className="h-8 w-44 animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none" />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-12">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="h-[104px] w-full animate-pulse bg-navy-surface/90 motion-reduce:animate-none" />
            <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-5">
              <div className="h-10 animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none" />
              <div className="h-10 animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none" />
            </div>
          </div>
          <div className="flex gap-2 lg:hidden">
            <div className="h-10 w-24 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none" />
            <div className="h-10 w-28 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none" />
            <div className="h-10 w-24 animate-pulse rounded-md bg-slate-200 motion-reduce:animate-none" />
          </div>
        </div>

        <div className="space-y-8">
          <div className="space-y-5">
            <div className="h-6 w-48 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="h-11 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
              <div className="h-11 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
            </div>
          </div>

          <div className="space-y-5 border-t border-slate-200 pt-8">
            <div className="h-6 w-40 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
            <div className="h-11 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="h-11 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
              <div className="h-11 animate-pulse rounded-md bg-slate-100 motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileWorkspace() {
  const router = useRouter();

  const [loadState, setLoadState] = React.useState<LoadState>("loading");
  const [loadError, setLoadError] = React.useState<string>("");
  const [reloadKey, setReloadKey] = React.useState<number>(0);
  const [user, setUser] = React.useState<UserProfileDTO | null>(null);
  const [confirmingLogout, setConfirmingLogout] = React.useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState<boolean>(false);

  const cancelLogoutRef = React.useRef<HTMLButtonElement>(null);
  const logoutTriggerRef = React.useRef<HTMLButtonElement>(null);
  const hasOpenedLogoutConfirmRef = React.useRef<boolean>(false);

  const [profileValues, setProfileValues] = React.useState<ProfileFormValues>({
    fullName: "",
    phoneNumber: "",
  });
  const [profileErrors, setProfileErrors] = React.useState<ProfileFormErrors>(
    {}
  );
  const [profileSuccess, setProfileSuccess] = React.useState<string>("");
  const [isSavingProfile, setIsSavingProfile] = React.useState<boolean>(false);
  const [profileErrorFocusKey, setProfileErrorFocusKey] =
    React.useState<number>(0);

  const [passwordValues, setPasswordValues] =
    React.useState<PasswordFormValues>({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
  const [passwordErrors, setPasswordErrors] =
    React.useState<PasswordFormErrors>({});
  const [passwordSuccess, setPasswordSuccess] = React.useState<string>("");
  const [isSavingPassword, setIsSavingPassword] =
    React.useState<boolean>(false);
  const [passwordResetCount, setPasswordResetCount] = React.useState<number>(0);
  const [passwordErrorFocusKey, setPasswordErrorFocusKey] =
    React.useState<number>(0);

  React.useEffect(() => {
    if (confirmingLogout) {
      hasOpenedLogoutConfirmRef.current = true;
      cancelLogoutRef.current?.focus();
    } else if (hasOpenedLogoutConfirmRef.current) {
      hasOpenedLogoutConfirmRef.current = false;
      logoutTriggerRef.current?.focus();
    }
  }, [confirmingLogout]);

  React.useEffect(() => {
    if (!confirmingLogout) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoggingOut) {
        setConfirmingLogout(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmingLogout, isLoggingOut]);

  const handleRetryLoad = () => {
    setLoadState("loading");
    setLoadError("");
    setReloadKey((prev) => prev + 1);
  };

  React.useEffect(() => {
    const controller = new AbortController();

    const syncProfile = async () => {
      try {
        const response = await fetch("/api/me", {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        if (response.status === 401) {
          notifyAuthChanged();
          setLoadState("unauthenticated");
          router.replace("/login");
          return;
        }

        const parsed: unknown = await response.json();

        if (response.status === 403) {
          notifyAuthChanged();
        }

        if (!response.ok || !isMeSuccessResponse(parsed)) {
          setLoadError(
            extractErrorMessage(parsed, "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้ในขณะนี้")
          );
          setLoadState("error");
          return;
        }

        const nextUser = parsed.data.user;
        setUser(nextUser);
        setProfileValues({
          fullName: nextUser.full_name,
          phoneNumber: nextUser.phone_number,
        });
        setLoadState("ready");
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setLoadError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง");
        setLoadState("error");
      }
    };

    void syncProfile();

    return () => {
      controller.abort();
    };
  }, [router, reloadKey]);

  const isProfileDirty =
    user !== null &&
    (profileValues.fullName.trim() !== user.full_name ||
      normalizePhone(profileValues.phoneNumber) !== user.phone_number);

  const hasPasswordInput =
    passwordValues.currentPassword.length > 0 ||
    passwordValues.newPassword.length > 0 ||
    passwordValues.confirmPassword.length > 0;

  const hasUnsavedChanges = isProfileDirty || hasPasswordInput;

  React.useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleProfileFieldChange =
    (field: keyof ProfileFormValues) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;
      setProfileValues((prev) => ({ ...prev, [field]: nextValue }));
      if (profileErrors[field] || profileErrors.form) {
        setProfileErrors((prev) => ({
          ...prev,
          [field]: undefined,
          form: undefined,
        }));
      }
      if (profileSuccess) {
        setProfileSuccess("");
      }
    };

  const handleResetProfile = () => {
    if (!user) return;
    setProfileValues({
      fullName: user.full_name,
      phoneNumber: user.phone_number,
    });
    setProfileErrors({});
    setProfileSuccess("");
  };

  const handleProfileSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!user || !user.status) return;

    const validationErrors = validateProfileValues(profileValues);
    if (Object.keys(validationErrors).length > 0) {
      setProfileErrors(validationErrors);
      setProfileSuccess("");
      setProfileErrorFocusKey((prev) => prev + 1);
      return;
    }

    setProfileErrors({});
    setProfileSuccess("");
    setIsSavingProfile(true);

    try {
      const response = await fetch("/api/me", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: profileValues.fullName.trim(),
          phone_number: normalizePhone(profileValues.phoneNumber),
        }),
      });

      if (response.status === 401) {
        notifyAuthChanged();
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        notifyAuthChanged();
      }

      const parsed: unknown = await response.json();
      if (!response.ok || !isMeSuccessResponse(parsed)) {
        setProfileErrors({
          form: extractErrorMessage(
            parsed,
            "ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่"
          ),
        });
        setProfileErrorFocusKey((prev) => prev + 1);
        return;
      }

      const updatedUser = parsed.data.user;
      setUser(updatedUser);
      setProfileValues({
        fullName: updatedUser.full_name,
        phoneNumber: updatedUser.phone_number,
      });
      setProfileSuccess("บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");
      notifyAuthChanged();
    } catch {
      setProfileErrors({
        form: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง",
      });
      setProfileErrorFocusKey((prev) => prev + 1);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordFieldChange =
    (field: keyof PasswordFormValues) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.target.value;
      setPasswordValues((prev) => ({ ...prev, [field]: nextValue }));
      if (passwordErrors[field] || passwordErrors.form) {
        setPasswordErrors((prev) => ({
          ...prev,
          [field]: undefined,
          form: undefined,
        }));
      }
      if (passwordSuccess) {
        setPasswordSuccess("");
      }
    };

  const handleResetPassword = () => {
    setPasswordValues({
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setPasswordErrors({});
    setPasswordSuccess("");
    setPasswordResetCount((prev) => prev + 1);
  };

  const handlePasswordSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    if (!user || !user.status) return;

    const validationErrors = validatePasswordValues(passwordValues);
    if (Object.keys(validationErrors).length > 0) {
      setPasswordErrors(validationErrors);
      setPasswordSuccess("");
      setPasswordErrorFocusKey((prev) => prev + 1);
      return;
    }

    setPasswordErrors({});
    setPasswordSuccess("");
    setIsSavingPassword(true);

    try {
      const response = await fetch("/api/me/password", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          current_password: passwordValues.currentPassword,
          new_password: passwordValues.newPassword,
        }),
      });

      if (response.status === 401) {
        notifyAuthChanged();
        router.replace("/login");
        return;
      }

      if (response.status === 403) {
        notifyAuthChanged();
      }

      const parsed: unknown = await response.json();
      if (!response.ok) {
        setPasswordErrors({
          form: extractErrorMessage(
            parsed,
            "ไม่สามารถเปลี่ยนรหัสผ่านได้ กรุณาลองใหม่"
          ),
        });
        setPasswordErrorFocusKey((prev) => prev + 1);
        return;
      }

      setPasswordValues({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordResetCount((prev) => prev + 1);
      setPasswordSuccess("เปลี่ยนรหัสผ่านเรียบร้อยแล้ว");
    } catch {
      setPasswordErrors({
        form: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่อีกครั้ง",
      });
      setPasswordErrorFocusKey((prev) => prev + 1);
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      notifyAuthChanged();
      router.push("/");
      router.refresh();
    }
  };

  if (loadState === "loading") {
    return <ProfileSkeleton />;
  }

  if (loadState === "unauthenticated") {
    return (
      <div
        role="status"
        className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white px-6 py-16 text-center"
      >
        <Loader2
          className="size-7 animate-spin text-brand-blue"
          aria-hidden="true"
        />
        <p className="mt-4 font-primary text-base font-semibold text-slate-900">
          กำลังพาไปยังหน้าเข้าสู่ระบบ...
        </p>
      </div>
    );
  }

  if (loadState === "error" || !user) {
    return (
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div>
            <h1 className="font-primary text-lg font-bold text-slate-900">
              โหลดข้อมูลโปรไฟล์ไม่สำเร็จ
            </h1>
            <p className="mt-1 font-secondary text-sm text-slate-600">
              {loadError}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={handleRetryLoad}
          className="h-11 rounded-md px-5"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          <span>ลองโหลดใหม่อีกครั้ง</span>
        </Button>
      </div>
    );
  }

  const isAccountSuspended = !user.status;

  return (
    <div className="space-y-8">
      <ProfilePageHeader isDirty={hasUnsavedChanges} />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-12">
        <ProfileIdentityHeader user={user} />

        <div className="space-y-8">
          {isAccountSuspended ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50/80 p-4 font-secondary text-sm text-red-900"
            >
              <TriangleAlert
                className="mt-0.5 size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  บัญชีนี้ถูกระงับการใช้งานชั่วคราว
                </p>
                <p className="mt-0.5 text-red-800">
                  ระบบปิดการแก้ไขข้อมูลส่วนตัวและรหัสผ่านชั่วคราว กรุณาติดต่อเจ้าหน้าที่ดูแลสนามหรือผู้ดูแลระบบเพื่อขอเปิดใช้งานบัญชี
                </p>
              </div>
            </div>
          ) : null}

          <ProfileDetailsForm
            values={profileValues}
            errors={profileErrors}
            successMessage={profileSuccess}
            isDirty={isProfileDirty}
            isSaving={isSavingProfile}
            isAccountSuspended={isAccountSuspended}
            errorFocusKey={profileErrorFocusKey}
            onFieldChange={handleProfileFieldChange}
            onReset={handleResetProfile}
            onSubmit={handleProfileSubmit}
          />

          <ProfilePasswordForm
            values={passwordValues}
            errors={passwordErrors}
            successMessage={passwordSuccess}
            isSaving={isSavingPassword}
            isAccountSuspended={isAccountSuspended}
            resetSignal={passwordResetCount}
            errorFocusKey={passwordErrorFocusKey}
            onFieldChange={handlePasswordFieldChange}
            onReset={handleResetPassword}
            onSubmit={handlePasswordSubmit}
          />

          {/* Account Session & Inline Sign-Out Confirmation */}
          <section
            aria-labelledby="profile-session-heading"
            className="border-t border-slate-200 pt-8"
          >
            {confirmingLogout ? (
              <div
                role="alert"
                className="flex flex-col gap-4 rounded-lg border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div>
                  <h2
                    id="profile-session-heading"
                    className="scroll-mt-28 font-primary text-xl font-bold tracking-tight text-slate-900"
                  >
                    ต้องการออกจากระบบบนอุปกรณ์นี้ใช่หรือไม่?
                  </h2>
                  <p className="mt-1 font-secondary text-sm text-slate-600">
                    {hasUnsavedChanges
                      ? "คุณมีข้อมูลที่ยังไม่ได้บันทึก และการออกจากระบบจะทำให้ข้อมูลที่กรอกค้างไว้หายไป"
                      : "หากออกจากระบบแล้ว จะต้องเข้าสู่ระบบใหม่อีกครั้งเมื่อใช้งานครั้งถัดไป"}
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:shrink-0 sm:items-center">
                  <Button
                    ref={cancelLogoutRef}
                    type="button"
                    variant="outline"
                    disabled={isLoggingOut}
                    onClick={() => setConfirmingLogout(false)}
                    className="h-11 w-full rounded-md px-4 sm:w-auto"
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isLoggingOut}
                    onClick={() => void handleLogout()}
                    className="h-11 w-full rounded-md px-5 sm:w-auto"
                  >
                    {isLoggingOut ? (
                      <>
                        <Loader2
                          className="size-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>กำลังออกจากระบบ...</span>
                      </>
                    ) : (
                      <>
                        <LogOut className="size-4" aria-hidden="true" />
                        <span>ยืนยันออกจากระบบ</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2
                    id="profile-session-heading"
                    className="scroll-mt-28 font-primary text-xl font-bold tracking-tight text-slate-900"
                  >
                    ออกจากระบบบนอุปกรณ์นี้
                  </h2>
                  <p className="mt-1 font-secondary text-sm text-slate-600">
                    ออกจากระบบบนอุปกรณ์นี้ทันที หากใช้งานบนเครื่องสาธารณะหรือเครื่องร่วมกับผู้อื่น ควรออกจากระบบทุกครั้ง
                  </p>
                </div>

                <Button
                  ref={logoutTriggerRef}
                  type="button"
                  variant="destructive"
                  disabled={isLoggingOut}
                  onClick={() => setConfirmingLogout(true)}
                  className="h-11 w-full shrink-0 rounded-md px-5 sm:w-auto"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default ProfileWorkspace;
