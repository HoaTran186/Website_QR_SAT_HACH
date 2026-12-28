"use client";

import React from "react";
import Link from "next/link";
import {
  FileSpreadsheet,
  FileText,
  Lock,
  QrCode,
  RotateCcw,
  ShieldCheck,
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
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-10 text-center space-y-4 max-w-lg mx-auto mt-6">
        <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Khu vực dành riêng cho Quản trị viên (Admin)
        </h2>
        <p className="text-sm text-slate-500">
          Chỉ Admin mới có quyền nạp danh sách thí sinh, nạp mã QR, chỉnh sửa và xuất file Excel.
        </p>
        <button
          onClick={openLoginModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm transition cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          Đăng nhập Admin
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Upload Card */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Nạp dữ liệu kỳ sát hạch (100% Excel)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dữ liệu được tự động lưu theo từng Mã khóa thi trong trình duyệt (không mất khi F5)
            </p>
          </div>
          {candidates.length > 0 && (
            <Link
              href="/"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold inline-flex items-center gap-1.5 transition"
            >
              <QrCode className="w-4 h-4" />
              Mở trang Tra cứu &amp; Quét QR
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Candidate List Excel Upload */}
          <div
            className={`rounded-xl border-2 p-4 transition ${
              candidates.length > 0
                ? "border-green-500 bg-green-50/70"
                : "border-dashed border-slate-300 bg-slate-50"
            }`}
          >
            <label className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-2">
              <FileText className="w-4 h-4 text-blue-600" />
              1. File Excel Danh Sách Thí Sinh (.xls / .xlsx)
            </label>
            <input
              type="file"
              accept=".xls,.xlsx,.xml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleCandidateListUpload(file);
                e.target.value = "";
              }}
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
            />
            <p
              className={`mt-2 text-xs font-medium ${
                candidates.length > 0 ? "text-green-700" : "text-slate-500"
              }`}
            >
              {listStatus}
            </p>
          </div>

          {/* Multi Excel QR Upload */}
          <div
            className={`rounded-xl border-2 p-4 transition ${
              excelFilesLoaded.length > 0
                ? "border-green-500 bg-green-50/70"
                : "border-dashed border-slate-300 bg-slate-50"
            }`}
          >
            <label className="flex items-center gap-1.5 text-sm font-bold text-slate-800 mb-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              2. Các file Excel Mã QR (.xlsx — chọn 1 lần nhiều file)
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
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
            />
            <div className="mt-2 text-xs text-slate-600 space-y-1">
              {excelLoading ? (
                <p className="text-blue-700 font-semibold">Đang giải nén và phân loại mã QR...</p>
              ) : excelFilesLoaded.length > 0 ? (
                <>
                  <p className="text-green-700 font-semibold">
                    Đã nạp {excelFilesLoaded.length} file — Tự phân loại theo số tiền:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-bold">
                      Môn 2 (70k/350k): {qrData[2].size}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-violet-100 text-violet-800 font-bold">
                      Môn 3 (80k): {qrData[3].size}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-800 font-bold">
                      Môn 4 (115k): {qrData[4].size}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-slate-500">
                  Tự động phân loại: <strong>70.000 / 350.000 → Môn 2</strong> ·{" "}
                  <strong>80.000 → Môn 3</strong> · <strong>115.000 → Môn 4</strong>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Actions for current exam */}
        {candidates.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap gap-2.5">
            <button
              onClick={handleResetProgress}
              className="px-3.5 py-2 rounded-lg text-sm font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Đặt lại tiến độ kỳ hiện tại
            </button>
            <button
              onClick={() => handleDeleteExam(examId)}
              className="px-3.5 py-2 rounded-lg text-sm font-semibold border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Xóa kỳ sát hạch hiện tại
            </button>
          </div>
        )}
      </section>

      {/* Saved Exams Management */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <h2 className="text-base font-bold text-slate-900 mb-3">
          Các kỳ sát hạch đã lưu ({savedExams.length})
        </h2>
        {savedExams.length === 0 ? (
          <p className="text-sm text-slate-400">Chưa có kỳ sát hạch nào được lưu.</p>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {savedExams.map((s) => {
              const isCurrent = s.examId === examId;
              return (
                <div
                  key={s.examId}
                  className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    isCurrent ? "bg-blue-50/70" : "bg-white"
                  }`}
                >
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-2">
                      {s.examId}
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                          Đang mở
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Ngày thi: {s.examDate || "---"} · Tổng: {s.candidateCount} thí sinh
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isCurrent && (
                      <button
                        onClick={() => handleSelectExam(s.examId)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                      >
                        Mở kỳ này
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteExam(s.examId)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border border-red-200 bg-white hover:bg-red-50 text-red-700 cursor-pointer"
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

      {/* User Management */}
      <UserManagementSection />
    </div>
  );
}
