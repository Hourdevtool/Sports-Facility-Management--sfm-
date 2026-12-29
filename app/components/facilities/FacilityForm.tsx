"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  Trash2,
  TriangleAlert,
  Upload,
  Users,
  Wrench,
  X,
} from "lucide-react";

import {
  createEditableTimeSlotKey,
  FacilityTimeSlotsEditor,
  toFacilityTimeSlotInputs,
  type EditableFacilityTimeSlot,
} from "@/app/components/facilities/FacilityTimeSlotsEditor";
import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  findInvalidRangeSlotKeys,
  findOverlappingSlotKeys,
} from "@/lib/facilities/time-slots";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  DEFAULT_ADMIN_FACILITY_PERMISSIONS,
  type FacilityFormPermissions,
  type FacilityFormValues,
  type FacilityItemDTO,
  type FacilityStaffMemberDTO,
  type FacilityStatus,
} from "@/types/facility";

interface FormErrors {
  name?: string;
  sportType?: string;
  maxPlayers?: string;
  timeSlots?: string;
  staffId?: string;
  image?: string;
}

export interface FacilityFormProps {
  readonly editingFacility: FacilityItemDTO | null;
  readonly existingSportTypes: readonly string[];
  readonly staffOptions?: readonly FacilityStaffMemberDTO[];
  readonly assignedFacilitiesByStaffId?: ReadonlyMap<string, readonly string[]>;
  readonly permissions?: FacilityFormPermissions;
  readonly isSubmitting: boolean;
  readonly onSubmit: (values: FacilityFormValues) => Promise<boolean>;
  readonly onCancel: () => void;
}

const INPUT_CLASS =
  "h-10 rounded-lg border-slate-200/90 bg-white px-3 font-secondary text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/15";

const CAPACITY_PRESETS = [4, 10, 14, 22, 30] as const;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const EMPTY_STAFF_MAP: ReadonlyMap<string, readonly string[]> = new Map();

function buildInitialEditableSlots(
  editingFacility: FacilityItemDTO | null
): readonly EditableFacilityTimeSlot[] {
  // แปลงช่วงเวลาจากข้อมูลสนามเดิมเป็น state สำหรับแก้ไข หรือสร้างค่าเริ่มต้นเมื่อเพิ่มสนามใหม่
  if (editingFacility && editingFacility.timeSlots.length > 0) {
    return editingFacility.timeSlots.map((slot) => ({
      clientKey: `existing-${slot.id}`,
      id: slot.id,
      openTime: slot.openTime,
      closeTime: slot.closeTime,
      isActive: slot.isActive,
      hasBookings: slot.hasBookings,
    }));
  }

  return [
    {
      clientKey: createEditableTimeSlotKey(),
      id: null,
      openTime: "06:00",
      closeTime: "12:00",
      isActive: true,
      hasBookings: false,
    },
    {
      clientKey: createEditableTimeSlotKey(),
      id: null,
      openTime: "16:00",
      closeTime: "21:00",
      isActive: true,
      hasBookings: false,
    },
  ];
}

