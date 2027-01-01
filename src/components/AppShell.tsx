"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Cloud,
  Download,
  FolderUp,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Plus,
  QrCode,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";
import { animateEntrance } from "@/lib/animations";
import { isSoundEnabled, setSoundEnabled } from "@/lib/sound";

const NAV_ITEMS = [
  { href: "/", label: "Tra cứu & Quét QR", icon: QrCode },
  { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
  { href: "/admin", label: "Nạp dữ liệu & Kỳ thi", icon: FolderUp },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, openLoginModal, logoutAdmin } = useAuth();
  const logoClicksRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const mainRef = useRef<HTMLElement>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    setMobileMenuOpen(false);
    if (mainRef.current) {
      animateEntrance(mainRef.current, { duration: 420, y: 10, delayStep: 0 });
    }
  }, [pathname]);

  useEffect(() => {
    const savedDark = localStorage.getItem("qr_sathach_dark_mode") === "true";
    setDarkMode(savedDark);
    document.documentElement.classList.toggle("dark", savedDark);
    setSoundOn(isSoundEnabled());
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("qr_sathach_dark_mode", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      return next;
    });
  };

  useEffect(() => {
    if (mainRef.current) {
      animateEntrance(mainRef.current, { duration: 420, y: 10, delayStep: 0 });
    }
  }, [pathname]);

  const handleLogoSecretClick = () => {
    if (isAdmin) return;
    const now = Date.now();
    if (now - logoClicksRef.current.last > 1500) {
      logoClicksRef.current = { count: 1, last: now };
    } else {
      logoClicksRef.current.count += 1;
      logoClicksRef.current.last = now;
      if (logoClicksRef.current.count >= 5) {
        logoClicksRef.current = { count: 0, last: 0 };
        openLoginModal();
      }
    }
  };

  const {
    examId,
    examDate,
    savedExams,
    candidates,
    cloudSyncing,
    isCloudEnabled,
    handleSelectExam,
    handleCreateNewExam,
    handleExportExcel,
  } = useExam();

  return (
    <div className="min-h-screen text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#071a34]/95 via-[#0b2f5e]/95 to-[#0c4a8a]/95 backdrop-blur-xl text-white shadow-[0_8px_30px_rgba(7,26,52,0.22)] border-b border-white/10 relative">
        {/* Subtle luminous gold accent line */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400/90 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 py-2.5">
          {/* Top row: Brand + Exam Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-icon.png"
                alt="Logo Trung Tâm Sông Tiền"
                onClick={handleLogoSecretClick}
                className="w-11 h-11 rounded-full bg-white p-0.5 shadow-md ring-2 ring-amber-400/60 object-contain shrink-0 select-none"
              />
              <div>
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
                  TRUNG TÂM SÁT HẠCH LÁI XE{" "}
                  <span className="text-amber-300">SÔNG TIỀN</span>
                </h1>
                <p className="text-xs text-sky-100 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>
                    {candidates.length > 0
                      ? `Khóa: ${examId}${examDate ? ` · Ngày: ${examDate}` : ""} · ${candidates.length} thí sinh`
                      : "Hệ thống tra cứu & thanh toán QR sát hạch GPLX"}
                  </span>
                  {isCloudEnabled && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
                      {cloudSyncing ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Đang đồng bộ...
                        </>
                      ) : (
                        <>
                          <Cloud className="w-3 h-3 text-emerald-300" />
                          Cloud
                        </>
                      )}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Mobile Hamburger Menu Button (< md) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Mở menu"
              className="md:hidden p-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white transition cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Desktop Action Toolbar (>= md) */}
            <div className="hidden md:flex flex-wrap items-center gap-2">
              {isAdmin && savedExams.length > 0 && (
                <select
                  value={savedExams.some((s) => s.examId === examId) ? examId : ""}
                  onChange={(e) => handleSelectExam(e.target.value)}
                  className="flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-white text-slate-900 border border-white/30 shadow-xs cursor-pointer sm:max-w-[240px]"
                  title="Chọn kỳ sát hạch hiển thị cho toàn hệ thống"
                >
                  <option value="" disabled>
                    -- Chọn kỳ sát hạch --
                  </option>
                  {savedExams.map((s) => (
                    <option key={s.examId} value={s.examId}>
                      {s.examId} {s.examDate ? `(${s.examDate})` : ""} — {s.candidateCount} TS
                    </option>
                  ))}
                </select>
              )}
              {isAdmin && (
                <>
                  <button
                    onClick={() => {
                      handleCreateNewExam();
                      router.push("/admin");
                    }}
                    className="btn-60fps px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-600 text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Kỳ mới
                  </button>
                  <button
                    onClick={handleExportExcel}
                    disabled={candidates.length === 0}
                    className="btn-60fps px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-white/15 hover:bg-white/25 border border-white/25 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Xuất Excel
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? "Tắt âm thanh phản hồi" : "Bật âm thanh phản hồi"}
                className="btn-60fps p-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white cursor-pointer"
              >
                {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-300" />}
              </button>

              <button
                type="button"
                onClick={toggleDarkMode}
                title={darkMode ? "Chuyển sang chế độ Sáng" : "Chuyển sang chế độ Tối"}
                className="btn-60fps p-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                onClick={() => {
                  logoutAdmin();
                  router.push("/");
                }}
                className={`btn-60fps px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isAdmin
                    ? "bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-600 text-white"
                    : "bg-white/15 hover:bg-white/25 border border-white/25 text-white"
                }`}
                title="Đăng xuất phiên làm việc"
              >
                <LogOut className="w-4 h-4" />
                {isAdmin ? "Thoát Admin" : "Đăng xuất"}
              </button>
            </div>
          </div>

          {/* Desktop Pill Navigation Tabs (>= md) */}
          <nav className="hidden md:flex gap-2 mt-2.5 pt-2.5 border-t border-white/15 overflow-x-auto pb-0.5">
            {(isAdmin
              ? [
                  { href: "/", label: "Dashboard", icon: BarChart3 },
                  { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
                  { href: "/admin", label: "Nạp dữ liệu & User", icon: FolderUp },
                ]
              : [
                  { href: "/", label: "Tra cứu & Quét QR", icon: QrCode },
                  { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
                ]
            ).map(({ href, label, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all duration-200 whitespace-nowrap shrink-0 ${
                      active
                        ? "bg-white text-sky-950 shadow-[0_4px_18px_rgba(255,255,255,0.28)] scale-[1.02]"
                        : "text-sky-100/90 hover:bg-white/15 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </Link>
                );
              }
            )}
          </nav>

          {/* Mobile Collapsible Menu Drawer (< md) */}
          {mobileMenuOpen && (
            <div className="md:hidden mt-3 pt-3 border-t border-white/15 space-y-3 pb-1">
              <div className="flex flex-col gap-1.5">
                {(isAdmin
                  ? [
                      { href: "/", label: "Dashboard", icon: BarChart3 },
                      { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
                      { href: "/admin", label: "Nạp dữ liệu & User", icon: FolderUp },
                    ]
                  : [
                      { href: "/", label: "Tra cứu & Quét QR", icon: QrCode },
                      { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
                    ]
                ).map(({ href, label, icon: Icon }) => {
                  const active = pathname === href;
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`px-3.5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2.5 transition ${
                        active
                          ? "bg-white text-sky-950 shadow-sm"
                          : "bg-white/10 text-sky-50 hover:bg-white/20"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </Link>
                  );
                })}
              </div>

              {isAdmin && savedExams.length > 0 && (
                <select
                  value={savedExams.some((s) => s.examId === examId) ? examId : ""}
                  onChange={(e) => {
                    handleSelectExam(e.target.value);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl text-sm font-semibold bg-white text-slate-900 border border-white/30"
                >
                  <option value="" disabled>
                    -- Chọn kỳ sát hạch --
                  </option>
                  {savedExams.map((s) => (
                    <option key={s.examId} value={s.examId}>
                      {s.examId} {s.examDate ? `(${s.examDate})` : ""} — {s.candidateCount} TS
                    </option>
                  ))}
                </select>
              )}

              {isAdmin && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      handleCreateNewExam();
                      setMobileMenuOpen(false);
                      router.push("/admin");
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Kỳ mới
                  </button>
                  <button
                    onClick={() => {
                      handleExportExcel();
                      setMobileMenuOpen(false);
                    }}
                    disabled={candidates.length === 0}
                    className="py-2 px-3 rounded-xl text-xs font-bold bg-white/15 hover:bg-white/25 border border-white/25 text-white disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Xuất Excel
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1 border-t border-white/15">
                <button
                  type="button"
                  onClick={toggleSound}
                  className="flex-1 py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-300" />}
                  {soundOn ? "Âm thanh" : "Đã tắt tiếng"}
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="flex-1 py-2 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4" />}
                  {darkMode ? "Sáng" : "Tối"}
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logoutAdmin();
                    router.push("/");
                  }}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    isAdmin
                      ? "bg-amber-500 hover:bg-amber-600 text-white"
                      : "bg-red-500/80 hover:bg-red-600 text-white"
                  }`}
                >
                  <LogOut className="w-4 h-4" />
                  {isAdmin ? "Thoát Admin" : "Đăng xuất"}
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main ref={mainRef} className="max-w-7xl w-full mx-auto px-4 py-4 flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200/70 bg-white/60 backdrop-blur-md py-2.5 text-center text-xs text-slate-400">
        Trung Tâm Đào Tạo &amp; Sát Hạch Lái Xe Sông Tiền — Hệ thống Tra cứu &amp; QR Thanh Toán
      </footer>
    </div>
  );
}
