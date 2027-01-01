import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  Candidate,
  CandidateProgress,
  QrEntry,
  SubjectNumber,
} from "@/types/exam";
import type { ExamSummary } from "@/lib/storage";

const BATCH_SIZE = 150;

async function upsertInBatches(
  table: string,
  rows: Record<string, unknown>[],
  onConflict: string
): Promise<void> {
  if (!supabase || rows.length === 0) return;
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const chunk = rows.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from(table)
      .upsert(chunk, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

export async function cloudListExams(): Promise<ExamSummary[] | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from("qr_sh_exams")
    .select("exam_id, exam_date, candidate_count, updated_at")
    .order("updated_at", { ascending: false });

  if (error || !data) {
    console.warn("cloudListExams error:", error);
    return null;
  }

  return data.map((row) => ({
    examId: row.exam_id,
    examDate: row.exam_date || "",
    candidateCount: row.candidate_count || 0,
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : 0,
  }));
}

export interface CloudLoadedExam {
  examId: string;
  examDate: string;
  listFileName: string;
  excelFilesLoaded: string[];
  candidates: Candidate[];
  progress: Record<string, CandidateProgress>;
  qrData: Record<SubjectNumber, Map<string, QrEntry>>;
}

export async function cloudLoadExam(
  examId: string
): Promise<CloudLoadedExam | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const { data: examRow, error: examErr } = await supabase
    .from("qr_sh_exams")
    .select("*")
    .eq("exam_id", examId)
    .maybeSingle();

  if (examErr || !examRow) return null;

  // Fetch all candidates (handle > 1000 rows safely with range pagination)
  const candRows: Array<Record<string, unknown>> = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from("qr_sh_candidates")
      .select("*")
      .eq("exam_id", examId)
      .range(from, from + pageSize - 1);
    if (error) {
      console.warn("cloudLoadExam candidates error:", error);
      break;
    }
    if (!data || data.length === 0) break;
    candRows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  const candidates: Candidate[] = [];
  const progress: Record<string, CandidateProgress> = {};

  for (const r of candRows) {
    const cccd = String(r.cccd || "");
    candidates.push({
      sbd: String(r.sbd || ""),
      sbdNorm: String(r.sbd_norm || ""),
      cccd,
      name: String(r.name || ""),
      dob: String(r.dob || ""),
      address: String(r.address || ""),
      hang: String(r.hang || ""),
      noiDungSh: String(r.noi_dung_sh || ""),
      teacherGroup: String(r.teacher_group || ""),
    });
    if (r.m2_at || r.m3_at || r.m4_at || r.passed || r.failed || r.absent) {
      progress[cccd] = {
        m2: r.m2_at ? Number(r.m2_at) : null,
        m3: r.m3_at ? Number(r.m3_at) : null,
        m4: r.m4_at ? Number(r.m4_at) : null,
        passed: Boolean(r.passed),
        failed: Boolean(r.failed),
        failedAt: r.failed_at ? Number(r.failed_at) : null,
        failedReason: String(r.failed_reason || ""),
        absent: Boolean(r.absent),
        absentAt: r.absent_at ? Number(r.absent_at) : null,
      };
    }
  }

  candidates.sort((a, b) => {
    const numA = parseInt(a.sbdNorm, 10);
    const numB = parseInt(b.sbdNorm, 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
    return a.sbd.localeCompare(b.sbd, "vi", { numeric: true });
  });

  // Fetch QR code METADATA ONLY (without heavy base64 qr_data_url) -> 50x faster!
  const qrData: Record<SubjectNumber, Map<string, QrEntry>> = {
    2: new Map(),
    3: new Map(),
    4: new Map(),
  };
  from = 0;
  while (true) {
    const { data, error } = await supabase
      .from("qr_sh_qr_codes")
      .select("cccd, subject, stt, amount")
      .eq("exam_id", examId)
      .range(from, from + pageSize - 1);
    if (error) {
      console.warn("cloudLoadExam qr metadata error:", error);
      break;
    }
    if (!data || data.length === 0) break;
    for (const q of data) {
      const sub = Number(q.subject) as SubjectNumber;
      if (sub === 2 || sub === 3 || sub === 4) {
        qrData[sub].set(String(q.cccd), {
          stt: String(q.stt || ""),
          name: "",
          dob: "",
          cccd: String(q.cccd),
          hang: "",
          amount: String(q.amount || ""),
          qrDataUrl: "",
        });
      }
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return {
    examId: examRow.exam_id,
    examDate: examRow.exam_date || "",
    listFileName: examRow.list_file_name || "",
    excelFilesLoaded: Array.isArray(examRow.excel_files_loaded)
      ? examRow.excel_files_loaded
      : [],
    candidates,
    progress,
    qrData,
  };
}

export async function cloudFetchAllQrImages(
  examId: string
): Promise<Array<{ cccd: string; subject: SubjectNumber; qrDataUrl: string }>> {
  if (!isSupabaseConfigured || !supabase || !examId) return [];
  const rows: Array<{ cccd: string; subject: SubjectNumber; qrDataUrl: string }> = [];
  let from = 0;
  const pageSize = 500;
  while (true) {
    const { data, error } = await supabase
      .from("qr_sh_qr_codes")
      .select("cccd, subject, qr_data_url")
      .eq("exam_id", examId)
      .range(from, from + pageSize - 1);
    if (error || !data || data.length === 0) break;
    for (const r of data) {
      const sub = Number(r.subject) as SubjectNumber;
      if ((sub === 2 || sub === 3 || sub === 4) && r.qr_data_url) {
        rows.push({
          cccd: String(r.cccd),
          subject: sub,
          qrDataUrl: String(r.qr_data_url),
        });
      }
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

export async function cloudFetchCandidateQrs(
  examId: string,
  cccd: string
): Promise<Partial<Record<SubjectNumber, string>>> {
  if (!isSupabaseConfigured || !supabase || !examId || !cccd) return {};
  const { data, error } = await supabase
    .from("qr_sh_qr_codes")
    .select("subject, qr_data_url")
    .eq("exam_id", examId)
    .eq("cccd", cccd);

  if (error || !data) {
    console.warn("cloudFetchCandidateQrs error:", error);
    return {};
  }

  const out: Partial<Record<SubjectNumber, string>> = {};
  for (const row of data) {
    const sub = Number(row.subject) as SubjectNumber;
    if ((sub === 2 || sub === 3 || sub === 4) && row.qr_data_url) {
      out[sub] = String(row.qr_data_url);
    }
  }
  return out;
}

export async function cloudFetchProgressOnly(
  examId: string
): Promise<Record<string, CandidateProgress> | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const progress: Record<string, CandidateProgress> = {};
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from("qr_sh_candidates")
      .select("cccd, m2_at, m3_at, m4_at, passed, failed, failed_at, failed_reason, absent, absent_at")
      .eq("exam_id", examId)
      .range(from, from + pageSize - 1);
    if (error) {
      console.warn("cloudFetchProgressOnly error:", error);
      return null;
    }
    if (!data || data.length === 0) break;
    for (const r of data) {
      if (r.m2_at || r.m3_at || r.m4_at || r.passed || r.failed || r.absent) {
        progress[String(r.cccd)] = {
          m2: r.m2_at ? Number(r.m2_at) : null,
          m3: r.m3_at ? Number(r.m3_at) : null,
          m4: r.m4_at ? Number(r.m4_at) : null,
          passed: Boolean(r.passed),
          failed: Boolean(r.failed),
          failedAt: r.failed_at ? Number(r.failed_at) : null,
          failedReason: String(r.failed_reason || ""),
          absent: Boolean(r.absent),
          absentAt: r.absent_at ? Number(r.absent_at) : null,
        };
      }
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return progress;
}

export async function cloudSaveCandidates(params: {
  examId: string;
  examDate: string;
  listFileName: string;
  excelFilesLoaded: string[];
  candidates: Candidate[];
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error: examErr } = await supabase.from("qr_sh_exams").upsert(
    {
      exam_id: params.examId,
      exam_date: params.examDate,
      list_file_name: params.listFileName,
      excel_files_loaded: params.excelFilesLoaded,
      candidate_count: params.candidates.length,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "exam_id" }
  );
  if (examErr) throw new Error(examErr.message);

  const rows = params.candidates.map((c) => ({
    exam_id: params.examId,
    cccd: c.cccd,
    sbd: c.sbd,
    sbd_norm: c.sbdNorm,
    name: c.name,
    dob: c.dob,
    address: c.address,
    hang: c.hang,
    noi_dung_sh: c.noiDungSh,
    teacher_group: c.teacherGroup || "",
  }));

  await upsertInBatches("qr_sh_candidates", rows, "exam_id,cccd");
}

export async function cloudSaveQrCodes(params: {
  examId: string;
  examDate: string;
  listFileName: string;
  excelFilesLoaded: string[];
  candidateCount: number;
  qrData: Record<SubjectNumber, Map<string, QrEntry>>;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;

  const { error: examErr } = await supabase.from("qr_sh_exams").upsert(
    {
      exam_id: params.examId,
      exam_date: params.examDate,
      list_file_name: params.listFileName,
      excel_files_loaded: params.excelFilesLoaded,
      candidate_count: params.candidateCount,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "exam_id" }
  );
  if (examErr) throw new Error(examErr.message);

  const rows: Array<Record<string, unknown>> = [];
  ([2, 3, 4] as SubjectNumber[]).forEach((sub) => {
    params.qrData[sub].forEach((entry, cccd) => {
      rows.push({
        exam_id: params.examId,
        cccd,
        subject: sub,
        stt: entry.stt,
        amount: entry.amount,
        qr_data_url: entry.qrDataUrl,
      });
    });
  });

  await upsertInBatches("qr_sh_qr_codes", rows, "exam_id,cccd,subject");
}

export async function cloudUpdateProgress(
  examId: string,
  cccd: string,
  p: CandidateProgress
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from("qr_sh_candidates")
    .update({
      m2_at: p.m2,
      m3_at: p.m3,
      m4_at: p.m4,
      passed: p.passed,
      failed: Boolean(p.failed),
      failed_at: p.failedAt || null,
      failed_reason: p.failedReason || "",
      absent: Boolean(p.absent),
      absent_at: p.absentAt || null,
    })
    .eq("exam_id", examId)
    .eq("cccd", cccd);

  if (error) console.warn("cloudUpdateProgress error:", error);
}

export async function cloudResetExamProgress(examId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from("qr_sh_candidates")
    .update({
      m2_at: null,
      m3_at: null,
      m4_at: null,
      passed: false,
      failed: false,
      failed_at: null,
      failed_reason: "",
      absent: false,
      absent_at: null,
    })
    .eq("exam_id", examId);
  if (error) console.warn("cloudResetExamProgress error:", error);
}

export async function cloudSetActiveExam(examId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !examId || examId === "default") return;
  const { error } = await supabase
    .from("qr_sh_exams")
    .update({ updated_at: new Date().toISOString() })
    .eq("exam_id", examId);
  if (error) console.warn("cloudSetActiveExam error:", error);
}

export async function cloudDeleteExam(examId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from("qr_sh_exams")
    .delete()
    .eq("exam_id", examId);
  if (error) console.warn("cloudDeleteExam error:", error);
}
