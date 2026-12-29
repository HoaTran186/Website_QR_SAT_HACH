"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Download,
  FolderUp,
  PieChart,
  QrCode,
  Users,
  XCircle,
} from "lucide-react";
import { EMPTY_PROGRESS, useExam } from "@/context/ExamContext";
import { isMotoClass } from "@/lib/parsers";
import { animateEntrance } from "@/lib/animations";

export function AdminDashboard() {
  const {
    examId,
    examDate,
    savedExams,
    candidates,
    qrData,
    progress,
    stats,
    handleExportExcel,
    handleSelectExam,
  } = useExam();

  const dashRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (candidates.length > 0 && dashRef.current) {
      animateEntrance(dashRef.current.querySelectorAll(".anime-dash"), {
        delayStep: 55,
        duration: 520,
        y: 16,
      });
    }
  }, [examId, candidates.length]);

  const passRate =
    stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0;
  const failRate =
    stats.total > 0 ? Math.round((stats.failed / stats.total) * 100) : 0;
  const inProgressCount = Math.max(0, stats.total - stats.passed - stats.failed);
  const inProgressRate = Math.max(0, 100 - passRate - failRate);

  // Per-subject stats (Môn 2, Môn 3, Môn 4): passed/scanned vs failed at that subject vs pending
  const subjectStats = useMemo(() => {
    const calc = (mon: 2 | 3 | 4, label: string, subLabel: string) => {
      let eligible = 0;
      let done = 0;
      let failedHere = 0;
      candidates.forEach((c) => {
        if (mon === 3 && isMotoClass(c.hang)) return;
        eligible++;
        const p = progress[c.cccd] || EMPTY_PROGRESS;
        if (p[`m${mon}`]) done++;
        if (p.failed && (p.failedReason || "").includes(`Môn ${mon}`)) {
          failedHere++;
        }
      });
      const pending = Math.max(0, eligible - done - failedHere);
      const donePct = eligible > 0 ? Math.round((done / eligible) * 100) : 0;
      const failPct = eligible > 0 ? Math.round((failedHere / eligible) * 100) : 0;
      return { mon, label, subLabel, eligible, done, failedHere, pending, donePct, failPct };
    };

    return [
      calc(2, "Hình", "70k / 350k"),
      calc(3, "Đường trường", "Ô tô (80k)"),
      calc(4, "Phí cấp GPLX", "115k — Đạt"),
    ];
  }, [candidates, progress]);

  // Breakdown by GPLX class
  const classBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { hang: string; total: number; m2: number; m3: number; passed: number; failed: number }
    >();
    candidates.forEach((c) => {
      const h = c.hang || "Khác";
      if (!map.has(h)) {
        map.set(h, { hang: h, total: 0, m2: 0, m3: 0, passed: 0, failed: 0 });
      }
      const row = map.get(h)!;
      row.total++;
      const p = progress[c.cccd] || EMPTY_PROGRESS;
      if (p.m2) row.m2++;
      if (p.m3) row.m3++;
      if (p.failed) row.failed++;
      else if (p.passed || p.m4) row.passed++;
    });
    return Array.from(map.values()).sort((a, b) => a.hang.localeCompare(b.hang));
  }, [candidates, progress]);

  if (candidates.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-banner.png"
          alt="Trung Tâm Sông Tiền"
          className="max-w-sm w-full mx-auto object-contain"
        />
        <p className="text-slate-600 text-base font-medium">
          Chưa có dữ liệu kỳ sát hạch nào. Hãy nạp danh sách thí sinh &amp; mã QR để bắt đầu!
        </p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-bold text-sm transition"
        >
          <FolderUp className="w-4 h-4" />
          Đi tới Nạp dữ liệu &amp; Quản trị
        </Link>
      </div>
    );
  }

  // Donut Chart SVG math (r = 54, circumference = 2 * PI * 54 ≈ 339.29)
  const radius = 54;
  const circ = 2 * Math.PI * radius;
  const passDash = (passRate / 100) * circ;
  const failDash = (failRate / 100) * circ;

  return (
    <div ref={dashRef} className="space-y-5">
      {/* Top Banner + Quick Actions */}
      <section className="anime-dash bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
            Dashboard Quản trị Kỳ Sát Hạch
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Khóa: {examId}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Ngày thi: <strong>{examDate || "---"}</strong> · Tổng số:{" "}
            <strong>{stats.total}</strong> thí sinh · Mã QR:{" "}
            <strong>
              M2 ({qrData[2].size}) · M3 ({qrData[3].size}) · M4 ({qrData[4].size})
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Xuất Excel
          </button>
          <Link
            href="/danh-sach"
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold inline-flex items-center gap-1.5 transition"
          >
            <Users className="w-4 h-4 text-sky-700" />
            Danh sách
          </Link>
          <Link
            href="/admin"
            className="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-xs transition"
          >
            <FolderUp className="w-4 h-4" />
            Nạp dữ liệu &amp; User
          </Link>
        </div>
      </section>

      {/* 5 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="anime-dash bg-white rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Tổng thí sinh</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1.5">{stats.total}</div>
          <div className="text-xs text-slate-400 mt-1">Đang thi: {inProgressCount}</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-blue-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Hình</span>
            <QrCode className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-3xl font-extrabold text-blue-600 mt-1.5">{stats.m2}</div>
          <div className="text-xs text-slate-400 mt-1">/ {qrData[2].size} mã QR Hình</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-violet-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Đường trường</span>
            <QrCode className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-3xl font-extrabold text-violet-600 mt-1.5">{stats.m3}</div>
          <div className="text-xs text-slate-400 mt-1">/ {qrData[3].size} mã QR Ô tô</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-green-600 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-green-700">
            <span>Đã thi đạt</span>
            <CheckCircle2 className="w-4 h-4 text-green-600" />
          </div>
          <div className="text-3xl font-extrabold text-green-700 mt-1.5">{stats.passed}</div>
          <div className="text-xs font-semibold text-green-600 mt-1">Tỷ lệ đậu: {passRate}%</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-red-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-red-600">
            <span>Thi trượt</span>
            <XCircle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-3xl font-extrabold text-red-700 mt-1.5">{stats.failed}</div>
          <div className="text-xs font-semibold text-red-500 mt-1">Tỷ lệ rớt: {failRate}%</div>
        </div>
      </section>

      {/* Charts Row: Donut Chart + Per-Subject Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Donut Chart: Overall Pass/Fail/Pending */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <PieChart className="w-4 h-4 text-sky-700" />
            Biểu đồ Tỷ lệ Đậu / Rớt toàn kỳ
          </h3>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="18"
                />
                {passDash > 0 && (
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#16a34a"
                    strokeWidth="18"
                    strokeDasharray={`${passDash} ${circ}`}
                    strokeDashoffset="0"
                  />
                )}
                {failDash > 0 && (
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#ef4444"
                    strokeWidth="18"
                    strokeDasharray={`${failDash} ${circ}`}
                    strokeDashoffset={-passDash}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold text-green-700">{passRate}%</span>
                <span className="text-[11px] font-bold text-slate-500 uppercase">Tỷ lệ đậu</span>
              </div>
            </div>

            <div className="space-y-3 text-sm w-full sm:w-auto">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-green-600" />
                  Đã thi đạt
                </span>
                <span className="font-extrabold text-green-700">
                  {stats.passed} ({passRate}%)
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-red-500" />
                  Thi trượt
                </span>
                <span className="font-extrabold text-red-600">
                  {stats.failed} ({failRate}%)
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-3 h-3 rounded-full bg-slate-300" />
                  Đang thi
                </span>
                <span className="font-bold text-slate-600">
                  {inProgressCount} ({inProgressRate}%)
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Per-Subject Bar Chart */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-sky-700" />
            Biểu đồ Tỷ lệ Đậu / Rớt theo từng Phần thi (Môn 2 → 4)
          </h3>

          <div className="space-y-4">
            {subjectStats.map((s) => (
              <div key={s.mon} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <div>
                    <span className="font-extrabold text-slate-900">{s.label}</span>{" "}
                    <span className="text-xs text-slate-500">— {s.subLabel}</span>
                  </div>
                  <div className="text-xs font-bold flex items-center gap-3">
                    <span className="text-green-700">
                      Đạt/Quét: {s.done} ({s.donePct}%)
                    </span>
                    <span className="text-red-600">
                      Rớt: {s.failedHere} ({s.failPct}%)
                    </span>
                    <span className="text-slate-400">Chờ: {s.pending}</span>
                  </div>
                </div>
                <div className="w-full h-5 rounded-lg bg-slate-100 overflow-hidden flex">
                  {s.donePct > 0 && (
                    <div
                      className={`h-full transition-all duration-300 flex items-center justify-center text-[10px] font-bold text-white ${
                        s.mon === 4
                          ? "bg-green-600"
                          : s.mon === 3
                          ? "bg-violet-500"
                          : "bg-blue-500"
                      }`}
                      style={{ width: `${s.donePct}%` }}
                    >
                      {s.donePct >= 12 ? `${s.donePct}%` : ""}
                    </div>
                  )}
                  {s.failPct > 0 && (
                    <div
                      className="bg-red-500 h-full transition-all duration-300 flex items-center justify-center text-[10px] font-bold text-white"
                      style={{ width: `${s.failPct}%` }}
                    >
                      {s.failPct >= 12 ? `${s.failPct}%` : ""}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Grid: Class Breakdown Table + Chart + Saved Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Breakdown by Class */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">
            Bảng &amp; Biểu đồ Tỷ lệ Đậu / Rớt theo từng Hạng GPLX
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                <tr>
                  <th className="py-2.5 px-3">Hạng</th>
                  <th className="py-2.5 px-3 text-right">Tổng</th>
                  <th className="py-2.5 px-3 text-right">Hình</th>
                  <th className="py-2.5 px-3 text-right">Đường trường</th>
                  <th className="py-2.5 px-3 text-right text-green-700">Đạt</th>
                  <th className="py-2.5 px-3 text-right text-red-600">Rớt</th>
                  <th className="py-2.5 px-3 min-w-[140px]">Biểu đồ Đậu / Rớt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classBreakdown.map((row) => {
                  const pPct = row.total > 0 ? Math.round((row.passed / row.total) * 100) : 0;
                  const fPct = row.total > 0 ? Math.round((row.failed / row.total) * 100) : 0;
                  return (
                    <tr key={row.hang} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-extrabold text-sky-700">{row.hang}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{row.total}</td>
                      <td className="py-2.5 px-3 text-right text-blue-600 font-semibold">
                        {row.m2}
                      </td>
                      <td className="py-2.5 px-3 text-right text-violet-600 font-semibold">
                        {isMotoClass(row.hang) ? (
                          <span className="text-xs text-slate-400 italic">Không thi</span>
                        ) : (
                          row.m3
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right text-green-700 font-bold">
                        {row.passed}
                      </td>
                      <td className="py-2.5 px-3 text-right text-red-600 font-bold">
                        {row.failed}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden flex">
                            <div className="bg-green-600 h-full" style={{ width: `${pPct}%` }} />
                            <div className="bg-red-500 h-full" style={{ width: `${fPct}%` }} />
                          </div>
                          <span className="text-xs font-bold text-slate-700 w-9 text-right">
                            {pPct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Saved Exams Quick Switcher */}
        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <h3 className="text-base font-bold text-slate-900 mb-3">
            Chọn kỳ sát hạch ({savedExams.length})
          </h3>
          <div className="space-y-2 max-h-[320px] overflow-y-auto">
            {savedExams.map((s) => {
              const active = s.examId === examId;
              return (
                <button
                  key={s.examId}
                  onClick={() => !active && handleSelectExam(s.examId)}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    active
                      ? "border-sky-500 bg-sky-50/70"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="font-bold text-sm text-slate-900 flex items-center justify-between gap-2">
                    <span className="truncate">{s.examId}</span>
                    {active && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 shrink-0">
                        Đang xem
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Ngày: {s.examDate || "---"} · {s.candidateCount} thí sinh
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
