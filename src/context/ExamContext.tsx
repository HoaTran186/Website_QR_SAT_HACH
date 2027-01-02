"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as XLSX from "xlsx";
import type {
  Candidate,
  CandidateProgress,
  QrEntry,
  SubjectNumber,
} from "@/types/exam";
import { LucianToastRegion, type ToastItem } from "@/components/lucian/LucianToastRegion";
import {
  classifySubjectByAmount,
  formatTime,
  getSubjectsForClass,
  isMotoClass,
  normalizeCccd,
  normalizeSbd,
  parseCandidateListExcel,
  parseExamXml,
  parseXlsxWithQr,
} from "@/lib/parsers";
import {
  deleteExamSession,
  getLastExamId,
  listExamSummaries,
  loadExamSessionById,
  saveExamSession,
  setLastExamId,
  type ExamSummary,
} from "@/lib/storage";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  cloudDeleteExam,
  cloudFetchAllQrImages,
  cloudFetchCandidateQrs,
  cloudFetchProgressOnly,
  cloudListExams,
  cloudLoadExam,
  cloudResetExamProgress,
  cloudSaveCandidates,
  cloudSaveQrCodes,
  cloudSetActiveExam,
  cloudUpdateProgress,
} from "@/lib/cloudStorage";
import { useAuth } from "@/context/AuthContext";

export type ProgressMap = Record<string, CandidateProgress>;

export const EMPTY_PROGRESS: CandidateProgress = {
  m2: null,
  m3: null,
  m4: null,
  passed: false,
  failed: false,
  failedAt: null,
  failedReason: "",
};

interface ExamContextValue {
  examId: string;
  examDate: string;
  savedExams: ExamSummary[];
  candidates: Candidate[];
  bySbd: Map<string, Candidate>;
  byCccd: Map<string, Candidate>;
  allClasses: string[];
  qrData: Record<SubjectNumber, Map<string, QrEntry>>;
  progress: ProgressMap;
  listStatus: string;
  listFileName: string;
  excelFilesLoaded: string[];
  excelLoading: boolean;
  cloudSyncing: boolean;
  isCloudEnabled: boolean;
  stats: { total: number; m2: number; m3: number; passed: number; failed: number; absent: number };
  showToast: (msg: string, type?: "info" | "success" | "error") => void;
  findCandidate: (query: string) => Candidate | null;
  ensureCandidateQrLoaded: (cccd: string) => Promise<void>;
  handleCandidateListUpload: (file: File) => Promise<void>;
  handleExcelFilesUpload: (files: FileList) => Promise<void>;
  handleSelectExam: (targetExamId: string) => Promise<void>;
  handleCreateNewExam: () => void;
  confirmScan: (cccd: string, mon: SubjectNumber) => SubjectNumber | null;
  undoScan: (cccd: string, mon: SubjectNumber) => void;
  markFailed: (cccd: string, mon: SubjectNumber, customReason?: string) => void;
  undoFailed: (cccd: string) => void;
  toggleAbsent: (cccd: string, isAbsent: boolean) => void;
  handleExportExcel: () => void;
  handleResetProgress: () => void;
  handleDeleteExam: (targetId?: string) => Promise<void>;
}

const ExamContext = createContext<ExamContextValue | null>(null);

