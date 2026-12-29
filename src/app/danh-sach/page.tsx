"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderUp } from "lucide-react";
import type { SubjectNumber } from "@/types/exam";
import { formatTime, isMotoClass } from "@/lib/parsers";
import { EMPTY_PROGRESS, useExam } from "@/context/ExamContext";
import { animateEntrance } from "@/lib/animations";

export default function DanhSachPage() {
  const router = useRouter();
  const { candidates, allClasses, qrData, progress, stats } = useExam();

  const [filterText, setFilterText] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"all" | "passed" | "failed" | "pending">("all");
  const [filterClass, setFilterClass] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState<number>(50);
  const kpiRef = useRef<HTMLElement>(null);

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
      if (filterStatus === "passed" && (!p.passed || p.failed)) return false;
      if (filterStatus === "failed" && !p.failed) return false;
      if (filterStatus === "pending" && (p.passed || p.failed)) return false;
      if (filterClass !== "all" && c.hang !== filterClass) return false;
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
  }, [candidates, progress, filterText, filterStatus, filterClass]);

  const visibleCandidates = useMemo(
    () => filteredCandidates.slice(0, visibleCount),
    [filteredCandidates, visibleCount]
  );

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
      <section ref={kpiRef} className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 shadow-xs p-4">
          <div className="text-xs font-bold uppercase text-slate-500">Tổng thí sinh</div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-blue-500 shadow-xs p-4">
          <div className="text-xs font-bold uppercase text-slate-500">Hình</div>
          <div className="text-3xl font-extrabold text-blue-600 mt-1">{stats.m2}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-violet-500 shadow-xs p-4">
          <div className="text-xs font-bold uppercase text-slate-500">Đường trường</div>
          <div className="text-3xl font-extrabold text-violet-600 mt-1">{stats.m3}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-green-600 shadow-xs p-4">
          <div className="text-xs font-bold uppercase text-green-700">Đã thi đạt</div>
          <div className="text-3xl font-extrabold text-green-700 mt-1">{stats.passed}</div>
        </div>
        <div className="anime-kpi bg-white rounded-2xl border border-slate-200 border-l-4 border-l-red-500 shadow-xs p-4">
          <div className="text-xs font-bold uppercase text-red-600">Thi trượt</div>
          <div className="text-3xl font-extrabold text-red-700 mt-1">{stats.failed}</div>
        </div>
      </section>

      {/* Table */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Danh sách thí sinh</h2>
            <p className="text-xs text-slate-500">
              Bấm vào bất kỳ dòng nào để mở nhanh mã QR thanh toán của thí sinh đó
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
              onChange={(e) =>
                setFilterStatus(e.target.value as "all" | "passed" | "failed" | "pending")
              }
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="passed">Đã thi đạt (xong Môn 4)</option>
              <option value="failed">Thi trượt (Không đạt)</option>
              <option value="pending">Đang thi</option>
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
                    {p.failed ? (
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
                      if (!ts && !hasQr) return null;
                      return (
                        <span
                          key={m}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ts
                              ? "bg-green-100 text-green-800"
                              : "bg-white border border-slate-200 text-slate-600"
                          }`}
                        >
                          M{m}: {ts ? `✓ ${formatTime(ts)}` : "Chờ quét"}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View (>= md) */}
        <div className="hidden md:block overflow-x-auto max-h-[600px] overflow-y-auto border border-slate-200 rounded-xl">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b-2 border-slate-200 text-slate-700 font-bold">
              <tr>
                <th className="py-2.5 px-3 whitespace-nowrap">SBD</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Họ và tên</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Ngày sinh</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Số CCCD</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Hạng</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Nội dung SH</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Nhóm GV</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Hình</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Đường trường</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Phí cấp GPLX</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Kết quả</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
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
                      className="hover:bg-blue-50/80 cursor-pointer transition"
                    >
                      <td className="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                        {c.sbd}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {c.name}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">{c.dob}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {c.cccd}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-blue-700 whitespace-nowrap">
                        {c.hang}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {c.noiDungSh || "---"}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-sky-800 whitespace-nowrap">
                        {c.teacherGroup || "---"}
                      </td>
                      {([2, 3, 4] as SubjectNumber[]).map((m) => {
                        if (m === 3 && isMotoClass(c.hang)) {
                          return (
                            <td key={m} className="py-2.5 px-3 whitespace-nowrap">
                              <span className="text-xs text-slate-400 italic">Không thi</span>
                            </td>
                          );
                        }
                        const ts = p[`m${m}`];
                        const hasQr = qrData[m].has(c.cccd);
                        return (
                          <td key={m} className="py-2.5 px-3 whitespace-nowrap">
                            {ts ? (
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
                        {p.failed ? (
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredCandidates.length > visibleCount && (
          <div className="mt-4 text-center">
            <button
              onClick={() => setVisibleCount((v) => v + 50)}
              className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition cursor-pointer"
            >
              Xem thêm ({filteredCandidates.length - visibleCount} thí sinh còn lại)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
