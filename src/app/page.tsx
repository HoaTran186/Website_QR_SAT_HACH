"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, CheckCircle2, FolderUp, Loader2, Lock, Search, Undo2, X, XCircle } from "lucide-react";
import type { Candidate, SubjectNumber } from "@/types/exam";
import { formatTime, getSubjectsForClass } from "@/lib/parsers";
import { EMPTY_PROGRESS, useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";
import { AdminDashboard } from "@/components/AdminDashboard";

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

  // Camera scanner
  const [cameraOpen, setCameraOpen] = useState<boolean>(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; isScanning: boolean } | null>(null);

  const selectCandidate = useCallback(
    (cand: Candidate | null, silent = false) => {
      if (!cand) {
        if (!silent) showToast("Không tìm thấy thí sinh với Số báo danh / CCCD này!", "error");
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
    const nextMon = confirmScan(selectedCccd, activeMon);
    if (nextMon) setActiveMon(nextMon);
  };

  const handleUndo = () => {
    if (!selectedCccd) return;
    undoScan(selectedCccd, activeMon);
  };

  const stopCamera = useCallback(async () => {
    if (scannerRef.current?.isScanning) {
      try {
        await scannerRef.current.stop();
      } catch {
        // ignore
      }
    }
    setCameraOpen(false);
  }, []);

  const startCamera = async () => {
    setCameraOpen(true);
    setTimeout(async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const qr = new Html5Qrcode("qr-reader-container");
        scannerRef.current = qr;
        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            setSearchInput(decodedText);
            const cand = findCandidate(decodedText);
            if (cand) {
              stopCamera();
              selectCandidate(cand);
              showToast(`Đã quét: SBD ${cand.sbd} - ${cand.name}`, "success");
            }
          },
          () => {}
        );
      } catch {
        showToast("Không thể mở camera (cần HTTPS hoặc localhost)", "error");
        setCameraOpen(false);
      }
    }, 100);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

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
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Nhập Số báo danh (VD: 1, 112) hoặc CCCD..."
            className="w-full pl-10 pr-4 py-2.5 text-base font-semibold bg-slate-50/70 border-2 border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-sky-600 focus:ring-4 focus:ring-sky-600/10 transition"
            autoFocus
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSearch}
            className="flex-1 sm:flex-none justify-center px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Tra cứu
          </button>
          <button
            onClick={cameraOpen ? stopCamera : startCamera}
            className="flex-1 sm:flex-none justify-center px-3.5 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Camera className="w-4 h-4 text-sky-600" />
            {cameraOpen ? "Tắt Camera" : "Quét Camera"}
          </button>
        </div>
      </div>

      {cameraOpen && (
        <div className="mt-4 max-w-md rounded-xl overflow-hidden border-2 border-blue-600 bg-black">
          <div id="qr-reader-container" className="w-full" />
          <div className="p-2 bg-slate-900 text-center">
            <button
              onClick={stopCamera}
              className="px-3 py-1 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Đóng Camera
            </button>
          </div>
        </div>
      )}

      {selectedCandidate ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 items-stretch">
          {/* Left: Candidate Info (Balanced 50%) */}
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <span className="inline-block bg-blue-700 text-white text-lg font-extrabold px-4 py-1 rounded-lg tracking-wide">
                  SBD: {selectedCandidate.sbd || "---"}
                </span>
                {selectedProgress.failed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300">
                    <XCircle className="w-3.5 h-3.5" />
                    KHÔNG ĐẠT ({selectedProgress.failedReason || "Thi trượt"})
                  </span>
                ) : selectedProgress.passed ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ĐÃ THI ĐẠT
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    Đang thi sát hạch
                  </span>
                )}
              </div>

              <h3 className="text-2xl font-extrabold text-slate-900 mt-3.5 mb-3">
                {selectedCandidate.name}
              </h3>

              {/* 2x2 balanced metadata grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                <div className="bg-white rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">Số CCCD</div>
                  <div className="font-bold text-slate-900 font-mono mt-0.5">
                    {selectedCandidate.cccd}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">Ngày sinh</div>
                  <div className="font-bold text-slate-900 mt-0.5">{selectedCandidate.dob}</div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">Hạng GPLX</div>
                  <div className="font-extrabold text-blue-700 mt-0.5">
                    {selectedCandidate.hang}
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-slate-200 px-3 py-2">
                  <div className="text-xs text-slate-500">Nội dung SH</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedCandidate.noiDungSh || "---"}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg border border-slate-200 px-3 py-2 mt-2.5 text-sm">
                <div className="text-xs text-slate-500">Nơi cư trú</div>
                <div className="font-medium text-slate-800 mt-0.5">
                  {selectedCandidate.address || "---"}
                </div>
              </div>
            </div>

            {/* Subject progress summary at bottom */}
            <div className="mt-4 pt-3 border-t border-slate-200 space-y-1.5">
              <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                Tiến độ lệ phí các môn
              </div>
              {selectedSubjects.map((mon) => {
                const ts = selectedProgress[`m${mon}`];
                const entry = qrData[mon].get(selectedCandidate.cccd);
                return (
                  <div key={mon} className="flex justify-between items-center text-sm">
                    <span className="text-slate-600 font-medium">
                      Môn {mon} {mon === 4 ? "(115.000đ)" : ""}
                    </span>
                    {ts ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">
                        ✓ Đã quét ({formatTime(ts)})
                      </span>
                    ) : entry ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">
                        Chưa quét — {entry.amount}đ
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Không có trong file</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Stepper + QR (Balanced 50%) */}
          <div className="bg-white rounded-xl border-2 border-slate-200 p-5 flex flex-col justify-between text-center">
            <div>
              {selectedProgress.failed && (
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
                  return (
                    <button
                      key={mon}
                      onClick={() => {
                        if (blockedBy) {
                          showToast(
                            `Chưa quét Môn ${blockedBy}! Vui lòng quét theo đúng thứ tự.`,
                            "error"
                          );
                          return;
                        }
                        setActiveMon(mon);
                      }}
                      className={`p-2.5 rounded-xl border-2 transition ${
                        blockedBy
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
                        {blockedBy && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                        Môn {mon} {mon === 4 ? "(115k)" : ""}
                      </div>
                      <div
                        className={`text-xs mt-0.5 font-semibold ${
                          blockedBy
                            ? "text-slate-400"
                            : ts
                            ? "text-green-700"
                            : "text-slate-500"
                        }`}
                      >
                        {blockedBy
                          ? `Khóa (chờ Môn ${blockedBy})`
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
                  Mã QR thanh toán Môn {activeMon}:
                </span>
                <span className="text-xl font-extrabold text-red-600">
                  {activeQrEntry?.amount ? `${activeQrEntry.amount} VNĐ` : "---"}
                </span>
              </div>

              <div className="inline-flex items-center justify-center bg-white border border-slate-200 rounded-xl p-3 min-w-[215px] min-h-[215px] shadow-sm">
                {activeBlockingMon ? (
                  <div className="text-sm text-amber-700 font-semibold px-4 flex flex-col items-center gap-2">
                    <Lock className="w-8 h-8 text-amber-500" />
                    <span>
                      Vui lòng quét xong Môn {activeBlockingMon} trước để mở khóa Môn {activeMon}.
                    </span>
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
                  isCurrentMonDone || Boolean(activeBlockingMon) || Boolean(selectedProgress.failed)
                }
                className="flex-1 min-w-[200px] px-5 py-2.5 rounded-xl bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white font-bold text-sm transition cursor-pointer"
              >
                {selectedProgress.failed
                  ? "Thí sinh đã trượt"
                  : activeBlockingMon
                  ? `Cần quét Môn ${activeBlockingMon} trước`
                  : isCurrentMonDone
                  ? activeMon === 4
                    ? "Đã xác nhận Môn 4 (ĐẠT)"
                    : `Đã quét Môn ${activeMon}`
                  : activeMon === 4
                  ? "Xác nhận Môn 4 → ĐẠT"
                  : `Xác nhận đã quét Môn ${activeMon}`}
              </button>

              {isAdmin && isCurrentMonDone && !selectedProgress.failed && (
                <button
                  onClick={handleUndo}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                  Hoàn tác
                </button>
              )}

              {selectedProgress.failed ? (
                isAdmin && (
                  <button
                    onClick={() => selectedCccd && undoFailed(selectedCccd)}
                    className="px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                    Hủy trạng thái trượt
                  </button>
                )
              ) : (
                !selectedProgress.passed && (
                  <button
                    onClick={() => {
                      if (!selectedCccd) return;
                      if (
                        confirm(
                          `Xác nhận cập nhật thí sinh "${selectedCandidate.name}" THI TRƯỢT ở Môn ${activeMon}?`
                        )
                      ) {
                        markFailed(selectedCccd, activeMon);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl border-2 border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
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
              1. Nhập SBD / Quét Camera
            </span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
              2. Quét QR tuần tự Môn 2 → 4
            </span>
            <span className="px-3 py-1 rounded-full bg-green-50 text-green-800 border border-green-200">
              3. Xong Môn 4 → ĐÃ THI ĐẠT
            </span>
          </div>
        </div>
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
