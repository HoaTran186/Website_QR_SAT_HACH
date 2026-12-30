"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, FolderUp, UserCheck, UserX } from "lucide-react";
import type { SubjectNumber } from "@/types/exam";
import { formatTime, isMotoClass } from "@/lib/parsers";
import { EMPTY_PROGRESS, useExam } from "@/context/ExamContext";
import { useAuth } from "@/context/AuthContext";
import { animateEntrance } from "@/lib/animations";

export default function DanhSachPage() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const {
    candidates,
    allClasses,
    qrData,
    progress,
    stats,
    confirmScan,
    undoScan,
    toggleAbsent,
  } = useExam();

  const handleAdminTogglePayment = (
    e: React.MouseEvent,
    cccd: string,
    mon: SubjectNumber,
    isPaid: boolean
  ) => {
    e.stopPropagation();
    if (isPaid) {
      undoScan(cccd, mon);
    } else {
      confirmScan(cccd, mon);
    }
  };

  type StatusFilter =
    | "all"
    | "passed"
    | "failed"
    | "absent"
    | "pending"
    | "unpaid_hinh"
    | "paid_hinh"
    | "unpaid_duong"
    | "paid_duong"
    | "unpaid_gplx";

  const [filterText, setFilterText] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");
  const [filterClass, setFilterClass] = useState<string>("all");
  const [filterTeacherGroup, setFilterTeacherGroup] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const kpiRef = useRef<HTMLElement>(null);

  const allTeacherGroups = useMemo(() => {
    const s = new Set<string>();
    candidates.forEach((c) => {
      const g = (c.teacherGroup || "").trim();
      if (g) s.add(g);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "vi"));
  }, [candidates]);

  useEffect(() => {
    if (candidates.length > 0 && kpiRef.current) {
      animateEntrance(kpiRef.current.querySelectorAll(".anime-kpi"), {
        delayStep: 50,
        duration: 480,
        y: 14,
      });
    }
  }, [candidates.length]);

  const filteredCandidates = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return candidates.filter((c) => {
      const p = progress[c.cccd] || EMPTY_PROGRESS;
      if (filterStatus === "passed" && (!p.passed || p.failed || p.absent)) return false;
      if (filterStatus === "failed" && (!p.failed || p.absent)) return false;
      if (filterStatus === "absent" && !p.absent) return false;
      if (filterStatus === "pending" && (p.passed || p.failed || p.absent)) return false;
      if (filterStatus === "unpaid_hinh" && (p.m2 || p.absent || !qrData[2].has(c.cccd))) {
        return false;
      }
      if (filterStatus === "paid_hinh" && !p.m2) return false;
      if (
        filterStatus === "unpaid_duong" &&
        (isMotoClass(c.hang) || p.m3 || p.absent || !qrData[3].has(c.cccd))
      ) {
        return false;
      }
      if (filterStatus === "paid_duong" && (isMotoClass(c.hang) || !p.m3)) return false;
      if (filterStatus === "unpaid_gplx" && (p.m4 || p.absent || !qrData[4].has(c.cccd))) {
        return false;
      }
      if (filterClass !== "all" && c.hang !== filterClass) return false;
      if (filterTeacherGroup !== "all" && (c.teacherGroup || "").trim() !== filterTeacherGroup) {
        return false;
      }
      if (q) {
        const match =
          c.sbd.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.cccd.includes(q) ||
          (c.teacherGroup || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [candidates, progress, qrData, filterText, filterStatus, filterClass, filterTeacherGroup]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterText, filterStatus, filterClass, filterTeacherGroup, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  const visibleCandidates = useMemo(
    () => filteredCandidates.slice(startIdx, startIdx + pageSize),
    [filteredCandidates, startIdx, pageSize]
  );

  const pageNumbers = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push("...");
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, safePage]);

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

  return (
    <div className="space-y-5">
      {/* Stats */}
      <section ref={kpiRef} className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-slate-500">Tổng thí sinh</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-blue-500 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-slate-500">Hình</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-600 mt-1">{stats.m2}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-violet-500 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-slate-500">Đường trường</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-violet-600 mt-1">{stats.m3}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-green-600 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-green-700">Đã thi đạt</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-green-700 mt-1">{stats.passed}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-red-500 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-red-600">Thi trượt</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-red-700 mt-1">{stats.failed}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 shadow-xs p-3.5">
          <div className="text-xs font-bold uppercase text-amber-700">Vắng thi</div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">{stats.absent}</div>
        </div>
      </section>

      {/* Table */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Danh sách thí sinh</h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? "Admin: Bấm trực tiếp vào ô Hình / Đường trường / Phí GPLX để cập nhật hoặc hủy trạng thái thanh toán"
                : "Bấm vào bất kỳ dòng nào để mở nhanh mã QR thanh toán của thí sinh đó"}
            </p>
          </div>
          <span className="text-sm font-semibold text-slate-600">
            {filteredCandidates.length} / {candidates.length} thí sinh
          </span>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 mb-3.5">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Lọc theo SBD, họ tên, CCCD, Nhóm GV..."
            className="w-full sm:w-auto sm:min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
          />
          <div className="grid grid-cols-2 sm:flex gap-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as StatusFilter)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Tất cả trạng thái</option>
              <optgroup label="Kết quả sát hạch">
                <option value="passed">Đã thi đạt</option>
                <option value="failed">Thi trượt (Không đạt)</option>
                <option value="absent">Vắng thi</option>
                <option value="pending">Đang thi</option>
              </optgroup>
              <optgroup label="Trạng thái lệ phí">
                <option value="unpaid_hinh">Chưa đóng tiền Hình</option>
                <option value="paid_hinh">Đã đóng tiền Hình</option>
                <option value="unpaid_duong">Chưa đóng tiền Đường trường</option>
                <option value="paid_duong">Đã đóng tiền Đường trường</option>
                <option value="unpaid_gplx">Chưa đóng Phí cấp GPLX</option>
              </optgroup>
            </select>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Tất cả hạng GPLX</option>
              {allClasses.map((cls) => (
                <option key={cls} value={cls}>
                  Hạng {cls}
                </option>
              ))}
            </select>
            {allTeacherGroups.length > 0 && (
              <select
                value={filterTeacherGroup}
                onChange={(e) => setFilterTeacherGroup(e.target.value)}
                className="col-span-2 sm:col-span-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white sm:max-w-[230px]"
              >
                <option value="all">Tất cả Nhóm GV ({allTeacherGroups.length})</option>
                {allTeacherGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Mobile Card View (< md) */}
        <div className="md:hidden space-y-2.5 max-h-[600px] overflow-y-auto">
          {filteredCandidates.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm">
              Không tìm thấy thí sinh phù hợp.
            </div>
          ) : (
            visibleCandidates.map((c) => {
              const p = progress[c.cccd] || EMPTY_PROGRESS;
              return (
                <div
                  key={c.cccd + c.sbd + "-m"}
                  onClick={() => router.push(`/?sbd=${encodeURIComponent(c.sbd)}`)}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 active:bg-sky-50 cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-sky-700 text-white text-xs font-extrabold">
                        SBD {c.sbd}
                      </span>
                      <span className="text-xs font-bold text-sky-700">Hạng {c.hang}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.absent ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                          VẮNG THI
                        </span>
                      ) : p.failed ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800">
                          KHÔNG ĐẠT
                        </span>
                      ) : p.passed ? (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-green-100 text-green-800">
                          ĐÃ THI ĐẠT
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700">
                          Đang thi
                        </span>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleAbsent(c.cccd, !p.absent);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
                            p.absent
                              ? "bg-white border-slate-300 text-slate-700"
                              : "bg-amber-50 border-amber-300 text-amber-800"
                          }`}
                        >
                          {p.absent ? "Hủy vắng" : "Báo vắng"}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="font-bold text-slate-900 text-sm">{c.name}</div>
                  <div className="text-xs text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>CCCD: {c.cccd}</span>
                    <span>NS: {c.dob}</span>
                    {c.noiDungSh && <span>{c.noiDungSh}</span>}
                    {c.teacherGroup && (
                      <span className="font-semibold text-sky-700">GV: {c.teacherGroup}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {([2, 3, 4] as SubjectNumber[]).map((m) => {
                      if (m === 3 && isMotoClass(c.hang)) return null;
                      const ts = p[`m${m}`];
                      const hasQr = qrData[m].has(c.cccd);
                      if (!ts && !hasQr && !isAdmin) return null;
                      const label = m === 2 ? "Hình" : m === 3 ? "Đường" : "GPLX";
                      if (isAdmin && !p.absent) {
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={(e) => handleAdminTogglePayment(e, c.cccd, m, Boolean(ts))}
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                              ts
                                ? "bg-green-100 border-green-300 text-green-800 hover:bg-green-200"
                                : "bg-white border-slate-300 text-slate-700 hover:border-sky-500 hover:text-sky-700"
                            }`}
                          >
                            {label}: {ts ? `✓ ${formatTime(ts)}` : "Chờ TT"}
                          </button>
                        );
                      }
                      return (
                        <span
                          key={m}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ts
                              ? "bg-green-100 text-green-800"
                              : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          {label}: {ts ? `✓ ${formatTime(ts)}` : "Chờ quét"}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (>= md) — fits 100% width with no horizontal scroll */}
        <div className="hidden md:block max-h-[600px] overflow-y-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left border-collapse table-auto">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b-2 border-slate-200 text-slate-700 font-bold">
              <tr>
                <th className="py-2.5 px-2.5 whitespace-nowrap">SBD</th>
                <th className="py-2.5 px-2.5">Thí sinh (CCCD · NS)</th>
                <th className="py-2.5 px-2.5">Hạng / Nội dung</th>
                <th className="py-2.5 px-2.5">Nhóm GV</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Hình</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Đường trường</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap">Phí GPLX</th>
                <th className="py-2.5 px-2.5 whitespace-nowrap">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Không tìm thấy thí sinh phù hợp.
                  </td>
                </tr>
              ) : (
                visibleCandidates.map((c) => {
                  const p = progress[c.cccd] || EMPTY_PROGRESS;
                  return (
                    <tr
                      key={c.cccd + c.sbd}
                      onClick={() => router.push(`/?sbd=${encodeURIComponent(c.sbd)}`)}
                      className="hover:bg-sky-50/70 cursor-pointer transition"
                    >
                      <td className="py-2 px-2.5 font-extrabold text-sm text-slate-900 whitespace-nowrap">
                        {c.sbd}
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="font-bold text-slate-900 text-[13px] leading-tight">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {c.cccd} · {c.dob}
                        </div>
                      </td>
                      <td className="py-2 px-2.5">
                        <span className="inline-block font-extrabold text-sky-700 bg-sky-50 border border-sky-200/80 px-1.5 py-0.5 rounded text-[11px]">
                          {c.hang}
                        </span>
                        <div className="text-[11px] text-slate-600 mt-0.5 leading-tight">
                          {c.noiDungSh || "---"}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 font-medium text-sky-800 max-w-[180px] leading-snug">
                        {c.teacherGroup || "---"}
                      </td>
                      {([2, 3, 4] as SubjectNumber[]).map((m) => {
                        if (m === 3 && isMotoClass(c.hang)) {
                          return (
                            <td key={m} className="py-2 px-2 text-center whitespace-nowrap">
                              <span className="text-[11px] text-slate-400 italic">Không thi</span>
                            </td>
                          );
                        }
                        const ts = p[`m${m}`];
                        const hasQr = qrData[m].has(c.cccd);
                        return (
                          <td key={m} className="py-2 px-2 text-center whitespace-nowrap">
                            {isAdmin && !p.absent ? (
                              <button
                                type="button"
                                onClick={(e) => handleAdminTogglePayment(e, c.cccd, m, Boolean(ts))}
                                title={
                                  ts
                                    ? "Bấm để hủy trạng thái đã thanh toán"
                                    : "Bấm để xác nhận đã thanh toán"
                                }
                                className={`px-2 py-0.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                                  ts
                                    ? "bg-green-100 border-green-300 text-green-800 hover:bg-green-200"
                                    : hasQr
                                    ? "bg-slate-100 border-slate-200 text-slate-700 hover:bg-sky-50 hover:border-sky-400 hover:text-sky-700"
                                    : "bg-white border-dashed border-slate-300 text-slate-400 hover:border-sky-400 hover:text-sky-700"
                                }`}
                              >
                                {ts ? `✓ ${formatTime(ts)}` : hasQr ? "Chờ quét" : "Cập nhật"}
                              </button>
                            ) : ts ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">
                                ✓ {formatTime(ts)}
                              </span>
                            ) : hasQr ? (
                              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                                Chờ quét
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {p.absent ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              VẮNG THI
                            </span>
                          ) : p.failed ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                              KHÔNG ĐẠT ({p.failedReason || "Trượt"})
                            </span>
                          ) : p.passed ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">
                              ĐÃ THI ĐẠT
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                              Đang thi
                            </span>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleAbsent(c.cccd, !p.absent);
                              }}
                              title={p.absent ? "Hủy trạng thái vắng thi" : "Đánh dấu học viên vắng thi"}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border transition cursor-pointer ${
                                p.absent
                                  ? "bg-white hover:bg-slate-50 border-slate-300 text-slate-700"
                                  : "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-800"
                              }`}
                            >
                              {p.absent ? (
                                <>
                                  <UserCheck className="w-3 h-3" />
                                  Hủy vắng
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3 h-3" />
                                  Vắng
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredCandidates.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
              <span>
                Hiển thị{" "}
                <strong>
                  {startIdx + 1}–{Math.min(startIdx + pageSize, filteredCandidates.length)}
                </strong>{" "}
                / <strong>{filteredCandidates.length}</strong> thí sinh
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="ml-1 px-2 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-700 cursor-pointer"
              >
                <option value={25}>25 / trang</option>
                <option value={50}>50 / trang</option>
                <option value={100}>100 / trang</option>
              </select>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1 flex-wrap justify-center">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-700 inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Trước
                </button>

                {pageNumbers.map((item, idx) =>
                  item === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      className="px-2 py-1 text-xs font-bold text-slate-400"
                    >
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => setCurrentPage(item)}
                      className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                        item === safePage
                          ? "bg-sky-700 text-white shadow-xs"
                          : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold text-slate-700 inline-flex items-center gap-1 transition cursor-pointer"
                >
                  Sau
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
