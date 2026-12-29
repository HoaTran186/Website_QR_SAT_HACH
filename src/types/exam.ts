export type SubjectNumber = 2 | 3 | 4;

export interface Candidate {
  sbd: string;
  sbdNorm: string;
  cccd: string;
  name: string;
  dob: string;
  address: string;
  hang: string;
  noiDungSh: string;
  teacherGroup?: string;
}

export interface QrEntry {
  stt: string;
  name: string;
  dob: string;
  cccd: string;
  hang: string;
  amount: string;
  qrDataUrl: string;
}

export interface CandidateProgress {
  m2: number | null;
  m3: number | null;
  m4: number | null;
  passed: boolean;
  failed?: boolean;
  failedAt?: number | null;
  failedReason?: string;
  absent?: boolean;
  absentAt?: number | null;
}

export interface ParsedXmlResult {
  examId: string;
  examDate: string;
  candidates: Candidate[];
}
