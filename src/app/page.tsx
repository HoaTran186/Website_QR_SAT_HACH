"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Award,
  Calendar,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FolderUp,
  Loader2,
  Lock,
  MapPin,
  Search,
  Undo2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type { Candidate, SubjectNumber } from "@/types/exam";
import { formatTime, getSubjectLabel, getSubjectsForClass, isMotoClass } from "@/lib/parsers";
import { EMPTY_PROGRESS, useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";
import { AdminDashboard } from "@/components/AdminDashboard";
import { animateEntrance, animatePop, animateShake } from "@/lib/animations";
import { playErrorSound, playSuccessSound } from "@/lib/sound";

function ScanPageContent() {
  const searchParams = useSearchParams();
  const { isAdmin } = useAuth();
  const {
    candidates,
    byCccd,
    qrData,
    progress,
    findCandidate,
    ensureCandidateQrLoaded,
    confirmScan,
    undoScan,
    markFailed,
    undoFailed,
    showToast,
  } = useExam();

  const [searchInput, setSearchInput] = useState<string>("");
  const [selectedCccd, setSelectedCccd] = useState<string | null>(null);
  const [activeMon, setActiveMon] = useState<SubjectNumber>(2);
  const [paidAlert, setPaidAlert] = useState<{
    sbd: string;
    name: string;
    subjectLabel: string;
    amount: string;
    isFinalPass: boolean;
  } | null>(null);
  const [failConfirm, setFailConfirm] = useState<{
    cccd: string;
    sbd: string;
    name: string;
    mon: SubjectNumber;
    reason: string;
  } | null>(null);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const cardsContainerRef = useRef<HTMLDivElement>(null);
  const qrPanelRef = useRef<HTMLDivElement>(null);
  const paidAlertRef = useRef<HTMLDivElement>(null);
  const failConfirmRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (failConfirm && failConfirmRef.current) {
      animatePop(failConfirmRef.current, { duration: 280, fromScale: 0.92 });
    }
  }, [failConfirm]);

  useEffect(() => {
    if (!paidAlert) return;
    if (paidAlertRef.current) {
      animatePop(paidAlertRef.current, { duration: 300, fromScale: 0.9 });
    }
    const timer = setTimeout(() => {
      setPaidAlert(null);
    }, 1000);
    return () => clearTimeout(timer);
  }, [paidAlert]);

  useEffect(() => {
    if (selectedCccd && cardsContainerRef.current) {
      animateEntrance(cardsContainerRef.current.querySelectorAll(".anime-card"), {
        delayStep: 75,
        duration: 460,
        y: 14,
      });
    }
  }, [selectedCccd]);

  useEffect(() => {
    if (selectedCccd && qrPanelRef.current) {
      animatePop(qrPanelRef.current, { duration: 320, fromScale: 0.96 });
    }
  }, [activeMon, selectedCccd]);

  const selectCandidate = useCallback(
    (cand: Candidate | null, silent = false) => {
      if (!cand) {
        if (!silent) {
          showToast("Không tìm thấy thí sinh với Số báo danh / CCCD này!", "error");
          animateShake(searchBoxRef.current);
          playErrorSound();
        }
        return;
      }
      setSelectedCccd(cand.cccd);
      ensureCandidateQrLoaded(cand.cccd);
      const p = progress[cand.cccd] || EMPTY_PROGRESS;
      const subjects = getSubjectsForClass(cand.hang);

      const firstUnscannedWithQr = subjects.find(
        (m) => !p[`m${m}`] && qrData[m].has(cand.cccd)
      );
      if (firstUnscannedWithQr) {
        setActiveMon(firstUnscannedWithQr);
        return;
      }
      const firstUnscanned = subjects.find((m) => !p[`m${m}`]);
      setActiveMon(firstUnscanned || 4);
    },
    [progress, qrData, showToast]
  );

  // Open candidate if navigated from /danh-sach?sbd=...
  useEffect(() => {
    const sbdParam = searchParams.get("sbd");
    if (sbdParam && candidates.length > 0) {
      setSearchInput(sbdParam);
      const cand = findCandidate(sbdParam);
      if (cand) selectCandidate(cand, true);
    }
  }, [searchParams, candidates.length, findCandidate, selectCandidate]);

  const handleSearch = () => {
    selectCandidate(findCandidate(searchInput));
  };

  const handleConfirm = () => {
    if (!selectedCccd) return;
    const cand = byCccd.get(selectedCccd);
    const qrEntry = qrData[activeMon].get(selectedCccd);
    confirmScan(selectedCccd, activeMon);
    playSuccessSound();
    if (qrPanelRef.current) {
      animatePop(qrPanelRef.current, { duration: 320, fromScale: 0.96 });
    }
    setPaidAlert({
      sbd: cand?.sbd || "---",
      name: cand?.name || "",
      subjectLabel: getSubjectLabel(activeMon),
      amount: qrEntry?.amount || "",
      isFinalPass: activeMon === 4,
    });
  };

  const handleUndo = () => {
    if (!selectedCccd) return;
    undoScan(selectedCccd, activeMon);
  };

  if (candidates.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-10 text-center space-y-4">
        <p className="text-slate-600 text-base font-medium">
          Chưa có dữ liệu kỳ sát hạch nào được nạp.
        </p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-sm transition"
        >
          <FolderUp className="w-4 h-4" />
          Đi tới trang Nạp dữ liệu
        </Link>
      </div>
    );
  }

  const selectedCandidate = selectedCccd ? byCccd.get(selectedCccd) || null : null;
  const selectedSubjects = selectedCandidate
    ? getSubjectsForClass(selectedCandidate.hang)
    : ([2, 3, 4] as SubjectNumber[]);
  const selectedProgress = selectedCccd ? progress[selectedCccd] || EMPTY_PROGRESS : EMPTY_PROGRESS;
  const activeQrEntry = selectedCccd ? qrData[activeMon].get(selectedCccd) || null : null;
  const isCurrentMonDone = Boolean(selectedProgress[`m${activeMon}`]);

  // Check if a subject is locked because an earlier subject (that has a QR) is not yet scanned
  const getBlockingPrevMon = (mon: SubjectNumber): SubjectNumber | null => {
    if (!selectedCandidate) return null;
    const idx = selectedSubjects.indexOf(mon);
    for (let i = 0; i < idx; i++) {
      const prevMon = selectedSubjects[i];
      if (qrData[prevMon].has(selectedCandidate.cccd) && !selectedProgress[`m${prevMon}`]) {
        return prevMon;
      }
    }
    return null;
  };
  const activeBlockingMon = getBlockingPrevMon(activeMon);

  return (
    <section className="glass-surface rounded-2xl p-3 sm:p-4">
      <div
        ref={searchBoxRef}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-2 rounded-2xl bg-gradient-to-r from-sky-50/90 via-white to-sky-50/70 border-2 border-sky-200/90 shadow-[0_6px_24px_-10px_rgba(2,132,199,0.25)] focus-within:border-sky-600 focus-within:ring-4 focus-within:ring-sky-500/15 transition"
      >
        <div className="flex-1 relative flex items-center">
          <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center absolute left-2 pointer-events-none">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Nhập Số báo danh (VD: 1, 112) hoặc CCCD..."
            className="w-full pl-12 pr-10 py-2.5 text-base sm:text-lg font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-medium bg-white border border-slate-200/80 rounded-xl focus:outline-none focus:border-sky-500 transition"
            autoFocus
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              title="Xóa nhanh"
              className="absolute right-2.5 w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          onClick={handleSearch}
          className="btn-60fps justify-center px-6 py-2.5 rounded-xl bg-gradient-to-b from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-700 text-white font-extrabold text-sm sm:text-base flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          Tra cứu
        </button>
      </div>

      {selectedCandidate ? (
        <div
          ref={cardsContainerRef}
          className="grid grid-cols-1 lg:grid-cols-2 gap-3 mt-3 items-stretch"
        >
          {/* Left: Candidate Info (Balanced 50%, 1-page compact) */}
          <div className="anime-card bg-gradient-to-b from-slate-50 to-slate-100/60 rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 shadow-xs">
            <div className="space-y-2.5">
              {/* Top Profile Header */}
              <div className="space-y-1.5 pb-2.5 border-b border-slate-200/80">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center bg-gradient-to-r from-sky-600 to-blue-700 text-white text-xs sm:text-sm font-extrabold px-2.5 py-0.5 rounded-lg shadow-xs tracking-wide">
                      SBD {selectedCandidate.sbd || "---"}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-sky-100 text-sky-800 text-xs font-extrabold">
                      Hạng {selectedCandidate.hang}
                    </span>
                  </div>

                  {selectedProgress.absent ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      VẮNG THI
                    </span>
                  ) : selectedProgress.failed ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200">
                      <XCircle className="w-3.5 h-3.5" />
                      KHÔNG ĐẠT
                    </span>
                  ) : selectedProgress.passed ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      ĐÃ THI ĐẠT
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100/90 text-amber-800 border border-amber-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      Đang thi
                    </span>
                  )}
                </div>

                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug break-words">
                  {selectedCandidate.name}
                </h3>
              </div>

              {/* 2x2 balanced metadata grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <CreditCard className="w-3 h-3 text-sky-600" />
                    Số CCCD
                  </div>
                  <div className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                    {selectedCandidate.cccd}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Calendar className="w-3 h-3 text-sky-600" />
                    Ngày sinh
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    {selectedCandidate.dob}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <ClipboardList className="w-3 h-3 text-sky-600" />
                    Nội dung SH
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5 truncate" title={selectedCandidate.noiDungSh || "---"}>
                    {selectedCandidate.noiDungSh || "---"}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Users className="w-3 h-3 text-sky-600" />
                    Nhóm giáo viên
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-sky-800 mt-0.5 leading-snug break-words">
                    {selectedCandidate.teacherGroup || "---"}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/80 px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <MapPin className="w-3 h-3 text-sky-600" />
                  Nơi cư trú
                </div>
                <div className="text-xs sm:text-sm font-medium text-slate-800 mt-0.5 leading-snug">
                  {selectedCandidate.address || "---"}
                </div>
              </div>
            </div>

            {/* Subject progress summary at bottom (horizontal row) */}
            <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Tiến độ lệ phí
              </div>
              <div
                className={`grid gap-1.5 ${
                  selectedSubjects.length === 2 ? "grid-cols-2" : "grid-cols-3"
                }`}
              >
                {selectedSubjects.map((mon) => {
                  const ts = selectedProgress[`m${mon}`];
                  const entry = qrData[mon].get(selectedCandidate.cccd);
                  return (
                    <div
                      key={mon}
                      className="flex flex-col justify-between bg-white rounded-xl border border-slate-200/80 px-2.5 py-1.5 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    >
                      <span className="text-slate-700 font-bold truncate">
                        {getSubjectLabel(mon)}
                      </span>
                      {ts ? (
                        <span className="mt-1 inline-flex items-center text-[11px] font-bold text-green-700">
                          ✓ {formatTime(ts)}
                        </span>
                      ) : entry ? (
                        <span className="mt-1 text-[11px] font-semibold text-slate-500">
                          Chưa quét · {entry.amount}đ
                        </span>
                      ) : (
                        <span className="mt-1 text-[11px] text-slate-400">Không có QR</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Stepper + QR (Balanced 50%) */}
          <div className="anime-card bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 flex flex-col justify-between text-center shadow-xs">
            <div ref={qrPanelRef}>
              {selectedProgress.absent && (
                <div className="mb-3 p-2.5 rounded-xl bg-amber-100 border border-amber-400 text-amber-900 font-bold text-sm flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4" />
                  THÍ SINH VẮNG THI — ĐÃ KHÓA TOÀN BỘ MÃ QR
                </div>
              )}

              {selectedProgress.failed && !selectedProgress.absent && (
                <div className="mb-3 p-2.5 rounded-xl bg-red-100 border border-red-400 text-red-800 font-bold text-sm flex items-center justify-center gap-2">
                  <XCircle className="w-4 h-4" />
                  THI TRƯỢT ({selectedProgress.failedReason || `Môn ${activeMon}`}) — DỪNG SÁT HẠCH
                </div>
              )}

              {selectedProgress.passed && !selectedProgress.failed && (
                <div className="mb-3 p-2.5 rounded-xl bg-green-100 border border-green-400 text-green-800 font-bold text-sm flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  ĐÃ QUÉT MÔN 4 — CẬP NHẬT: ĐÃ THI ĐẠT
                </div>
              )}

              <div
                className={`grid gap-2.5 ${
                  selectedSubjects.length === 2 ? "grid-cols-2" : "grid-cols-3"
                }`}
              >
                {selectedSubjects.map((mon) => {
                  const ts = selectedProgress[`m${mon}`];
                  const entry = qrData[mon].get(selectedCandidate.cccd);
                  const isActive = activeMon === mon;
                  const blockedBy = getBlockingPrevMon(mon);
                  const isLocked = Boolean(selectedProgress.absent) || Boolean(blockedBy);
                  return (
                    <button
                      key={mon}
                      onClick={() => {
                        if (selectedProgress.absent) {
                          playErrorSound();
                          showToast("Thí sinh đã được đánh dấu VẮNG THI — toàn bộ mã QR đã bị khóa!", "error");
                          return;
                        }
                        if (blockedBy) {
                          playErrorSound();
                          showToast(
                            `Chưa quét ${getSubjectLabel(blockedBy)}! Vui lòng quét theo đúng thứ tự.`,
                            "error"
                          );
                          return;
                        }
                        setActiveMon(mon);
                      }}
                      className={`p-2.5 rounded-xl border-2 transition ${
                        isLocked
                          ? "border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed"
                          : ts
                          ? isActive
                            ? "border-green-600 bg-green-50 ring-2 ring-green-500/20 cursor-pointer"
                            : "border-green-500 bg-green-50/70 cursor-pointer"
                          : isActive
                          ? "border-blue-600 bg-blue-50 cursor-pointer"
                          : "border-slate-200 bg-white hover:border-slate-300 cursor-pointer"
                      }`}
                    >
                      <div className="font-extrabold text-sm text-slate-900 flex items-center justify-center gap-1">
                        {isLocked && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                        {getSubjectLabel(mon)}
                      </div>
                      <div
                        className={`text-xs mt-0.5 font-semibold ${
                          isLocked
                            ? "text-slate-400"
                            : ts
                            ? "text-green-700"
                            : "text-slate-500"
                        }`}
                      >
                        {selectedProgress.absent
                          ? "Khóa (Vắng thi)"
                          : blockedBy
                          ? `Khóa (chờ ${getSubjectLabel(blockedBy)})`
                          : ts
                          ? `✓ ${formatTime(ts)}`
                          : entry?.amount
                          ? `${entry.amount}đ`
                          : "Không có QR"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Center: Amount + QR Image */}
            <div className="my-3 flex flex-col items-center justify-center">
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-sm font-semibold text-slate-500">
                  Mã QR thanh toán {getSubjectLabel(activeMon)}:
                </span>
                <span className="text-xl font-extrabold text-red-600">
                  {activeQrEntry?.amount ? `${activeQrEntry.amount} VNĐ` : "---"}
                </span>
              </div>

              <div className="qr-white-box inline-flex items-center justify-center bg-white border border-slate-200 rounded-xl p-3 min-w-[215px] min-h-[215px] shadow-sm relative overflow-hidden">
                {selectedProgress.absent ? (
                  <div className="text-sm text-amber-800 font-semibold px-4 flex flex-col items-center gap-2 max-w-[240px]">
                    <Lock className="w-9 h-9 text-amber-500" />
                    <span>
                      Thí sinh đã được đánh dấu <strong>VẮNG THI</strong>. Toàn bộ mã QR đã bị khóa.
                    </span>
                  </div>
                ) : activeBlockingMon ? (
                  <div className="text-sm text-amber-700 font-semibold px-4 flex flex-col items-center gap-2">
                    <Lock className="w-8 h-8 text-amber-500" />
                    <span>
                      Vui lòng quét xong {getSubjectLabel(activeBlockingMon)} trước để mở khóa{" "}
                      {getSubjectLabel(activeMon)}.
                    </span>
                  </div>
                ) : isCurrentMonDone ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-3 text-center bg-green-50/80 border-2 border-green-400 rounded-xl w-[215px] h-[215px]">
                    <div className="w-14 h-14 rounded-full bg-green-100 text-green-700 flex items-center justify-center shadow-xs">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <div className="text-base font-extrabold text-green-800 tracking-wide">
                      ĐÃ THANH TOÁN
                    </div>
                    <div className="text-xs font-bold text-green-700">
                      {getSubjectLabel(activeMon)}
                      {activeQrEntry?.amount ? ` · ${activeQrEntry.amount}đ` : ""}
                    </div>
                    {selectedProgress[`m${activeMon}`] && (
                      <div className="text-[11px] font-semibold text-green-700/80 bg-white/80 px-2.5 py-0.5 rounded-full border border-green-200">
                        Lúc {formatTime(selectedProgress[`m${activeMon}`])}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Nhấn tab môn tiếp theo hoặc tra cứu lại
                    </div>
                  </div>
                ) : activeQrEntry?.qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeQrEntry.qrDataUrl}
                    alt={`Mã QR Môn ${activeMon}`}
                    className="max-w-[215px] max-h-[215px] object-contain"
                  />
                ) : activeQrEntry ? (
                  <div className="text-sm text-sky-700 font-semibold px-4 flex flex-col items-center gap-2">
                    <Loader2 className="w-7 h-7 animate-spin text-sky-600" />
                    <span>Đang tải mã QR...</span>
                  </div>
                ) : qrData[activeMon].size === 0 ? (
                  <div className="text-sm text-slate-400 px-4">
                    Chưa nạp file Excel Môn {activeMon}.
                    <br />
                    <Link href="/admin" className="text-blue-600 underline font-semibold">
                      Đi tới trang Nạp dữ liệu
                    </Link>
                  </div>
                ) : (
                  <div className="text-sm text-slate-400 px-4">
                    Thí sinh này không có mã QR trong file Excel Môn {activeMon}.
                  </div>
                )}
              </div>
            </div>

            {/* Bottom: Balanced Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2 border-t border-slate-100">
              <button
                onClick={handleConfirm}
                disabled={
                  isCurrentMonDone ||
                  Boolean(activeBlockingMon) ||
                  Boolean(selectedProgress.failed) ||
                  Boolean(selectedProgress.absent)
                }
                className="btn-60fps flex-1 min-w-[200px] px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
              >
                {selectedProgress.absent
                  ? "Thí sinh vắng thi (Đã khóa)"
                  : selectedProgress.failed
                  ? "Thí sinh đã trượt"
                  : activeBlockingMon
                  ? `Cần quét Môn ${activeBlockingMon} trước`
                  : isCurrentMonDone
                  ? activeMon === 4
                    ? "Đã xác nhận Môn 4 (ĐẠT)"
                    : `Đã quét Môn ${activeMon}`
                  : activeMon === 4
                  ? "Xác nhận Môn 4 → ĐẠT"
                  : `Xác nhận đã quét ${getSubjectLabel(activeMon)}`}
              </button>

              {isCurrentMonDone && !selectedProgress.failed && !selectedProgress.absent && (
                <button
                  onClick={handleUndo}
                  className="btn-60fps px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                  Hoàn tác
                </button>
              )}

              {selectedProgress.failed ? (
                <button
                  onClick={() => selectedCccd && undoFailed(selectedCccd)}
                  className="btn-60fps px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                  Hủy trạng thái trượt
                </button>
              ) : (
                !selectedProgress.passed && !selectedProgress.absent && !isCurrentMonDone && (
                  <button
                    onClick={() => {
                      if (!selectedCccd) return;
                      const moto = isMotoClass(selectedCandidate.hang);
                      const failStage =
                        activeMon === 2
                          ? isCurrentMonDone
                            ? "Hình"
                            : "Lý thuyết"
                          : activeMon === 3
                          ? isCurrentMonDone
                            ? "Đường trường"
                            : "Hình"
                          : moto
                          ? "Hình"
                          : "Đường trường";
                      const reason = `Trượt ${failStage}`;
                      setFailConfirm({
                        cccd: selectedCccd,
                        sbd: selectedCandidate.sbd,
                        name: selectedCandidate.name,
                        mon: activeMon,
                        reason,
                      });
                    }}
                    className="btn-60fps px-4 py-2.5 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                    Thi trượt
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-5 py-10 px-6 text-center bg-gradient-to-b from-slate-50 to-white border border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-banner.png"
            alt="Trung Tâm Đào Tạo & Sát Hạch Lái Xe Sông Tiền"
            className="max-w-md w-full h-auto object-contain"
          />
          <p className="text-slate-600 text-sm max-w-md">
            Nhập <strong>Số báo danh</strong> hoặc <strong>CCCD</strong> ở ô phía trên rồi nhấn{" "}
            <strong>Enter</strong> để hiện thông tin thí sinh &amp; mã QR thanh toán.
          </p>
          <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold text-slate-500">
            <span className="px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
              1. Nhập SBD
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              2. Quét QR tuần tự từng môn thi
            </span>
            <span className="px-3 py-1 rounded-full bg-green-50 text-green-800 border border-green-200">
              3. Xác nhận quét mã GPLX → ĐÃ THI ĐẠT
            </span>
          </div>
        </div>
      )}

      {/* SweetAlert2-style Center Screen Payment Confirmed Alert (auto-closes in 1s) */}
      {paidAlert &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setPaidAlert(null)}
            className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <div
              ref={paidAlertRef}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-[340px] px-7 py-8 text-center space-y-4"
            >
              <div className="w-20 h-20 mx-auto rounded-full border-4 border-emerald-200 bg-emerald-50/40 flex items-center justify-center">
                <svg
                  className="w-10 h-10 text-emerald-500"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>

              <div className="space-y-1">
                <h3 className="text-2xl font-bold text-slate-700">
                  Đã thanh toán!
                </h3>
                <p className="text-sm text-slate-500">
                  SBD <strong>{paidAlert.sbd}</strong> · {paidAlert.subjectLabel}
                  {paidAlert.isFinalPass ? " (Đạt)" : ""}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* SweetAlert2-style Fail Confirmation Modal */}
      {failConfirm &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setFailConfirm(null)}
            className="fixed inset-0 z-[9999] bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <div
              ref={failConfirmRef}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-[380px] px-7 py-7 text-center space-y-5"
            >
              <div className="w-20 h-20 mx-auto rounded-full border-4 border-amber-200 bg-amber-50/50 flex items-center justify-center">
                <span className="text-4xl font-black text-amber-500 leading-none">!</span>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold text-slate-800">
                  Xác nhận {failConfirm.reason}?
                </h3>
                <p className="text-sm text-slate-500">
                  Thí sinh{" "}
                  <strong className="text-slate-900">
                    SBD {failConfirm.sbd} — {failConfirm.name}
                  </strong>{" "}
                  sẽ được cập nhật trạng thái{" "}
                  <strong className="text-red-600">{failConfirm.reason.toUpperCase()}</strong> và dừng
                  sát hạch.
                </p>
              </div>

              <div className="flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    markFailed(failConfirm.cccd, failConfirm.mon, failConfirm.reason);
                    playErrorSound();
                    setFailConfirm(null);
                  }}
                  className="btn-60fps flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-b from-red-500 to-red-600 hover:from-red-500 hover:to-red-700 text-white font-bold text-sm cursor-pointer"
                >
                  Xác nhận trượt
                </button>
                <button
                  type="button"
                  onClick={() => setFailConfirm(null)}
                  className="btn-60fps flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}

export default function ScanPage() {
  const { isAdmin } = useAuth();
  if (isAdmin) {
    return <AdminDashboard />;
  }
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Đang tải...</div>}>
      <ScanPageContent />
    </Suspense>
  );
}
