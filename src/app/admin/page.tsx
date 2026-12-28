"use client";

import React from "react";
import Link from "next/link";
import {
  BarChart3,
  FileSpreadsheet,
  FileText,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";
import { UserManagementSection } from "@/components/UserManagementSection";

export default function NhapDuLieuPage() {
  const { isAdmin, openLoginModal } = useAuth();
  const {
    examId,
    savedExams,
    candidates,
    qrData,
    listStatus,
    excelFilesLoaded,
    excelLoading,
    handleCandidateListUpload,
    handleExcelFilesUpload,
    handleSelectExam,
    handleResetProgress,
    handleDeleteExam,
  } = useExam();

  if (!isAdmin) {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-white/80 shadow-xl p-10 text-center space-y-4 max-w-lg mx-auto mt-6">
        <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          Khu vực dành riêng cho Quản trị viên (Admin)
        </h2>
        <p className="text-sm text-slate-500">
          Chỉ Admin mới có quyền nạp danh sách thí sinh, nạp mã QR, quản lý User và xuất file Excel.
        </p>
        <button
          onClick={openLoginModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm shadow-md transition cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          Đăng nhập Admin
        </button>
      </div>
    );
  }

  const totalQrLoaded = qrData[2].size + qrData[3].size + qrData[4].size;

  return (
    <div className="relative rounded-3xl p-4 sm:p-6 bg-gradient-to-br from-sky-100/80 via-indigo-50/60 to-amber-50/70 border border-white/80 shadow-inner overflow-hidden space-y-5">
      {/* Ambient glowing orbs for Glassmorphism depth */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-400/20 blur-3xl" />
      <div className="pointer-events-none absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-amber-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-indigo-400/15 blur-3xl" />

      {/* Top Glass Header */}
      <section className="relative z-10 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/90 shadow-[0_8px_30px_rgb(2,132,199,0.08)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-800 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Trung tâm điều khiển Admin
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Quản trị Khóa sát hạch &amp; Tài khoản
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Đồng bộ tự động lên Supabase Cloud · Đang mở khóa:{" "}
            <strong className="text-sky-800">{examId}</strong> ({candidates.length} TS ·{" "}
            {totalQrLoaded} mã QR)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition"
          >
            <BarChart3 className="w-4 h-4" />
            Xem Dashboard
          </Link>
        </div>
      </section>

      {/* Glass Upload Card */}
      <section className="relative z-10 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/90 shadow-[0_8px_30px_rgb(2,132,199,0.08)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-extrabold text-slate-900">
            1. Nạp dữ liệu kỳ sát hạch (100% Excel)
          </h3>
          <span className="text-xs font-medium text-slate-500">
            Khớp tự động theo Số CCCD — Phân loại Môn theo số tiền
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Candidate List Excel Upload */}
          <div
            className={`rounded-2xl border-2 p-4 backdrop-blur-md transition ${
              candidates.length > 0
                ? "border-emerald-400/80 bg-emerald-50/60"
                : "border-dashed border-sky-300/80 bg-white/50 hover:bg-white/70"
            }`}
          >
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2.5">
              <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              File Excel Danh Sách Thí Sinh (.xls / .xlsx)
            </label>
            <input
              type="file"
              accept=".xls,.xlsx,.xml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCandidateListUpload(file);
                e.target.value = "";
              }}
              className="w-full text-xs text-slate-600 file:mr-2.5 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-sky-700 file:text-white hover:file:bg-sky-800 cursor-pointer"
            />
            <p
              className={`mt-2.5 text-xs font-semibold ${
                candidates.length > 0 ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              {listStatus}
            </p>
          </div>

          {/* Multi Excel QR Upload */}
          <div
            className={`rounded-2xl border-2 p-4 backdrop-blur-md transition ${
              excelFilesLoaded.length > 0
                ? "border-emerald-400/80 bg-emerald-50/60"
                : "border-dashed border-emerald-300/80 bg-white/50 hover:bg-white/70"
            }`}
          >
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2.5">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              Các file Excel Mã QR (.xlsx — chọn nhiều file)
            </label>
            <input
              type="file"
              accept=".xlsx"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleExcelFilesUpload(e.target.files);
                }
                e.target.value = "";
              }}
              className="w-full text-xs text-slate-600 file:mr-2.5 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
            />
            <div className="mt-2.5 text-xs text-slate-600 space-y-1.5">
              {excelLoading ? (
                <p className="text-sky-700 font-bold">Đang giải nén và đồng bộ mã QR...</p>
              ) : excelFilesLoaded.length > 0 ? (
                <>
                  <p className="text-emerald-700 font-semibold">
                    Đã nạp {excelFilesLoaded.length} file — Phân loại tự động:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-100/90 text-blue-800 font-bold">
                      Môn 2: {qrData[2].size}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-violet-100/90 text-violet-800 font-bold">
                      Môn 3: {qrData[3].size}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-green-100/90 text-green-800 font-bold">
                      Môn 4 (115k): {qrData[4].size}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-slate-500">
                  Tự phân loại: <strong>70k / 350k → Môn 2</strong> ·{" "}
                  <strong>80k → Môn 3</strong> · <strong>115k → Môn 4</strong>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Actions for current exam */}
        {candidates.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200/70 flex flex-wrap gap-2.5">
            <button
              onClick={handleResetProgress}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border border-slate-200 bg-white/80 hover:bg-white text-slate-700 shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Đặt lại tiến độ kỳ hiện tại
            </button>
            <button
              onClick={() => handleDeleteExam(examId)}
              className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border border-red-200 bg-red-50/80 hover:bg-red-100 text-red-700 shadow-xs inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Xóa kỳ sát hạch hiện tại
            </button>
          </div>
        )}
      </section>

      {/* Saved Exams Management */}
      <section className="relative z-10 bg-white/70 backdrop-blur-xl rounded-2xl border border-white/90 shadow-[0_8px_30px_rgb(2,132,199,0.08)] p-5">
        <h3 className="text-base font-extrabold text-slate-900 mb-3">
          2. Các kỳ sát hạch đã lưu ({savedExams.length})
        </h3>
        {savedExams.length === 0 ? (
          <p className="text-sm text-slate-500">Chưa có kỳ sát hạch nào được lưu.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedExams.map((s) => {
              const isCurrent = s.examId === examId;
              return (
                <div
                  key={s.examId}
                  className={`p-4 rounded-2xl border backdrop-blur-md flex flex-wrap items-center justify-between gap-3 transition ${
                    isCurrent
                      ? "border-sky-400/80 bg-sky-50/70 shadow-sm"
                      : "border-white/80 bg-white/60 hover:bg-white/85"
                  }`}
                >
                  <div>
                    <div className="font-extrabold text-slate-900 flex items-center gap-2">
                      {s.examId}
                      {isCurrent && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-600 text-white">
                          Đang mở
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Ngày thi: <strong>{s.examDate || "---"}</strong> ·{" "}
                      <strong>{s.candidateCount}</strong> thí sinh
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isCurrent && (
                      <button
                        onClick={() => handleSelectExam(s.examId)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-700 hover:bg-sky-800 text-white shadow-xs cursor-pointer"
                      >
                        Mở kỳ này
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteExam(s.examId)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold border border-red-200 bg-white/80 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* User Management (Glassmorphism) */}
      <div className="relative z-10">
        <UserManagementSection />
      </div>
    </div>
  );
}