export function FacilityForm({
  editingFacility,
  existingSportTypes,
  staffOptions = [],
  assignedFacilitiesByStaffId = EMPTY_STAFF_MAP,
  permissions = DEFAULT_ADMIN_FACILITY_PERMISSIONS,
  isSubmitting,
  onSubmit,
  onCancel,
}: FacilityFormProps) {
  // ฟอร์มกลางสำหรับสร้างและแก้ไขข้อมูลสนามกีฬา ใช้ซ้ำได้ทั้งฝั่งคณะกรรมการและเจ้าหน้าที่ตาม permissions
  const isEditing = editingFacility !== null;

  const [name, setName] = React.useState<string>(editingFacility?.name ?? "");
  const [sportType, setSportType] = React.useState<string>(
    editingFacility?.sportType ?? ""
  );
  const [sportDropdownOpen, setSportDropdownOpen] =
    React.useState<boolean>(false);
  const sportBoxRef = React.useRef<HTMLDivElement | null>(null);
  const [maxPlayersRaw, setMaxPlayersRaw] = React.useState<string>(
    String(editingFacility?.maxPlayers ?? 12)
  );
  const [timeSlots, setTimeSlots] = React.useState<
    readonly EditableFacilityTimeSlot[]
  >(() => buildInitialEditableSlots(editingFacility));
  const [status, setStatus] = React.useState<FacilityStatus>(
    editingFacility?.status ?? "open"
  );
  const [imagePreviewUrl, setImagePreviewUrl] = React.useState<string | null>(
    editingFacility?.imageUrl ?? null
  );
  const [persistedImageUrl, setPersistedImageUrl] = React.useState<
    string | null
  >(editingFacility?.imageUrl ?? null);
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = React.useState<boolean>(false);

  const [staffId, setStaffId] = React.useState<string | null>(
    editingFacility?.staffId ?? null
  );
  const [staffPickerOpen, setStaffPickerOpen] = React.useState<boolean>(false);

  const [errors, setErrors] = React.useState<FormErrors>({});
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const objectUrlRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    // คืนหน่วยความจำ Object URL ของรูปภาพพรีวิวเมื่อปิดฟอร์ม
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  React.useEffect(() => {
    // ปิดรายการเลือกประเภทกีฬาเมื่อคลิกนอกกรอบ
    if (!sportDropdownOpen) return;
    const handleOutside = (event: MouseEvent) => {
      // ตรวจสอบว่าคลิกนอกกล่องประเภทกีฬาหรือไม่
      if (
        sportBoxRef.current &&
        !sportBoxRef.current.contains(event.target as Node)
      ) {
        setSportDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [sportDropdownOpen]);

  const filteredSportTypes = React.useMemo(() => {
    const keyword = sportType.trim().toLowerCase();
    if (!keyword) return existingSportTypes;
    return existingSportTypes.filter((item) =>
      item.toLowerCase().includes(keyword)
    );
  }, [existingSportTypes, sportType]);

  const trimmedSportType = sportType.trim();
  const hasExactSportMatch = React.useMemo(
    () =>
      existingSportTypes.some(
        (item) => item.toLowerCase() === trimmedSportType.toLowerCase()
      ),
    [existingSportTypes, trimmedSportType]
  );

  const selectedStaff = React.useMemo(() => {
    if (!staffId) return null;
    const found = staffOptions.find((member) => member.id === staffId);
    if (found) return found;
    if (editingFacility && editingFacility.staffId === staffId) {
      return {
        id: staffId,
        fullName: editingFacility.staffName ?? "เจ้าหน้าที่ที่รับผิดชอบ",
        username: "",
      };
    }
    return null;
  }, [staffId, staffOptions, editingFacility]);

  const availableStaffToPick = React.useMemo(
    () => staffOptions.filter((member) => member.id !== staffId),
    [staffOptions, staffId]
  );

  const handleFileSelection = React.useCallback(
    (file: File | null) => {
      // ตรวจสอบชนิดและขนาดไฟล์รูปภาพสนามก่อนสร้างพรีวิว
      if (!file || !permissions.canEditMedia) return;

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setErrors((prev) => ({
          ...prev,
          image: "รองรับเฉพาะไฟล์ PNG, JPG หรือ WebP เท่านั้น",
        }));
        return;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        setErrors((prev) => ({
          ...prev,
          image: "ขนาดไฟล์ต้องไม่เกิน 10 MB",
        }));
        return;
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const nextObjectUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextObjectUrl;
      setImagePreviewUrl(nextObjectUrl);
      setImageFile(file);
      setErrors((prev) => ({ ...prev, image: undefined }));
    },
    [permissions.canEditMedia]
  );

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    // รับไฟล์รูปภาพจากการลากมาวางในกล่องอัปโหลด
    event.preventDefault();
    setIsDraggingFile(false);
    if (!permissions.canEditMedia) return;
    const file = event.dataTransfer.files[0] ?? null;
    handleFileSelection(file);
  };

  const handleRemoveImage = () => {
    // ล้างรูปภาพพรีวิวและไฟล์ที่เลือกออก
    if (!permissions.canEditMedia) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setImagePreviewUrl(null);
    setPersistedImageUrl(null);
    setImageFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSelectStaff = (member: FacilityStaffMemberDTO) => {
    // เลือกเจ้าหน้าที่ดูแลสนาม โดยกันไม่ให้เลือกคนที่ดูแลสนามอื่นอยู่แล้ว
    if (!permissions.canAssignStaff) return;
    const otherFacilities = assignedFacilitiesByStaffId.get(member.id);
    if (otherFacilities && otherFacilities.length > 0) {
      notify.warning(`${member.fullName} ดูแลสนามอื่นอยู่แล้ว`, {
        description: `กำลังดูแล: ${otherFacilities.join(", ")} — กรุณาเปลี่ยนเจ้าหน้าที่สนามเดิมให้ว่างก่อน`,
      });
      return;
    }

    setStaffId(member.id);
    setStaffPickerOpen(false);
    if (errors.staffId) {
      setErrors((prev) => ({ ...prev, staffId: undefined }));
    }
  };

  const freeStaffCount = React.useMemo(
    () =>
      availableStaffToPick.filter(
        (member) => !(assignedFacilitiesByStaffId.get(member.id)?.length)
      ).length,
    [availableStaffToPick, assignedFacilitiesByStaffId]
  );

  const isSelectedStaffSuspended =
    Boolean(editingFacility) &&
    editingFacility?.staffId === staffId &&
    editingFacility?.staffStatus === "suspended";

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    // ตรวจสอบความถูกต้องของข้อมูลสนามและทุกช่วงเวลาก่อนส่งบันทึก
    event.preventDefault();

    const nextErrors: FormErrors = {};
    const trimmedName = name.trim();
    const parsedMaxPlayers = Number.parseInt(maxPlayersRaw.trim(), 10);

    if (permissions.canEditBasicInfo) {
      if (trimmedName.length < 2) {
        nextErrors.name = "กรุณากรอกชื่อสนามอย่างน้อย 2 ตัวอักษร";
      }
      if (!sportType.trim()) {
        nextErrors.sportType = "กรุณาเลือกประเภทกีฬา";
      }
    }

    if (permissions.canEditMaxPlayers) {
      if (
        !Number.isInteger(parsedMaxPlayers) ||
        parsedMaxPlayers < 1 ||
        parsedMaxPlayers > 500
      ) {
        nextErrors.maxPlayers = "กรุณาระบุจำนวนผู้ใช้สูงสุดระหว่าง 1–500 คน";
      }
    }

    if (permissions.canEditTimeSlots || permissions.canToggleSlotStatus) {
      const invalidRange = findInvalidRangeSlotKeys(timeSlots);
      const overlaps = findOverlappingSlotKeys(timeSlots);

      if (timeSlots.length === 0) {
        nextErrors.timeSlots = "กรุณากำหนดอย่างน้อย 1 ช่วงเวลาเปิดให้บริการ";
      } else if (invalidRange.size > 0) {
        nextErrors.timeSlots =
          "มีช่วงเวลาที่เวลาปิดไม่ได้อยู่หลังเวลาเปิด กรุณาตรวจสอบอีกครั้ง";
      } else if (overlaps.size > 0) {
        nextErrors.timeSlots =
          "มีช่วงเวลาที่ซ้อนทับกัน กรุณาปรับช่วงเวลาไม่ให้ชนกัน";
      }
    }

    if (permissions.canAssignStaff) {
      if (isSelectedStaffSuspended) {
        nextErrors.staffId =
          "เจ้าหน้าที่ที่เลือกถูกระงับสิทธิ์ กรุณาเปลี่ยนเป็นเจ้าหน้าที่ที่ใช้งานอยู่หรือเว้นว่างไว้";
      } else if (
        staffId !== null &&
        (assignedFacilitiesByStaffId.get(staffId)?.length ?? 0) > 0
      ) {
        nextErrors.staffId =
          "เจ้าหน้าที่คนนี้ดูแลสนามอื่นอยู่แล้ว กรุณาเปลี่ยนเจ้าหน้าที่สนามเดิมให้ว่างก่อน";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});

    await onSubmit({
      name: trimmedName,
      sportType: sportType.trim(),
      maxPlayers: Number.isInteger(parsedMaxPlayers) ? parsedMaxPlayers : 1,
      timeSlots: toFacilityTimeSlotInputs(timeSlots),
      status,
      imageUrl: persistedImageUrl,
      imageFile,
      staffId,
    });
  };

  return (
    <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-5">
      {/* ข้อมูลพื้นฐานของสนาม */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="facility-name"
            className="font-secondary text-xs font-medium text-slate-700"
          >
            ชื่อสนาม <span className="text-destructive">*</span>
          </Label>
          <Input
            id="facility-name"
            value={name}
            disabled={!permissions.canEditBasicInfo}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) {
                setErrors((prev) => ({ ...prev, name: undefined }));
              }
            }}
            placeholder="เช่น สนามฟุตบอลหญ้าเทียม A"
            aria-invalid={Boolean(errors.name)}
            className={INPUT_CLASS}
          />
          {errors.name ? (
            <p className="font-secondary text-xs text-destructive">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div ref={sportBoxRef} className="relative space-y-1.5">
            <Label
              htmlFor="facility-sport-type"
              className="font-secondary text-xs font-medium text-slate-700"
            >
              ประเภทกีฬา <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Input
                id="facility-sport-type"
                role="combobox"
                aria-expanded={sportDropdownOpen}
                aria-autocomplete="list"
                aria-invalid={Boolean(errors.sportType)}
                value={sportType}
                disabled={!permissions.canEditBasicInfo}
                onFocus={() => {
                  if (
                    permissions.canEditBasicInfo &&
                    existingSportTypes.length > 0
                  ) {
                    setSportDropdownOpen(true);
                  }
                }}
                onChange={(e) => {
                  setSportType(e.target.value);
                  if (existingSportTypes.length > 0 || e.target.value.trim()) {
                    setSportDropdownOpen(true);
                  }
                  if (errors.sportType) {
                    setErrors((prev) => ({ ...prev, sportType: undefined }));
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSportDropdownOpen(false);
                  }
                }}
                placeholder="พิมพ์ประเภทกีฬา เช่น ฟุตบอล"
                className={cn(
                  INPUT_CLASS,
                  existingSportTypes.length > 0 && "pr-9"
                )}
              />
              {permissions.canEditBasicInfo && existingSportTypes.length > 0 ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="แสดงประเภทกีฬาที่มีอยู่แล้ว"
                  onClick={() => setSportDropdownOpen((prev) => !prev)}
                  className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <ChevronDown
                    className={cn(
                      "size-4 transition-transform duration-150",
                      sportDropdownOpen && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>

            {permissions.canEditBasicInfo &&
            sportDropdownOpen &&
            (filteredSportTypes.length > 0 ||
              (trimmedSportType.length > 0 && !hasExactSportMatch)) ? (
              <div
                role="listbox"
                aria-label="รายการประเภทกีฬาที่เคยเพิ่ม"
                className="absolute top-full right-0 left-0 z-30 mt-1 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-md"
              >
                {filteredSportTypes.map((option) => {
                  const isSelected =
                    option.toLowerCase() === trimmedSportType.toLowerCase();
                  return (
                    <button
                      key={option}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSportType(option);
                        setSportDropdownOpen(false);
                        if (errors.sportType) {
                          setErrors((prev) => ({
                            ...prev,
                            sportType: undefined,
                          }));
                        }
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left font-secondary text-sm transition-colors",
                        isSelected
                          ? "bg-blue-50/80 font-medium text-brand-blue"
                          : "text-slate-700 hover:bg-slate-100/80"
                      )}
                    >
                      <span className="truncate">{option}</span>
                      {isSelected ? (
                        <Check
                          className="size-4 shrink-0 text-brand-blue"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}

                {trimmedSportType.length > 0 && !hasExactSportMatch ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSportType(trimmedSportType);
                      setSportDropdownOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-2 text-left font-secondary text-xs font-medium text-brand-blue transition-colors hover:bg-blue-50/70"
                  >
                    <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      เพิ่มประเภทใหม่ &ldquo;{trimmedSportType}&rdquo;
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}

            {errors.sportType ? (
              <p className="font-secondary text-xs text-destructive">
                {errors.sportType}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="facility-max-players"
              className="font-secondary text-xs font-medium text-slate-700"
            >
              จำนวนผู้ใช้สูงสุด (คน) <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <Users
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id="facility-max-players"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                value={maxPlayersRaw}
                disabled={!permissions.canEditMaxPlayers}
                onChange={(e) => {
                  setMaxPlayersRaw(e.target.value);
                  if (errors.maxPlayers) {
                    setErrors((prev) => ({ ...prev, maxPlayers: undefined }));
                  }
                }}
                placeholder="22"
                aria-invalid={Boolean(errors.maxPlayers)}
                className={cn(INPUT_CLASS, "pr-11 pl-9 tabular-nums")}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-secondary text-xs text-slate-400">
                คน
              </span>
            </div>
            {errors.maxPlayers ? (
              <p className="font-secondary text-xs text-destructive">
                {errors.maxPlayers}
              </p>
            ) : null}
          </div>
        </div>

        {permissions.canEditMaxPlayers ? (
          <div className="-mt-1 flex flex-wrap items-center gap-1.5">
            <span className="font-secondary text-xs text-slate-400">
              ความจุแนะนำ:
            </span>
            {CAPACITY_PRESETS.map((preset) => {
              const active = maxPlayersRaw === String(preset);
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setMaxPlayersRaw(String(preset));
                    if (errors.maxPlayers) {
                      setErrors((prev) => ({ ...prev, maxPlayers: undefined }));
                    }
                  }}
                  className={cn(
                    "cursor-pointer rounded-md border px-2 py-0.5 font-secondary text-xs transition-colors tabular-nums",
                    active
                      ? "border-brand-blue bg-blue-50 font-medium text-brand-blue"
                      : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100"
                  )}
                >
                  {preset} คน
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* จัดการหลายช่วงเวลาเปิดให้บริการ */}
      <div className="border-t border-slate-200/80 pt-4">
        <FacilityTimeSlotsEditor
          slots={timeSlots}
          onChange={(next) => {
            setTimeSlots(next);
            if (errors.timeSlots) {
              setErrors((prev) => ({ ...prev, timeSlots: undefined }));
            }
          }}
          canEditSchedule={permissions.canEditTimeSlots}
          canToggleStatus={permissions.canToggleSlotStatus}
          errorMessage={errors.timeSlots}
        />
      </div>

      {/* สถานะสนามหลัก */}
      <div className="space-y-1.5 border-t border-slate-200/80 pt-4">
        <Label className="font-secondary text-xs font-medium text-slate-700">
          สถานะสนาม
        </Label>
        <div
          role="radiogroup"
          aria-label="สถานะสนาม"
          className="grid grid-cols-2 gap-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={status === "open"}
            disabled={!permissions.canEditStatus}
            onClick={() => setStatus("open")}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border font-secondary text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              status === "open"
                ? "border-emerald-300 bg-emerald-50/80 text-emerald-800"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>เปิดให้บริการ</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={status === "maintenance"}
            disabled={!permissions.canEditStatus}
            onClick={() => setStatus("maintenance")}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border font-secondary text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              status === "maintenance"
                ? "border-gold-300 bg-gold-50 text-gold-900"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            <Wrench className="size-4" aria-hidden="true" />
            <span>ปิดปรับปรุง</span>
          </button>
        </div>
      </div>

      {/* อัปโหลดรูปสนาม */}
      <div className="space-y-1.5 border-t border-slate-200/80 pt-4">
        <Label className="font-secondary text-xs font-medium text-slate-700">
          รูปภาพสนาม
        </Label>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={!permissions.canEditMedia}
          className="hidden"
          onChange={(e) => handleFileSelection(e.target.files?.[0] ?? null)}
        />

        {imagePreviewUrl ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreviewUrl}
                alt={name ? `รูปภาพ${name}` : "ตัวอย่างรูปภาพสนาม"}
                className="size-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 bg-white px-3 py-2">
              <span className="truncate font-secondary text-xs text-slate-600">
                {imageFile?.name ?? "รูปภาพสนามปัจจุบัน"}
              </span>
              {permissions.canEditMedia ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-7 rounded-md border-slate-200 px-2.5 text-xs"
                  >
                    เปลี่ยนรูป
                  </Button>
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    aria-label="ลบรูปภาพสนาม"
                    className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : permissions.canEditMedia ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
              isDraggingFile
                ? "border-brand-blue bg-blue-50/90"
                : "border-brand-blue/45 bg-blue-50/45 hover:border-brand-blue hover:bg-blue-50/75"
            )}
          >
            <div className="flex size-9 items-center justify-center rounded-lg bg-white text-brand-blue shadow-xs">
              <Upload className="size-4" aria-hidden="true" />
            </div>
            <p className="mt-2 font-primary text-xs font-semibold text-brand-blue">
              อัปโหลดรูปสนาม
            </p>
            <p className="mt-0.5 font-secondary text-xs text-slate-500">
              PNG / JPG / WebP ไม่เกิน 10MB ต่อไฟล์
            </p>
          </div>
        ) : (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-secondary text-xs text-slate-500">
            ยังไม่มีรูปภาพสนาม
          </p>
        )}

        {errors.image ? (
          <p className="font-secondary text-xs text-destructive">
            {errors.image}
          </p>
        ) : null}
      </div>

      {/* เจ้าหน้าที่ดูแลสนาม (แสดงเฉพาะบทบาทที่ได้รับสิทธิ์มอบหมายผู้ดูแล) */}
      {permissions.canAssignStaff ? (
        <div className="space-y-2 border-t border-slate-200/80 pt-4">
          <Label className="font-secondary text-xs font-medium text-slate-700">
            เจ้าหน้าที่ดูแลสนาม{" "}
            <span className="font-normal text-slate-400">(เว้นว่างได้)</span>
          </Label>

          <div className="flex flex-wrap items-center gap-1.5">
            {selectedStaff ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-blue-50/80 py-1 pr-2 pl-3 font-secondary text-xs font-medium text-brand-blue">
                <span>{selectedStaff.fullName}</span>
                <button
                  type="button"
                  onClick={() => setStaffId(null)}
                  aria-label={`นำ ${selectedStaff.fullName} ออกจากการดูแลสนาม`}
                  className="inline-flex size-4 cursor-pointer items-center justify-center rounded-full text-brand-blue/70 transition-colors hover:bg-blue-200/60 hover:text-brand-blue"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ) : null}

            {availableStaffToPick.length > 0 ? (
              <button
                type="button"
                onClick={() => setStaffPickerOpen((prev) => !prev)}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-blue-200/90 bg-white px-2.5 font-secondary text-xs font-medium text-brand-blue transition-colors hover:bg-blue-50"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>
                  {selectedStaff ? "เปลี่ยนเจ้าหน้าที่" : "เลือกเจ้าหน้าที่"}
                </span>
              </button>
            ) : null}
          </div>

          {staffPickerOpen && availableStaffToPick.length > 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2">
              <p className="px-2 pb-1.5 font-secondary text-xs font-medium text-slate-500">
                เลือกเจ้าหน้าที่ที่ว่าง (1 เจ้าหน้าที่ต่อ 1 สนาม)
              </p>
              <div className="max-h-44 space-y-1 overflow-y-auto">
                {availableStaffToPick.map((member) => {
                  const otherFacilities =
                    assignedFacilitiesByStaffId.get(member.id) ?? [];
                  const isBusy = otherFacilities.length > 0;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSelectStaff(member)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors",
                        isBusy
                          ? "cursor-not-allowed bg-slate-100/70 opacity-65"
                          : "cursor-pointer hover:bg-white"
                      )}
                    >
                      <div className="min-w-0">
                        <span
                          className={cn(
                            "block truncate font-secondary text-xs font-medium",
                            isBusy ? "text-slate-500" : "text-slate-800"
                          )}
                        >
                          {member.fullName}
                        </span>
                        {isBusy ? (
                          <span className="mt-0.5 block truncate font-secondary text-xs text-gold-800">
                            ดูแลอยู่: {otherFacilities.join(", ")} (ไม่ว่าง)
                          </span>
                        ) : (
                          <span className="mt-0.5 block font-secondary text-xs text-emerald-700">
                            ว่าง · สามารถมอบหมายได้
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-xs text-slate-400">
                        @{member.username}
                      </span>
                    </button>
                  );
                })}
              </div>
              {freeStaffCount === 0 ? (
                <p className="mt-2 border-t border-slate-200/80 px-2 pt-2 font-secondary text-xs text-slate-500">
                  เจ้าหน้าที่ทุกคนมีสนามที่ดูแลครบแล้ว
                  กรุณาเปลี่ยนผู้ดูแลสนามเดิมให้ว่างก่อนหรือเพิ่มเจ้าหน้าที่ใหม่
                </p>
              ) : null}
            </div>
          ) : null}

          {isSelectedStaffSuspended && selectedStaff ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-destructive"
            >
              <TriangleAlert
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <p className="font-secondary text-xs leading-relaxed">
                {selectedStaff.fullName} ถูกระงับสิทธิ์การใช้งาน
                กรุณาเปลี่ยนผู้ดูแลสนามเป็นเจ้าหน้าที่ที่ใช้งานอยู่
              </p>
            </div>
          ) : null}

          {staffOptions.length === 0 ? (
            <p className="font-secondary text-xs text-slate-500">
              ยังไม่มีบัญชีเจ้าหน้าที่ที่ใช้งานอยู่ในระบบ
              กรุณาเพิ่มเจ้าหน้าที่ก่อนสร้างสนาม
            </p>
          ) : !selectedStaff ? (
            <p className="font-secondary text-xs text-slate-400">
              ยังไม่ได้เลือกเจ้าหน้าที่ดูแลสนามนี้
            </p>
          ) : null}

          {errors.staffId ? (
            <p className="font-secondary text-xs text-destructive">
              {errors.staffId}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Footer Actions */}
      <div className="flex flex-col-reverse gap-2 border-t border-slate-200/80 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={onCancel}
          disabled={isSubmitting}
          className="h-10 w-full rounded-lg border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:w-auto"
        >
          ยกเลิก
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="default"
          disabled={isSubmitting}
          className="h-10 w-full rounded-lg px-5 text-xs font-semibold sm:w-auto"
        >
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          <span>{isEditing ? "บันทึกการแก้ไข" : "เพิ่มสนาม"}</span>
        </Button>
      </div>
    </form>
  );
}
