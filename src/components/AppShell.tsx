"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Cloud,
  Download,
  FolderUp,
  Loader2,
  LogOut,
  Plus,
  QrCode,
  Users,
} from "lucide-react";
import { useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";

const NAV_ITEMS = [
  { href: "/", label: "Tra cứu & Quét QR", icon: QrCode },
  { href: "/danh-sach", label: "Danh sách & Thống kê", icon: Users },
  { href: "/nhap-du-lieu", label: "Nạp dữ liệu & Kỳ thi", icon: FolderUp },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, openLoginModal, logoutAdmin } = useAuth();
  const logoClicksRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });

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
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="bg-gradient-to-r from-blue-900 to-blue-700 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 pt-3.5 pb-2">
          {/* Top row: Brand + Exam Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-icon.png"
                alt="Logo Trung Tâm Sông Tiền"
                onClick={handleLogoSecretClick}
                className="w-11 h-11 rounded-full bg-white p-0.5 shadow-sm object-contain shrink-0 select-none"
              />
              <div>
                <h1 className="text-base sm:text-lg font-bold leading-tight">
                  QR Thanh Toán Sát Hạch — Sông Tiền
                </h1>
                <p className="text-xs sm:text-sm text-blue-100 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>
                    {candidates.length > 0
                      ? `Khóa: ${examId}${examDate ? ` — Ngày: ${examDate}` : ""} — ${candidates.length} thí sinh`
                      : "Chưa có dữ liệu — Chuyển sang mục Nạp dữ liệu để tải file Excel"}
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
                          Supabase Cloud
                        </>
                      )}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {savedExams.length > 0 && (
                <select
                  value={savedExams.some((s) => s.examId === examId) ? examId : ""}
                  onChange={(e) => handleSelectExam(e.target.value)}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-white text-slate-900 border border-white/30 cursor-pointer max-w-[250px]"
                  title="Chọn kỳ sát hạch đã lưu"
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
                      router.push("/nhap-du-lieu");
                    }}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-emerald-500 hover:bg-emerald-600 text-white transition inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Kỳ mới
                  </button>
                  <button
                    onClick={handleExportExcel}
                    disabled={candidates.length === 0}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-white/15 hover:bg-white/25 border border-white/25 transition disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Xuất Excel
                  </button>
                </>
              )}

              {isAdmin && (
                <button
                  onClick={() => {
                    logoutAdmin();
                    if (pathname === "/nhap-du-lieu") router.push("/");
                  }}
                  className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-white transition inline-flex items-center gap-1.5 cursor-pointer"
                  title="Đang ở chế độ Quản trị (Admin) — Bấm để đăng xuất"
                >
                  <LogOut className="w-4 h-4" />
                  Admin (Thoát)
                </button>
              )}
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex flex-wrap gap-1.5 mt-3 border-t border-white/15 pt-2.5">
            {NAV_ITEMS.filter((item) => isAdmin || item.href !== "/nhap-du-lieu").map(
              ({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-4 py-2 rounded-t-lg text-sm font-bold inline-flex items-center gap-2 transition ${
                    active
                      ? "bg-slate-100 text-blue-900 shadow-sm"
                      : "text-blue-100 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 py-5 pb-12 flex-1">
        {children}
      </main>
    </div>
  );
}
