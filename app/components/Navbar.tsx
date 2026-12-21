"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import gsap from "gsap"
import { Loader2, LogOut, User, UserCog } from "lucide-react"
import { AUTH_CHANGED_EVENT, notifyAuthChanged } from "@/lib/auth/client-events"
import { getUserRoleLabel } from "@/lib/auth/roles"
import { notify } from "@/lib/notify"
import type { UserProfileDTO } from "@/types/auth"
import type { MenuItem } from "@/types/ui/MenuItem"

type AuthStatus = "loading" | "authenticated" | "unauthenticated"

interface MeApiSuccess {
  ok: true
  data: {
    user: UserProfileDTO
  }
}

function isMeApiSuccess(raw: unknown): raw is MeApiSuccess {
  // ตรวจสอบโครงสร้างข้อมูลผู้ใช้ที่ได้รับจาก /api/me
  if (typeof raw !== "object" || raw === null) return false
  const record = raw as Record<string, unknown>
  if (record.ok !== true || typeof record.data !== "object" || record.data === null) {
    return false
  }
  const data = record.data as Record<string, unknown>
  if (typeof data.user !== "object" || data.user === null) return false
  const user = data.user as Record<string, unknown>
  return (
    typeof user.user_id === "string" &&
    typeof user.username === "string" &&
    typeof user.full_name === "string" &&
    typeof user.role === "string"
  )
}

const MENU_LIST: readonly MenuItem[] = [
  { path: "/", name: "หน้าหลัก" },
  { path: "/booking", name: "จองสนาม" },
  { path: "/reportproplem", name: "แจ้งปัญหา" },
  { path: "/news", name: "ประชาสัมพันธ์" },
]