export function ExamProvider({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth();
  const [examId, setExamId] = useState<string>("default");
  const [examDate, setExamDate] = useState<string>("");
  const [savedExams, setSavedExams] = useState<ExamSummary[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qrData, setQrData] = useState<Record<SubjectNumber, Map<string, QrEntry>>>({
    2: new Map(),
    3: new Map(),
    4: new Map(),
  });
  const [progress, setProgress] = useState<ProgressMap>({});

  const [listStatus, setListStatus] = useState<string>("Chưa chọn file Excel danh sách (.xls / .xlsx)");
  const [listFileName, setListFileName] = useState<string>("");
  const [excelFilesLoaded, setExcelFilesLoaded] = useState<string[]>([]);
  const [excelLoading, setExcelLoading] = useState<boolean>(false);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef<number>(1);
  const toastTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const t = toastTimersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (msg: string, type: "info" | "success" | "error" = "info") => {
      const id = toastIdRef.current++;
      const durationMs = 3400;
      setToasts((prev) => [...prev.slice(-2), { id, msg, type, durationMs }]);
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
      toastTimersRef.current.set(id, timer);
    },
    []
  );

  const bySbd = useMemo(() => {
    const m = new Map<string, Candidate>();
    candidates.forEach((c) => {
      if (c.sbdNorm) m.set(c.sbdNorm, c);
    });
    return m;
  }, [candidates]);

  const byCccd = useMemo(() => {
    const m = new Map<string, Candidate>();
    candidates.forEach((c) => {
      if (c.cccd) m.set(c.cccd, c);
    });
    return m;
  }, [candidates]);

  const allClasses = useMemo(() => {
    const s = new Set<string>();
    candidates.forEach((c) => {
      if (c.hang) s.add(c.hang);
    });
    return Array.from(s).sort();
  }, [candidates]);

  const stats = useMemo(() => {
    let m2 = 0,
      m3 = 0,
      passed = 0,
      failed = 0,
      absent = 0;
    candidates.forEach((c) => {
      const p = progress[c.cccd];
      if (!p) return;
      if (p.m2) m2++;
      if (p.m3) m3++;
      if (p.absent) absent++;
      else if (p.failed) failed++;
      else if (p.passed || p.m4) passed++;
    });
    return { total: candidates.length, m2, m3, passed, failed, absent };
  }, [candidates, progress]);

  const saveProgress = useCallback(
    (next: ProgressMap, targetExamId: string = examId) => {
      setProgress(next);
      try {
        localStorage.setItem(`qr_sathach_progress_${targetExamId}`, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [examId]
  );

  const applySavedSession = useCallback(
    (saved: Awaited<ReturnType<typeof loadExamSessionById>>) => {
      if (!saved) return;
      setExamId(saved.examId || "default");
      setExamDate(saved.examDate || "");
      setCandidates(saved.candidates || []);
      setQrData({
        2: new Map(saved.qrEntries?.[2] || []),
        3: new Map(saved.qrEntries?.[3] || []),
        4: new Map(saved.qrEntries?.[4] || []),
      });
      setExcelFilesLoaded(saved.excelFilesLoaded || []);
      setListFileName(saved.listFileName || "");
      setListStatus(
        saved.candidates?.length > 0
          ? `Đang mở ${saved.candidates.length} thí sinh (Khóa ${saved.examId})`
          : "Chưa chọn file Excel danh sách (.xls / .xlsx)"
      );
      try {
        const raw = localStorage.getItem(`qr_sathach_progress_${saved.examId || "default"}`);
        setProgress(raw ? JSON.parse(raw) : {});
      } catch {
        setProgress({});
      }
      setLastExamId(saved.examId);
    },
    []
  );

  const loadExamFromCloudOrLocal = useCallback(
    async (targetId: string, cloudUpdatedAt?: number) => {
      // 1. Check local IndexedDB cache first for instant load
      const local = await loadExamSessionById(targetId);
      const hasLocalQr =
        local &&
        (local.qrEntries?.[2]?.length > 0 ||
          local.qrEntries?.[3]?.length > 0 ||
          local.qrEntries?.[4]?.length > 0);

      if (local && local.candidates?.length > 0) {
        applySavedSession(local);

        // If local cache is already up-to-date with cloud, only sync lightweight progress!
        const isCacheFresh =
          !isSupabaseConfigured ||
          !cloudUpdatedAt ||
          (hasLocalQr && (local.updatedAt || 0) >= cloudUpdatedAt);

        if (isCacheFresh) {
          if (isSupabaseConfigured) {
            const latestProgress = await cloudFetchProgressOnly(targetId);
            if (latestProgress) {
              setProgress(latestProgress);
              try {
                localStorage.setItem(
                  `qr_sathach_progress_${targetId}`,
                  JSON.stringify(latestProgress)
                );
              } catch {
                // ignore
              }
            }
          }
          return true;
        }
      }

      // 2. Cache missing or stale -> full load from Supabase Cloud & save to IndexedDB cache
      if (isSupabaseConfigured) {
        setCloudSyncing(true);
        try {
          const cloud = await cloudLoadExam(targetId);
          if (cloud) {
            setExamId(cloud.examId);
            setExamDate(cloud.examDate);
            setCandidates(cloud.candidates);
            setQrData(cloud.qrData);
            setExcelFilesLoaded(cloud.excelFilesLoaded);
            setListFileName(cloud.listFileName);
            setProgress(cloud.progress);
            setListStatus(
              `Đã đồng bộ ${cloud.candidates.length} thí sinh từ Cloud (Khóa ${cloud.examId})`
            );
            setLastExamId(cloud.examId);
            try {
              localStorage.setItem(
                `qr_sathach_progress_${cloud.examId}`,
                JSON.stringify(cloud.progress)
              );
            } catch {
              // ignore
            }
            // Save metadata cache immediately
            await saveExamSession({
              examId: cloud.examId,
              examDate: cloud.examDate,
              updatedAt: cloudUpdatedAt || Date.now(),
              candidates: cloud.candidates,
              qrEntries: {
                2: Array.from(cloud.qrData[2].entries()),
                3: Array.from(cloud.qrData[3].entries()),
                4: Array.from(cloud.qrData[4].entries()),
              },
              excelFilesLoaded: cloud.excelFilesLoaded,
              listFileName: cloud.listFileName,
            });

            // Silently prefetch ALL QR images in background so every SBD lookup is instant (0ms)!
            cloudFetchAllQrImages(cloud.examId).then(async (imgs) => {
              if (!imgs.length) return;
              const fullQr: Record<SubjectNumber, Map<string, QrEntry>> = {
                2: new Map(cloud.qrData[2]),
                3: new Map(cloud.qrData[3]),
                4: new Map(cloud.qrData[4]),
              };
              for (const item of imgs) {
                const existing = fullQr[item.subject].get(item.cccd);
                if (existing) {
                  fullQr[item.subject].set(item.cccd, {
                    ...existing,
                    qrDataUrl: item.qrDataUrl,
                  });
                }
              }
              setQrData(fullQr);
              await saveExamSession({
                examId: cloud.examId,
                examDate: cloud.examDate,
                updatedAt: cloudUpdatedAt || Date.now(),
                candidates: cloud.candidates,
                qrEntries: {
                  2: Array.from(fullQr[2].entries()),
                  3: Array.from(fullQr[3].entries()),
                  4: Array.from(fullQr[4].entries()),
                },
                excelFilesLoaded: cloud.excelFilesLoaded,
                listFileName: cloud.listFileName,
              });
            });
            return true;
          }
        } finally {
          setCloudSyncing(false);
        }
      }

      return Boolean(local);
    },
    [applySavedSession]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      // 1. Instant local load FIRST (0ms network wait!)
      const localList = await listExamSummaries();
      if (!active) return;
      if (localList.length > 0) {
        setSavedExams(localList);
        const lastId = getLastExamId();
        const localTarget =
          (lastId && localList.find((s) => s.examId === lastId)) || localList[0];
        const localSaved = await loadExamSessionById(localTarget.examId);
        if (active && localSaved && localSaved.candidates?.length > 0) {
          applySavedSession(localSaved);
        }
      }

      // 2. Then sync with Supabase Cloud in background (Cloud is source of truth)
      if (!isSupabaseConfigured) return;
      const cloudList = await cloudListExams();
      if (!active || cloudList === null) return;

      // Prune any locally cached exams that were deleted on Cloud from another device
      const cloudIds = new Set(cloudList.map((s) => s.examId));
      for (const localItem of localList) {
        if (!cloudIds.has(localItem.examId)) {
          await deleteExamSession(localItem.examId);
          try {
            localStorage.removeItem(`qr_sathach_progress_${localItem.examId}`);
          } catch {
            // ignore
          }
        }
      }

      const summaries = [...cloudList].sort((a, b) => b.updatedAt - a.updatedAt);
      setSavedExams(summaries);

      if (summaries.length === 0) {
        // All exams were deleted on Cloud -> clear local UI state
        setExamId("default");
        setExamDate("");
        setCandidates([]);
        setQrData({ 2: new Map(), 3: new Map(), 4: new Map() });
        setExcelFilesLoaded([]);
        setListFileName("");
        setListStatus("Chưa chọn file Excel danh sách (.xls / .xlsx)");
        setProgress({});
        setLastExamId("");
        return;
      }

      const lastId = getLastExamId();
      // Normal users ALWAYS follow the latest exam activated by Admin on Cloud (summaries[0])
      const targetSummary = isAdmin
        ? (lastId && summaries.find((s) => s.examId === lastId)) || summaries[0]
        : summaries[0];
      await loadExamFromCloudOrLocal(targetSummary.examId, targetSummary.updatedAt);
    })();
    return () => {
      active = false;
    };
  }, [applySavedSession, loadExamFromCloudOrLocal, isAdmin]);

  // Continuous live progress sync (Supabase Realtime + 8s lightweight polling fallback)
  // Keeps Dashboard percentages & Candidate list updated automatically across all devices
  useEffect(() => {
    if (!isSupabaseConfigured || !examId || examId === "default") return;
    let active = true;

    const syncProgress = async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const latest = await cloudFetchProgressOnly(examId);
      if (active && latest) {
        setProgress(latest);
        try {
          localStorage.setItem(`qr_sathach_progress_${examId}`, JSON.stringify(latest));
        } catch {
          // ignore
        }
      }
    };

    const intervalId = setInterval(syncProgress, 8000);

    const channel = supabase
      ? supabase
          .channel(`qr_sh_live_${examId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "qr_sh_candidates",
              filter: `exam_id=eq.${examId}`,
            },
            (payload) => {
              const r = payload.new as Record<string, unknown>;
              const cccd = String(r?.cccd || "");
              if (!cccd) return;
              setProgress((prev) => {
                const next = {
                  ...prev,
                  [cccd]: {
                    m2: r.m2_at ? Number(r.m2_at) : null,
                    m3: r.m3_at ? Number(r.m3_at) : null,
                    m4: r.m4_at ? Number(r.m4_at) : null,
                    passed: Boolean(r.passed),
                    failed: Boolean(r.failed),
                    failedAt: r.failed_at ? Number(r.failed_at) : null,
                    failedReason: String(r.failed_reason || ""),
                    absent: Boolean(r.absent),
                    absentAt: r.absent_at ? Number(r.absent_at) : null,
                  },
                };
                try {
                  localStorage.setItem(`qr_sathach_progress_${examId}`, JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
            }
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      clearInterval(intervalId);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [examId]);

  const handleSelectExam = useCallback(
    async (targetExamId: string) => {
      if (!targetExamId) return;
      const target = savedExams.find((s) => s.examId === targetExamId);
      const ok = await loadExamFromCloudOrLocal(targetExamId, target?.updatedAt);
      if (ok) {
        if (isAdmin) {
          // Mark this exam as the active exam on Cloud so all User devices display it
          await cloudSetActiveExam(targetExamId);
        }
        showToast(`Đã chọn kỳ sát hạch hiển thị: ${targetExamId}`, "success");
      }
    },
    [loadExamFromCloudOrLocal, savedExams, isAdmin, showToast]
  );

  const handleCreateNewExam = useCallback(() => {
    setExamId("default");
    setExamDate("");
    setCandidates([]);
    setQrData({ 2: new Map(), 3: new Map(), 4: new Map() });
    setExcelFilesLoaded([]);
    setListFileName("");
    setListStatus("Chưa chọn file Excel danh sách (.xls / .xlsx)");
    setProgress({});
    setLastExamId("");
    showToast("Sẵn sàng nạp dữ liệu cho kỳ sát hạch mới!");
  }, [showToast]);

  const handleCandidateListUpload = useCallback(
    async (file: File) => {
      setListStatus("Đang đọc file danh sách thí sinh...");
      try {
        const isXml = file.name.toLowerCase().endsWith(".xml");
        const parsed = isXml
          ? await parseExamXml(file)
          : await parseCandidateListExcel(file);
        setExamId(parsed.examId);
        setExamDate(parsed.examDate);
        setCandidates(parsed.candidates);
        setListFileName(file.name);

        try {
          const raw = localStorage.getItem(`qr_sathach_progress_${parsed.examId}`);
          setProgress(raw ? JSON.parse(raw) : {});
        } catch {
          setProgress({});
        }

        await saveExamSession({
          examId: parsed.examId,
          examDate: parsed.examDate,
          updatedAt: Date.now(),
          candidates: parsed.candidates,
          qrEntries: {
            2: Array.from(qrData[2].entries()),
            3: Array.from(qrData[3].entries()),
            4: Array.from(qrData[4].entries()),
          },
          excelFilesLoaded,
          listFileName: file.name,
        });

        if (isSupabaseConfigured) {
          setCloudSyncing(true);
          try {
            await cloudSaveCandidates({
              examId: parsed.examId,
              examDate: parsed.examDate,
              listFileName: file.name,
              excelFilesLoaded,
              candidates: parsed.candidates,
            });
          } finally {
            setCloudSyncing(false);
          }
        }

        const cloudList = isSupabaseConfigured ? await cloudListExams() : null;
        const localList = await listExamSummaries();
        const summaries =
          cloudList !== null
            ? [...cloudList].sort((a, b) => b.updatedAt - a.updatedAt)
            : localList;
        setSavedExams(summaries);

        setListStatus(
          `Đã nạp & lưu Cloud ${parsed.candidates.length} thí sinh (Khóa ${parsed.examId})`
        );
        showToast(
          `Đã nạp ${parsed.candidates.length} thí sinh và đồng bộ lên Supabase!`,
          "success"
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Lỗi không xác định";
        setListStatus(`Lỗi đọc file: ${msg}`);
        showToast("Lỗi đọc file danh sách thí sinh!", "error");
      }
    },
    [qrData, excelFilesLoaded, showToast]
  );

  const handleExcelFilesUpload = useCallback(
    async (files: FileList) => {
      setExcelLoading(true);
      try {
        const nextQr: Record<SubjectNumber, Map<string, QrEntry>> = {
          2: new Map(qrData[2]),
          3: new Map(qrData[3]),
          4: new Map(qrData[4]),
        };
        const addedNames: string[] = [];
        let totalRows = 0;

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const map = await parseXlsxWithQr(file);
          addedNames.push(file.name);
          map.forEach((entry, cccd) => {
            const mon = classifySubjectByAmount(entry.amount);
            nextQr[mon].set(cccd, entry);
            totalRows++;
          });
        }

        const nextFiles = Array.from(new Set([...excelFilesLoaded, ...addedNames]));
        setQrData(nextQr);
        setExcelFilesLoaded(nextFiles);

        await saveExamSession({
          examId,
          examDate,
          updatedAt: Date.now(),
          candidates,
          qrEntries: {
            2: Array.from(nextQr[2].entries()),
            3: Array.from(nextQr[3].entries()),
            4: Array.from(nextQr[4].entries()),
          },
          excelFilesLoaded: nextFiles,
          listFileName,
        });

        if (isSupabaseConfigured) {
          setCloudSyncing(true);
          try {
            await cloudSaveQrCodes({
              examId,
              examDate,
              listFileName,
              excelFilesLoaded: nextFiles,
              candidateCount: candidates.length,
              qrData: nextQr,
            });
          } finally {
            setCloudSyncing(false);
          }
        }
        const cloudList = isSupabaseConfigured ? await cloudListExams() : null;
        setSavedExams(cloudList !== null ? cloudList : await listExamSummaries());

        showToast(
          `Đã nạp ${files.length} file Excel (${totalRows} mã QR: M2=${nextQr[2].size}, M3=${nextQr[3].size}, M4=${nextQr[4].size})`,
          "success"
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Lỗi không xác định";
        showToast(`Lỗi đọc file Excel: ${msg}`, "error");
      } finally {
        setExcelLoading(false);
      }
    },
    [qrData, excelFilesLoaded, examId, examDate, candidates, listFileName, showToast]
  );

  // Lazy-load QR images for a single candidate on demand (~8 KB instead of 5 MB!)
  const ensureCandidateQrLoaded = useCallback(
    async (cccd: string) => {
      if (!isSupabaseConfigured || !cccd || !examId || examId === "default") return;
      const needsFetch = ([2, 3, 4] as SubjectNumber[]).some((sub) => {
        const entry = qrData[sub].get(cccd);
        return entry && !entry.qrDataUrl;
      });
      if (!needsFetch) return;

      const fetched = await cloudFetchCandidateQrs(examId, cccd);
      const hasAny = Object.keys(fetched).length > 0;
      if (!hasAny) return;

      setQrData((prev) => {
        const next: Record<SubjectNumber, Map<string, QrEntry>> = {
          2: new Map(prev[2]),
          3: new Map(prev[3]),
          4: new Map(prev[4]),
        };
        ([2, 3, 4] as SubjectNumber[]).forEach((sub) => {
          const url = fetched[sub];
          const existing = next[sub].get(cccd);
          if (url && existing) {
            next[sub].set(cccd, { ...existing, qrDataUrl: url });
          }
        });
        return next;
      });
    },
    [examId, qrData]
  );

  const findCandidate = useCallback(
    (query: string): Candidate | null => {
      const q = query.trim();
      if (!q) return null;
      const sbdNorm = normalizeSbd(q);
      if (bySbd.has(sbdNorm)) return bySbd.get(sbdNorm) || null;
      const cccdNorm = normalizeCccd(q);
      if (cccdNorm.length >= 9 && byCccd.has(cccdNorm)) return byCccd.get(cccdNorm) || null;
      const lq = q.toLowerCase();
      return candidates.find((c) => c.name.toLowerCase().includes(lq)) || null;
    },
    [bySbd, byCccd, candidates]
  );

  const confirmScan = useCallback(
    (cccd: string, mon: SubjectNumber): SubjectNumber | null => {
      const cand = byCccd.get(cccd);
      const subjects = getSubjectsForClass(cand?.hang);
      const current = progress[cccd] || { ...EMPTY_PROGRESS };
      if (current.failed) {
        showToast("Thí sinh đang ở trạng thái THI TRƯỢT. Hãy hủy trạng thái trượt trước nếu muốn quét tiếp.", "error");
        return null;
      }

      // Enforce sequential order: cannot scan `mon` if an earlier subject with a QR is not yet scanned
      const monIdx = subjects.indexOf(mon);
      for (let i = 0; i < monIdx; i++) {
        const prevMon = subjects[i];
        if (qrData[prevMon].has(cccd) && !current[`m${prevMon}`]) {
          showToast(`Chưa quét Môn ${prevMon}! Vui lòng quét theo đúng thứ tự.`, "error");
          return null;
        }
      }

      const updated: CandidateProgress = {
        ...current,
        [`m${mon}`]: Date.now(),
        passed: mon === 4 ? true : current.passed,
      };
      saveProgress({ ...progress, [cccd]: updated });
      cloudUpdateProgress(examId, cccd, updated);

      if (mon === 4) {
        showToast("Đã quét Môn 4 (115.000đ) — Cập nhật thí sinh ĐÃ THI ĐẠT!", "success");
        return null;
      }
      showToast(`Đã xác nhận quét Môn ${mon}!`, "success");
      const idx = subjects.indexOf(mon);
      return idx >= 0 && idx < subjects.length - 1 ? subjects[idx + 1] : null;
    },
    [byCccd, examId, progress, qrData, saveProgress, showToast]
  );

  const undoScan = useCallback(
    (cccd: string, mon: SubjectNumber) => {
      const current = progress[cccd] || { ...EMPTY_PROGRESS };
      const updated: CandidateProgress = {
        ...current,
        [`m${mon}`]: null,
        passed: mon === 4 ? false : current.passed,
      };
      saveProgress({ ...progress, [cccd]: updated });
      cloudUpdateProgress(examId, cccd, updated);
      showToast(`Đã hoàn tác trạng thái Môn ${mon}`);
    },
    [examId, progress, saveProgress, showToast]
  );

  const markFailed = useCallback(
    (cccd: string, mon: SubjectNumber, customReason?: string) => {
      const current = progress[cccd] || { ...EMPTY_PROGRESS };
      const reason = customReason || `Trượt Môn ${mon}`;
      const updated: CandidateProgress = {
        ...current,
        passed: false,
        failed: true,
        failedAt: Date.now(),
        failedReason: reason,
      };
      saveProgress({ ...progress, [cccd]: updated });
      cloudUpdateProgress(examId, cccd, updated);
      showToast(`Đã cập nhật thí sinh THI TRƯỢT (${reason})`, "error");
    },
    [examId, progress, saveProgress, showToast]
  );

  const undoFailed = useCallback(
    (cccd: string) => {
      const current = progress[cccd] || { ...EMPTY_PROGRESS };
      const updated: CandidateProgress = {
        ...current,
        failed: false,
        failedAt: null,
        failedReason: "",
      };
      saveProgress({ ...progress, [cccd]: updated });
      cloudUpdateProgress(examId, cccd, updated);
      showToast("Đã hủy trạng thái thi trượt!");
    },
    [examId, progress, saveProgress, showToast]
  );

  const toggleAbsent = useCallback(
    (cccd: string, isAbsent: boolean) => {
      const current = progress[cccd] || { ...EMPTY_PROGRESS };
      const updated: CandidateProgress = {
        ...current,
        absent: isAbsent,
        absentAt: isAbsent ? Date.now() : null,
      };
      saveProgress({ ...progress, [cccd]: updated });
      cloudUpdateProgress(examId, cccd, updated);
      showToast(
        isAbsent ? "Đã đánh dấu học viên VẮNG THI!" : "Đã hủy trạng thái vắng thi!",
        isAbsent ? "info" : "success"
      );
    },
    [examId, progress, saveProgress, showToast]
  );

  const handleExportExcel = useCallback(() => {
    const rows = candidates.map((c, idx) => {
      const p = progress[c.cccd] || EMPTY_PROGRESS;
      return {
        STT: idx + 1,
        SBD: c.sbd,
        "Họ và tên": c.name,
        "Ngày sinh": c.dob,
        "Số CCCD": c.cccd,
        "Hạng GPLX": c.hang,
        "Nội dung SH": c.noiDungSh || "",
        "Nhóm GV": c.teacherGroup || "",
        "Hình": p.m2 ? `Đã quét (${formatTime(p.m2)})` : "Chưa quét",
        "Đường trường": isMotoClass(c.hang)
          ? "Không thi"
          : p.m3
          ? `Đã quét (${formatTime(p.m3)})`
          : "Chưa quét",
        "Phí cấp GPLX": p.m4 ? `Đã quét (${formatTime(p.m4)})` : "Chưa quét",
        "Kết quả": p.absent
          ? "VẮNG THI"
          : p.failed
          ? `KHÔNG ĐẠT (${p.failedReason || "Thi trượt"})`
          : p.passed
          ? "ĐÃ THI ĐẠT"
          : "Đang thi",
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 6 },
      { wch: 8 },
      { wch: 26 },
      { wch: 13 },
      { wch: 16 },
      { wch: 11 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 24 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "KetQuaSatHach");
    XLSX.writeFile(wb, `KetQua_QR_SatHach_${examId}.xlsx`);
    showToast("Đã xuất file Excel (.xlsx) kết quả!", "success");
  }, [candidates, progress, examId, showToast]);

  const handleResetProgress = useCallback(() => {
    if (!confirm("Bạn có chắc muốn xóa toàn bộ tiến độ đã quét của kỳ sát hạch này?")) return;
    saveProgress({});
    cloudResetExamProgress(examId);
    showToast("Đã đặt lại toàn bộ tiến độ!");
  }, [examId, saveProgress, showToast]);

  const handleDeleteExam = useCallback(
    async (targetId?: string) => {
      const idToDelete = targetId || examId;
      if (
        !confirm(
          `Xóa toàn bộ dữ liệu của kỳ sát hạch "${idToDelete}" trên cả Cloud & Local?`
        )
      ) {
        return;
      }
      await deleteExamSession(idToDelete);
      await cloudDeleteExam(idToDelete);
      const cloudRemaining = isSupabaseConfigured ? await cloudListExams() : null;
      const remaining =
        cloudRemaining !== null ? cloudRemaining : await listExamSummaries();
      setSavedExams(remaining);
      if (idToDelete === examId) {
        if (remaining.length > 0) {
          await loadExamFromCloudOrLocal(remaining[0].examId);
        } else {
          handleCreateNewExam();
        }
      }
      showToast(`Đã xóa kỳ sát hạch ${idToDelete}!`);
    },
    [examId, loadExamFromCloudOrLocal, handleCreateNewExam, showToast]
  );

  return (
    <ExamContext.Provider
      value={{
        examId,
        examDate,
        savedExams,
        candidates,
        bySbd,
        byCccd,
        allClasses,
        qrData,
        progress,
        listStatus,
        listFileName,
        excelFilesLoaded,
        excelLoading,
        cloudSyncing,
        isCloudEnabled: isSupabaseConfigured,
        stats,
        showToast,
        findCandidate,
        ensureCandidateQrLoaded,
        handleCandidateListUpload,
        handleExcelFilesUpload,
        handleSelectExam,
        handleCreateNewExam,
        confirmScan,
        undoScan,
        markFailed,
        undoFailed,
        toggleAbsent,
        handleExportExcel,
        handleResetProgress,
        handleDeleteExam,
      }}
    >
      {children}
      <LucianToastRegion toasts={toasts} onDismiss={dismissToast} />
    </ExamContext.Provider>
  );
}

export function useExam() {
  const ctx = useContext(ExamContext);
  if (!ctx) throw new Error("useExam must be used inside ExamProvider");
  return ctx;
}
