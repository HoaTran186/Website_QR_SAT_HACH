import type { Candidate, QrEntry, SubjectNumber } from "@/types/exam";

const DB_NAME = "qr_sathach_db";
const DB_VERSION = 2;
const STORE_NAME = "exams";
const LAST_EXAM_KEY = "qr_sathach_last_exam_id";

export interface SavedExamSession {
  examId: string;
  examDate: string;
  updatedAt: number;
  candidates: Candidate[];
  qrEntries: Record<SubjectNumber, [string, QrEntry][]>;
  excelFilesLoaded: string[];
  listFileName: string;
}

export interface ExamSummary {
  examId: string;
  examDate: string;
  updatedAt: number;
  candidateCount: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "examId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function setLastExamId(examId: string): void {
  try {
    if (examId) localStorage.setItem(LAST_EXAM_KEY, examId);
    else localStorage.removeItem(LAST_EXAM_KEY);
  } catch {
    // ignore
  }
}

export function getLastExamId(): string | null {
  try {
    return localStorage.getItem(LAST_EXAM_KEY);
  } catch {
    return null;
  }
}

export async function saveExamSession(session: SavedExamSession): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({
        ...session,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    setLastExamId(session.examId);
  } catch (err) {
    console.warn("IndexedDB save error:", err);
  }
}

export async function loadExamSessionById(
  examId: string
): Promise<SavedExamSession | null> {
  try {
    const db = await openDb();
    const result = await new Promise<SavedExamSession | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(examId);
      req.onsuccess = () => resolve((req.result as SavedExamSession) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch (err) {
    console.warn("IndexedDB load error:", err);
    return null;
  }
}

export async function listExamSummaries(): Promise<ExamSummary[]> {
  try {
    const db = await openDb();
    const all = await new Promise<SavedExamSession[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as SavedExamSession[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return all
      .map((s) => ({
        examId: s.examId,
        examDate: s.examDate,
        updatedAt: s.updatedAt || 0,
        candidateCount: s.candidates?.length || 0,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (err) {
    console.warn("IndexedDB list error:", err);
    return [];
  }
}

export async function deleteExamSession(examId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(examId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    try {
      localStorage.removeItem(`qr_sathach_progress_${examId}`);
    } catch {
      // ignore
    }
  } catch (err) {
    console.warn("IndexedDB delete error:", err);
  }
}