function Navbar() {
  // แถบเมนูนำทางหลักแบบ Dynamic Island พร้อมเมนูผู้ใช้และการจัดการล็อกอิน
  const pathName = usePathname()
  const router = useRouter()
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null)
  const [profileMenuPath, setProfileMenuPath] = useState<string | null>(null)
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading")
  const [currentUser, setCurrentUser] = useState<UserProfileDTO | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false)

  const mobileMenuOpen = mobileMenuPath === pathName
  const profileMenuOpen = profileMenuPath === pathName

  const setMobileMenuOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      // สลับสถานะเปิด/ปิดเมนูบนมือถือโดยผูกกับเส้นทางหน้าปัจจุบัน
      setMobileMenuPath((prevPath) => {
        // คำนวณสถานะเปิดปิดใหม่สำหรับเมนูปัจจุบัน
        const current = prevPath === pathName
        const nextOpen = typeof next === "function" ? next(current) : next
        return nextOpen ? pathName : null
      })
    },
    [pathName]
  )

  const setProfileMenuOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      // สลับสถานะเปิด/ปิดเมนูโปรไฟล์โดยผูกกับเส้นทางหน้าปัจจุบัน
      setProfileMenuPath((prevPath) => {
        // คำนวณสถานะเปิดปิดใหม่สำหรับเมนูโปรไฟล์
        const current = prevPath === pathName
        const nextOpen = typeof next === "function" ? next(current) : next
        return nextOpen ? pathName : null
      })
    },
    [pathName]
  )

  const navRef = useRef<HTMLElement>(null)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const hasMountedRef = useRef<boolean>(false)

  // โหลดสถานะผู้ใช้เมื่อเข้าหน้าเว็บ เปลี่ยนเส้นทาง หรือหลังล็อกอิน/อัปเดตโปรไฟล์
  useEffect(() => {
    // โหลดข้อมูลผู้ใช้ปัจจุบันเมื่อเปลี่ยนหน้าและฟังเหตุการณ์เปลี่ยนแปลงสิทธิ์
    const controller = new AbortController()

    const syncUser = async (signal?: AbortSignal) => {
      // ดึงข้อมูลผู้ใช้จาก /api/me เพื่ออัปเดตสถานะการเข้าสู่ระบบ
      try {
        const response = await fetch("/api/me", {
          method: "GET",
          cache: "no-store",
          signal,
        })

        if (!response.ok) {
          setCurrentUser(null)
          setAuthStatus("unauthenticated")
          return
        }

        const parsed: unknown = await response.json()
        if (isMeApiSuccess(parsed)) {
          setCurrentUser(parsed.data.user)
          setAuthStatus("authenticated")
        } else {
          setCurrentUser(null)
          setAuthStatus("unauthenticated")
        }
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return
        }
        setCurrentUser(null)
        setAuthStatus("unauthenticated")
      }
    }

    void syncUser(controller.signal)

    const handleAuthChanged = () => {
      // โหลดข้อมูลผู้ใช้ใหม่เมื่อมีการเข้าสู่ระบบ ออกจากระบบ หรือแก้ไขโปรไฟล์
      void syncUser()
    }

    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged)
    return () => {
      // ยกเลิกคำขอที่ค้างอยู่และถอดตัวฟังเหตุการณ์ auth
      controller.abort()
      window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged)
    }
  }, [pathName])

  // ปิด Profile Dropdown เมื่อคลิกนอกกรอบหรือกด Escape
  useEffect(() => {
    // ปิดเมนูโปรไฟล์เมื่อคลิกนอกกรอบหรือกดปุ่ม Escape
    if (!profileMenuOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      // ปิดเมนูโปรไฟล์เมื่อคลิกนอกพื้นที่เมนู
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      // ปิดเมนูโปรไฟล์เมื่อกดปุ่ม Escape
      if (event.key === "Escape") {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      // ลบตัวฟังเหตุการณ์คลิกและคีย์บอร์ดเมื่อปิดเมนูหรือถอดคอมโพเนนต์
      document.removeEventListener("mousedown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [profileMenuOpen, setProfileMenuOpen])

  const handleLogout = async () => {
    // ส่งคำขอออกจากระบบ ล้างสถานะผู้ใช้ และพากลับหน้าหลัก
    if (isLoggingOut) return
    setIsLoggingOut(true)

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      })
    } finally {
      setCurrentUser(null)
      setAuthStatus("unauthenticated")
      setProfileMenuOpen(false)
      setMobileMenuOpen(false)
      setIsLoggingOut(false)
      notifyAuthChanged()
      notify.success("ออกจากระบบเรียบร้อยแล้ว")
      router.push("/")
      router.refresh()
    }
  }

  // GSAP Dynamic Island Opening Animation (คงรูปทรง Notch เดิมไว้ทั้งหมด)
  useEffect(() => {
    // เล่นแอนิเมชันเปิดตัวแถบเมนูแบบ Dynamic Island เมื่อโหลดหน้า
    const navEl = navRef.current
    if (!navEl) return

    const mm = gsap.matchMedia()

    mm.add(
      {
        isMotionAllowed: "(prefers-reduced-motion: no-preference)",
        isReducedMotion: "(prefers-reduced-motion: reduce)",
      },
      (context) => {
        // ตรวจสอบการลดการเคลื่อนไหวและรันไทม์ไลน์เปิดตัวแถบเมนู
        const { isMotionAllowed } = context.conditions as {
          isMotionAllowed: boolean
          isReducedMotion: boolean
        }

        if (!isMotionAllowed) {
          gsap.set(
            [
              navEl,
              ".gsap-nav-corner",
              ".gsap-nav-brand",
              ".gsap-nav-item",
              ".gsap-nav-action",
              ".gsap-nav-mobile-btn",
            ],
            { clearProps: "all" }
          )
          return
        }

        const tl = gsap.timeline({ delay: 0.12 })

        gsap.set(navEl, {
          scaleX: 0.28,
          scaleY: 0.52,
          y: -16,
          opacity: 0,
          filter: "blur(6px)",
          transformOrigin: "50% 0%",
        })

        gsap.set(".gsap-nav-corner", {
          opacity: 0,
          scale: 0.4,
          transformOrigin: "50% 0%",
        })

        gsap.set(
          [
            ".gsap-nav-brand",
            ".gsap-nav-item",
            ".gsap-nav-action",
            ".gsap-nav-mobile-btn",
          ],
          {
            opacity: 0,
            y: -8,
            scale: 0.92,
            filter: "blur(4px)",
          }
        )

        tl.to(navEl, {
          scaleX: 0.42,
          scaleY: 0.86,
          y: 0,
          opacity: 1,
          filter: "blur(0px)",
          duration: 0.28,
          ease: "power3.out",
        })
          .to(navEl, {
            scaleX: 1,
            scaleY: 1,
            duration: 0.68,
            ease: "back.out(1.6)",
          })
          .to(
            ".gsap-nav-corner",
            {
              opacity: 1,
              scale: 1,
              duration: 0.35,
              ease: "power2.out",
            },
            "-=0.45"
          )
          .to(
            [
              ".gsap-nav-brand",
              ".gsap-nav-item",
              ".gsap-nav-action",
              ".gsap-nav-mobile-btn",
            ],
            {
              opacity: 1,
              y: 0,
              scale: 1,
              filter: "blur(0px)",
              duration: 0.45,
              stagger: 0.04,
              ease: "expo.out",
              clearProps: "filter,transform",
            },
            "-=0.42"
          )
      },
      navEl
    )

    return () => mm.revert()
  }, [])

  // Dynamic Island Elastic Pulse เมื่อกดเปิด/ปิดเมนูบนมือถือ
  useEffect(() => {
    // เล่นแอนิเมชันยืดหยุ่นเมื่อเปิดหรือปิดเมนูบนมือถือ
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    const navEl = navRef.current
    if (!navEl) return

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    if (prefersReduced) return

    gsap.fromTo(
      navEl,
      { scaleX: 0.97, transformOrigin: "50% 0%" },
      {
        scaleX: 1,
        duration: 0.5,
        ease: "elastic.out(1, 0.55)",
      }
    )
  }, [mobileMenuOpen])

  const isProfileActive = pathName === "/profile"

  return (
    <>
      {/* Backdrop Overlay เมื่อเปิดเมนูบนมือถือ */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
          aria-hidden="true"
        />
      )}

      <header className="fixed top-0 left-1/2 z-50 flex w-full max-w-fit -translate-x-1/2 flex-col items-center px-4">
        <nav
          ref={navRef}
          aria-label="เมนูหลัก"
          className={`relative w-[calc(100vw-2rem)] max-w-md border-x border-b border-white/15 bg-[#0a0a0a] px-6 pt-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.7)] transition-[border-radius,padding,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform lg:w-auto lg:max-w-max ${
            mobileMenuOpen
              ? "rounded-b-[2.5rem] pb-6"
              : "rounded-b-2xl pb-3.5 sm:rounded-b-3xl"
          }`}
        >
          {/* ตัวเว้าด้านซ้าย (Left Inverted Concave Corner 20px) */}
          <div className="gsap-nav-corner pointer-events-none absolute top-0 -left-[19px] h-5 w-5">
            <svg viewBox="0 0 20 20" className="h-full w-full fill-current text-[#0a0a0a]">
              <path d="M0 0 H20 V20 A20 20 0 0 0 0 0 Z" />
              <path
                d="M0 0 A20 20 0 0 1 20 20"
                fill="none"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* ตัวเว้าด้านขวา (Right Inverted Concave Corner 20px) */}
          <div className="gsap-nav-corner pointer-events-none absolute top-0 -right-[19px] h-5 w-5 scale-x-[-1]">
            <svg viewBox="0 0 20 20" className="h-full w-full fill-current text-[#0a0a0a]">
              <path d="M0 0 H20 V20 A20 20 0 0 0 0 0 Z" />
              <path
                d="M0 0 A20 20 0 0 1 20 20"
                fill="none"
                stroke="rgba(255,255,255,0.15)"
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* แถบด้านบน: Logo, Menu Desktop และปุ่มบัญชีผู้ใช้ / Hamburger */}
          <div className="flex w-full items-center justify-between gap-6 sm:gap-10">
            {/* ด้านซ้าย: Brand Icon + ชื่อระบบ */}
            <Link href="/" className="gsap-nav-brand group flex shrink-0 items-center gap-3">
              <div className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 shadow-md sm:h-9 sm:w-9">
                <Image
                  src="/icon.svg"
                  width={26}
                  height={26}
                  alt="SFM Icon"
                  className="object-contain"
                  priority
                />
              </div>
              <span className="font-primary text-base font-bold tracking-tight whitespace-nowrap text-white transition-colors group-hover:text-brand-yellow sm:text-lg">
                SFM
              </span>
            </Link>

            {/* ตรงกลาง: รายการเมนูบน Desktop */}
            <ul className="hidden items-center gap-2 lg:flex xl:gap-3">
              {MENU_LIST.map((menu) => {
                const isActive = pathName === menu.path
                return (
                  <li key={menu.path} className="gsap-nav-item">
                    <Link
                      href={menu.path}
                      className={`block rounded-full px-4 py-2 font-primary text-sm font-medium whitespace-nowrap transition-colors duration-200 ${
                        isActive
                          ? "bg-white/15 font-semibold text-white shadow-inner"
                          : "text-zinc-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {menu.name}
                    </Link>
                  </li>
                )
              })}
            </ul>

            {/* ด้านขวาบน Desktop: สลับระหว่างปุ่มล็อกอิน กับ ไอคอนโปรไฟล์เมื่อล็อกอินแล้ว */}
            <div className="gsap-nav-action hidden shrink-0 items-center gap-4 lg:flex">
              {authStatus === "loading" ? (
                <div
                  aria-hidden="true"
                  className="size-10 animate-pulse rounded-full bg-white/10"
                />
              ) : authStatus === "authenticated" && currentUser ? (
                <div ref={profileMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                    aria-label="เมนูบัญชีผู้ใช้"
                    aria-expanded={profileMenuOpen}
                    aria-haspopup="menu"
                    className={`relative flex size-10 cursor-pointer items-center justify-center rounded-full bg-button-primary text-white shadow-md transition-all duration-200 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] active:scale-95 ${
                      profileMenuOpen || isProfileActive
                        ? "ring-2 ring-brand-yellow"
                        : "ring-2 ring-white/20 hover:ring-brand-yellow/80"
                    }`}
                  >
                    <User className="size-5" aria-hidden="true" />
                  </button>

                  {profileMenuOpen && (
                    <div
                      role="menu"
                      aria-label="ตัวเลือกบัญชีผู้ใช้"
                      className="absolute top-[calc(100%+16px)] right-0 z-50 w-64 origin-top-right rounded-[18px] border border-slate-200 bg-white p-2 text-slate-900 shadow-[0_18px_40px_rgba(15,23,42,0.2)] animate-in fade-in-0 zoom-in-95 duration-150"
                    >
                      {/* ส่วนข้อมูลผู้ใช้ย่อ */}
                      <div className="border-b border-slate-100 px-3 py-2.5">
                        <p className="truncate font-primary text-sm font-semibold text-slate-900">
                          {currentUser.full_name}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="truncate font-secondary text-xs text-slate-500">
                            @{currentUser.username}
                          </span>
                          <span className="shrink-0 rounded-full bg-gold-100 px-2 py-0.5 font-secondary text-[11px] font-medium text-gold-900">
                            {getUserRoleLabel(currentUser.role)}
                          </span>
                        </div>
                      </div>

                      {/* รายการคำสั่ง */}
                      <div className="mt-1.5 flex flex-col gap-0.5">
                        <Link
                          href="/profile"
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 font-secondary text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 ${
                            isProfileActive
                              ? "bg-brand-blue/10 text-brand-blue"
                              : "text-slate-800 hover:bg-slate-100"
                          }`}
                        >
                          <UserCog className="size-4 shrink-0 text-brand-blue" aria-hidden="true" />
                          <span>จัดการโปรไฟล์</span>
                        </Link>

                        <button
                          type="button"
                          role="menuitem"
                          disabled={isLoggingOut}
                          onClick={() => void handleLogout()}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left font-secondary text-sm font-medium text-destructive transition-colors duration-150 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 disabled:pointer-events-none disabled:opacity-60"
                        >
                          {isLoggingOut ? (
                            <Loader2
                              className="size-4 shrink-0 animate-spin text-destructive"
                              aria-hidden="true"
                            />
                          ) : (
                            <LogOut
                              className="size-4 shrink-0 text-destructive"
                              aria-hidden="true"
                            />
                          )}
                          <span>{isLoggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="rounded-full px-3 py-2 font-primary text-sm font-medium whitespace-nowrap text-zinc-300 transition-colors hover:bg-white/5 hover:text-white"
                  >
                    สมัครใช้งาน
                  </Link>
                  <Link
                    href="/login"
                    className="flex items-center gap-2 rounded-full bg-white px-6 py-2.5 font-primary text-sm font-bold whitespace-nowrap text-black shadow-md transition-all duration-150 hover:bg-zinc-200 active:scale-95"
                  >
                    เข้าสู่ระบบ
                  </Link>
                </>
              )}
            </div>

            {/* ด้านขวาบน Mobile: ไอคอนโปรไฟล์ (เมื่อล็อกอินแล้ว) + ปุ่ม Hamburger / X */}
            <div className="flex items-center gap-2.5 lg:hidden">
              {authStatus === "authenticated" && currentUser && (
                <Link
                  href="/profile"
                  aria-label="จัดการโปรไฟล์"
                  className={`flex size-9 items-center justify-center rounded-full bg-button-primary text-white shadow-md transition-all duration-200 active:scale-95 ${
                    isProfileActive ? "ring-2 ring-brand-yellow" : "ring-2 ring-white/20"
                  }`}
                >
                  <User className="size-[18px]" aria-hidden="true" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="gsap-nav-mobile-btn flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow active:scale-95"
                aria-label={mobileMenuOpen ? "ปิดเมนู" : "เปิดเมนู"}
                aria-expanded={mobileMenuOpen}
              >
                <span
                  className={`h-0.5 w-5 origin-center transform rounded-full bg-white transition-all duration-300 ${
                    mobileMenuOpen ? "translate-y-2 rotate-45" : ""
                  }`}
                />
                <span
                  className={`h-0.5 w-5 rounded-full bg-white transition-all duration-300 ${
                    mobileMenuOpen ? "scale-0 opacity-0" : "opacity-100"
                  }`}
                />
                <span
                  className={`h-0.5 w-5 origin-center transform rounded-full bg-white transition-all duration-300 ${
                    mobileMenuOpen ? "-translate-y-2 -rotate-45" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* เนื้อหา Dropdown บน Mobile */}
          <div
            className={`overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden ${
              mobileMenuOpen
                ? "pointer-events-auto max-h-[680px] pt-6 opacity-100"
                : "pointer-events-none max-h-0 pt-0 opacity-0"
            }`}
          >
            <div className="flex flex-col gap-2 pb-5">
              {MENU_LIST.map((menu) => {
                const isActive = pathName === menu.path
                return (
                  <Link
                    key={menu.path}
                    href={menu.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block px-1 py-2.5 font-primary text-2xl font-semibold transition-colors duration-150 ${
                      isActive
                        ? "text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <span>{menu.name}</span>
                  </Link>
                )
              })}

              {authStatus === "unauthenticated" && (
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-1 py-2 font-primary text-xl font-medium text-zinc-400 transition-colors hover:text-white"
                >
                  สมัครใช้งาน
                </Link>
              )}
            </div>

            {authStatus === "authenticated" && currentUser ? (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-button-primary text-white">
                    <User className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-primary text-sm font-semibold text-white">
                      {currentUser.full_name}
                    </p>
                    <p className="truncate font-secondary text-xs text-zinc-400">
                      @{currentUser.username} · {getUserRoleLabel(currentUser.role)}
                    </p>
                  </div>
                </div>

                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-yellow px-6 py-3.5 font-primary text-base font-bold text-slate-950 shadow-md transition-all hover:bg-gold-500 active:scale-[0.98]"
                >
                  <UserCog className="size-5" aria-hidden="true" />
                  <span>จัดการโปรไฟล์</span>
                </Link>

                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={() => void handleLogout()}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-red-400/30 bg-destructive/90 px-6 py-3.5 font-primary text-base font-semibold text-white transition-all hover:bg-destructive active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60"
                >
                  {isLoggingOut ? (
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="size-5" aria-hidden="true" />
                  )}
                  <span>{isLoggingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
                </button>
              </div>
            ) : authStatus === "unauthenticated" ? (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-center font-primary text-base font-bold text-black shadow-xl transition-all hover:bg-zinc-200 active:scale-[0.98]"
              >
                เข้าสู่ระบบ
              </Link>
            ) : null}
          </div>
        </nav>
      </header>
    </>
  )
}

export default Navbar
