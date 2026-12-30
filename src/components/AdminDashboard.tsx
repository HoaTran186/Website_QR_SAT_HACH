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

  const activeTotal = Math.max(0, stats.total - stats.absent);
  const decidedTotal = stats.passed + stats.failed;
  const passRate =
    decidedTotal > 0 ? Math.round((stats.passed / decidedTotal) * 100) : 0;
  const failRate =
    decidedTotal > 0 ? Math.round((stats.failed / decidedTotal) * 100) : 0;
  const inProgressCount = Math.max(0, activeTotal - decidedTotal);
  const inProgressRate =
    activeTotal > 0 ? Math.round((inProgressCount / activeTotal) * 100) : 0;

  // Helper: determine which exam parts (L = Lý thuyết, H = Hình, Đ = Đường trường) a candidate must take
  // based on their Nội dung SH (e.g. "SH lần đầu L+H", "SH lại H+Đ", "SH lại Đ", "SH lại H").
  const getExamParts = (noiDungSh: string, hang: string) => {
    const moto = isMotoClass(hang);
    const raw = (noiDungSh || "").trim().toUpperCase().replace(/\u00D0/g, "Đ");
    // Extract trailing token group like "L+H+Đ", "L+H", "H+Đ", "H", "Đ", "L"
    const match = raw.match(/([LHĐ](?:\s*\+\s*[LHĐ])*)\s*$/);
    if (match) {
      const parts = match[1].split("+").map((s) => s.trim());
      return {
        hasL: parts.includes("L"),
        hasH: parts.includes("H"),
        hasD: !moto && parts.includes("Đ"),
      };
    }
    return { hasL: true, hasH: true, hasD: !moto };
  };

  // Per-exam-stage pass/fail stats following real driving exam progression & Nội dung SH eligibility
  const subjectStats = useMemo(() => {
    const stages = [
      { key: "lythuyet", label: "Lý thuyết", hint: "Đậu khi quét mã Hình" },
      { key: "hinh", label: "Hình", hint: "Đậu khi quét Đường trường / Phí GPLX" },
      { key: "duong", label: "Đường trường", hint: "Đậu khi quét Phí GPLX" },
      { key: "dat", label: "Đạt sát hạch", hint: "Đã quét Phí cấp GPLX (115k)" },
    ] as const;

    return stages.map(({ key, label, hint }) => {
      let eligible = 0;
      let done = 0;
      let failedHere = 0;

      candidates.forEach((c) => {
        const p = progress[c.cccd] || EMPTY_PROGRESS;
        if (p.absent) return; // Vắng thi không tính vào tỷ lệ đậu/rớt phần thi
        const moto = isMotoClass(c.hang);
        const { hasL, hasH, hasD } = getExamParts(c.noiDungSh, c.hang);

        if (key === "lythuyet" && !hasL) return;
        if (key === "hinh") {
          if (!hasH) return;
          // Đã rớt Lý thuyết thì không dự thi Hình -> trừ khỏi tổng & số Chờ của Hình
          if (p.failed && hasL && !p.m2) return;
        }
        if (key === "duong") {
          if (!hasD) return;
          // Đã rớt Lý thuyết hoặc rớt Hình thì không dự thi Đường trường -> trừ khỏi tổng & số Chờ
          if (p.failed && ((hasL && !p.m2) || (hasH && !p.m3))) return;
        }

        eligible++;

        if (key === "lythuyet") {
          const passedLyThuyet = Boolean(p.m2 || p.m3 || p.m4 || p.passed);
          if (passedLyThuyet) done++;
          else if (p.failed) failedHere++;
        } else if (key === "hinh") {
          const passedHinh = moto
            ? Boolean(p.m4 || p.passed)
            : Boolean(p.m3 || p.m4 || p.passed);
          if (passedHinh) done++;
          else if (p.failed && (!hasL || p.m2)) failedHere++;
        } else if (key === "duong") {
          const passedDuong = Boolean(p.m4 || p.passed);
          if (passedDuong) done++;
          else if (p.failed && (!hasH || p.m3)) failedHere++;
        } else {
          const passedAll = Boolean(p.m4 || p.passed);
          if (passedAll) done++;
          else if (p.failed) failedHere++;
        }
      });

      const pending = Math.max(0, eligible - done - failedHere);
      const decided = done + failedHere;
      const donePct = decided > 0 ? Math.round((done / decided) * 100) : 0;
      const failPct = decided > 0 ? Math.round((failedHere / decided) * 100) : 0;
      const subLabel = `${eligible} TS dự thi · ${hint}`;
      return { mon: key, label, subLabel, eligible, done, failedHere, pending, donePct, failPct };
    });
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

  // Top Teacher Groups (Nhóm GV) chart data
  const teacherGroupStats = useMemo(() => {
    const map = new Map<
      string,
      { group: string; total: number; passed: number; failed: number; absent: number }
    >();
    candidates.forEach((c) => {
      const g = (c.teacherGroup || "").trim();
      if (!g) return;
      if (!map.has(g)) {
        map.set(g, { group: g, total: 0, passed: 0, failed: 0, absent: 0 });
      }
      const row = map.get(g)!;
      row.total++;
      const p = progress[c.cccd] || EMPTY_PROGRESS;
      if (p.absent) row.absent++;
      else if (p.failed) row.failed++;
      else if (p.passed || p.m4) row.passed++;
    });
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [candidates, progress]);

  const maxClassTotal = useMemo(
    () => Math.max(1, ...classBreakdown.map((r) => r.total)),
    [classBreakdown]
  );

  const maxTeacherTotal = useMemo(
    () => Math.max(1, ...teacherGroupStats.map((r) => r.total)),
    [teacherGroupStats]
  );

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

      {/* 4 KPI Cards: Tổng thí sinh, Lý thuyết, Hình, Đường trường */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="anime-dash motion-card bg-white rounded-2xl border border-slate-200 border-l-4 border-l-sky-600 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Tổng thí sinh</span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-1.5">{stats.total}</div>
          <div className="text-xs text-slate-400 mt-1">
            Đang thi: {inProgressCount}
            {stats.absent > 0 ? ` · Vắng: ${stats.absent}` : ""}
          </div>
        </div>

        <div className="anime-dash motion-card bg-white rounded-2xl border border-slate-200 border-l-4 border-l-sky-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Lý thuyết</span>
            <CheckCircle2 className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-3xl font-extrabold text-sky-600 mt-1.5">
            {subjectStats[0]?.done ?? 0}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            / {subjectStats[0]?.eligible ?? 0} TS dự thi Lý thuyết
          </div>
        </div>

        <div className="anime-dash motion-card bg-white rounded-2xl border border-slate-200 border-l-4 border-l-blue-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Hình</span>
            <QrCode className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-3xl font-extrabold text-blue-600 mt-1.5">
            {subjectStats[1]?.done ?? 0}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            / {subjectStats[1]?.eligible ?? 0} TS dự thi Hình
          </div>
        </div>

        <div className="anime-dash motion-card bg-white rounded-2xl border border-slate-200 border-l-4 border-l-violet-500 shadow-xs p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Đường trường</span>
            <QrCode className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-3xl font-extrabold text-violet-600 mt-1.5">
            {subjectStats[2]?.done ?? 0}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            / {subjectStats[2]?.eligible ?? 0} TS dự thi Đường trường
          </div>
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
            Biểu đồ Tỷ lệ Đậu / Rớt theo từng Phần thi (Lý thuyết → Hình → Đường trường → Đạt)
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
                        s.mon === "dat"
                          ? "bg-green-600"
                          : s.mon === "duong"
                          ? "bg-violet-500"
                          : s.mon === "hinh"
                          ? "bg-blue-500"
                          : "bg-sky-500"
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

      {/* Extra Analytics Charts Row: Class Distribution Column Chart + Top Teacher Groups */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Vertical Column Chart: Candidate Distribution by GPLX Class */}
        <section className="anime-dash lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-sky-700" />
              Biểu đồ Số lượng Thí sinh theo Hạng GPLX
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              {classBreakdown.length} hạng
            </span>
          </div>

          <div className="flex items-end justify-around gap-3 h-48 pt-6 pb-2 px-2 border-b border-slate-100">
            {classBreakdown.map((row, idx) => {
              const heightPct = Math.max(8, Math.round((row.total / maxClassTotal) * 100));
              const colors = [
                "from-sky-500 to-blue-600",
                "from-indigo-500 to-violet-600",
                "from-emerald-500 to-teal-600",
                "from-amber-400 to-orange-500",
                "from-cyan-500 to-sky-600",
                "from-rose-500 to-pink-600",
              ];
              const color = colors[idx % colors.length];
              return (
                <div
                  key={row.hang}
                  className="flex-1 max-w-[68px] flex flex-col items-center h-full justify-end group"
                >
                  <span className="text-xs font-extrabold text-slate-700 mb-1">
                    {row.total}
                  </span>
                  <div
                    className={`w-full rounded-t-xl bg-gradient-to-t ${color} shadow-xs transition-all duration-500 group-hover:brightness-110`}
                    style={{ height: `${heightPct}%` }}
                    title={`Hạng ${row.hang}: ${row.total} thí sinh (Đạt: ${row.passed}, Rớt: ${row.failed})`}
                  />
                  <span className="text-xs font-extrabold text-slate-800 mt-2">
                    {row.hang}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Horizontal Bar Chart: Top Teacher Groups (Nhóm GV) */}
        <section className="anime-dash lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-700" />
              Biểu đồ Top Nhóm Giáo Viên
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              Top {teacherGroupStats.length} nhóm đông nhất
            </span>
          </div>

          {teacherGroupStats.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-sm text-slate-400 text-center px-4">
              Chưa có dữ liệu cột Nhóm GV trong kỳ sát hạch này.
            </div>
          ) : (
            <div className="space-y-3">
              {teacherGroupStats.map((item) => {
                const widthPct = Math.max(6, Math.round((item.total / maxTeacherTotal) * 100));
                const decided = item.passed + item.failed;
                const passPct = decided > 0 ? Math.round((item.passed / decided) * 100) : 0;
                return (
                  <div key={item.group} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className="font-bold text-slate-800 truncate"
                        title={item.group}
                      >
                        {item.group}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-500">
                        <strong className="text-slate-900">{item.total}</strong> TS
                        {decided > 0 && (
                          <span className="ml-1.5 text-green-700 font-bold">
                            · Đạt {passPct}%
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600 transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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
