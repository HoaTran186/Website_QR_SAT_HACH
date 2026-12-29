import JSZip from "jszip";
import * as XLSX from "xlsx";
import type { Candidate, ParsedXmlResult, QrEntry, SubjectNumber } from "@/types/exam";

export function isMotoClass(hang: string | undefined | null): boolean {
  const h = String(hang || "").trim().toUpperCase();
  return h === "AM" || h === "A1M" || h === "A1" || h === "A";
}

export function getSubjectsForClass(hang: string | undefined | null): SubjectNumber[] {
  return isMotoClass(hang) ? [2, 4] : [2, 3, 4];
}

export function getSubjectLabel(mon: SubjectNumber): string {
  if (mon === 2) return "Hình";
  if (mon === 3) return "Đường trường";
  return "Phí cấp GPLX";
}

export function classifySubjectByAmount(amountStr: string | undefined | null): SubjectNumber {
  const num = parseInt(String(amountStr || "").replace(/\D/g, ""), 10);
  if (num === 115000) return 4;
  if (num === 80000) return 3;
  return 2;
}

export function normalizeCccd(val: string | undefined | null): string {
  const digits = String(val || "").replace(/\D/g, "").trim();
  return digits.length === 11 ? `0${digits}` : digits;
}

export function normalizeSbd(val: string | undefined | null): string {
  return String(val || "").trim().replace(/^0+(?=\d)/, "");
}

export function formatDobXml(str: string): string {
  const s = String(str || "").trim();
  if (/^\d{8}$/.test(s)) {
    return `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}`;
  }
  return s || "---";
}

export function formatTime(ts: number | null | undefined): string {
  if (!ts) return "";
  return new Date(ts).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getTagText(parent: Element | Document, tagName: string): string {
  const el = parent.getElementsByTagName(tagName)[0];
  return el ? (el.textContent || "").trim() : "";
}

export async function parseCandidateListExcel(file: File): Promise<ParsedXmlResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", raw: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error("Không tìm thấy sheet dữ liệu trong file Excel");
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  const rows: string[][] = rawRows.map((r) =>
    (Array.isArray(r) ? r : []).map((cell) =>
      String(cell ?? "").replace(/\s+/g, " ").trim()
    )
  );

  // 3. Extract examId & examDate from top metadata rows
  let examId = "default";
  let examDate = "";
  let headerRowIdx = -1;

  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i] || [];
    for (const cell of row) {
      if (!cell) continue;
      const khoaMatch = cell.match(/Khóa thi:\s*([^\s]+)/i);
      if (khoaMatch) examId = khoaMatch[1].trim();
      const ngayMatch = cell.match(/Ngày thi:\s*([\d\/\-]+)/i);
      if (ngayMatch) examDate = ngayMatch[1].trim();
    }

    const joined = row.map((c) => (c || "").toLowerCase()).join("|");
    if (joined.includes("sbd") && (joined.includes("số cmt") || joined.includes("cccd") || joined.includes("họ và tên"))) {
      headerRowIdx = i;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error("Không tìm thấy dòng tiêu đề (SBD, Họ và tên, Số CMT) trong file Excel");
  }

  const headerRow = rows[headerRowIdx];
  let idxSbd = 1,
    idxName = 2,
    idxCccd = 3,
    idxDob = 4,
    idxAddr = 5,
    idxHang = 6,
    idxNote = 7,
    idxTeacherGroup = 8;

  headerRow.forEach((h, i) => {
    const lh = (h || "").toLowerCase();
    if (lh.includes("sbd") || lh.includes("số báo danh")) idxSbd = i;
    else if (lh.includes("họ và tên") || lh.includes("họ tên")) idxName = i;
    else if (lh.includes("cmt") || lh.includes("cccd") || lh.includes("căn cước")) idxCccd = i;
    else if (lh.includes("ngày") && lh.includes("sinh")) idxDob = i;
    else if (lh.includes("nơi cư trú") || lh.includes("địa chỉ")) idxAddr = i;
    else if (lh.includes("hạng")) idxHang = i;
    else if (lh.includes("ghi chú") || lh.includes("nội dung")) idxNote = i;
    else if (lh.includes("nhóm gv") || lh.includes("nhóm giáo viên") || lh.includes("giáo viên")) {
      idxTeacherGroup = i;
    }
  });

  const candidates: Candidate[] = [];
  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const sbdRaw = (r[idxSbd] || "").trim();
    const cccd = normalizeCccd(r[idxCccd]);
    const name = (r[idxName] || "").trim();
    if (!sbdRaw || !cccd) continue; // skip footer/signature rows

    candidates.push({
      sbd: sbdRaw,
      sbdNorm: normalizeSbd(sbdRaw),
      cccd,
      name,
      dob: (r[idxDob] || "").trim() || "---",
      address: (r[idxAddr] || "").trim() || "---",
      hang: (r[idxHang] || "").trim(),
      noiDungSh: (r[idxNote] || "").trim(),
      teacherGroup: (r[idxTeacherGroup] || "").trim(),
    });
  }

  candidates.sort((a, b) => {
    const numA = parseInt(a.sbdNorm, 10);
    const numB = parseInt(b.sbdNorm, 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }
    return a.sbd.localeCompare(b.sbd, "vi", { numeric: true });
  });

  return { examId, examDate, candidates };
}

export async function parseExamXml(file: File): Promise<ParsedXmlResult> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "application/xml");

  if (doc.getElementsByTagName("parsererror").length > 0) {
    throw new Error("File XML không hợp lệ");
  }

  const kySh = doc.getElementsByTagName("KY_SH")[0];
  const examId = kySh ? getTagText(kySh, "MAKYSH") || "default" : "default";
  const examDate = kySh ? getTagText(kySh, "NGAYSH") : "";

  const nodes = doc.getElementsByTagName("NGUOI_LX");
  const candidates: Candidate[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const hoSo = n.getElementsByTagName("HO_SO")[0] || n;
    const sbdRaw = getTagText(hoSo, "SO_BAO_DANH");
    const cccd = normalizeCccd(getTagText(n, "SO_CMT"));
    const name = getTagText(n, "HO_VA_TEN");
    const dob = formatDobXml(getTagText(n, "NGAY_SINH"));
    const genderRaw = getTagText(n, "GIOI_TINH");
    const gender = genderRaw === "F" ? "Nữ" : genderRaw === "M" ? "Nam" : genderRaw;
    const hang = getTagText(hoSo, "HANG_GPLX");
    const noiDungSh = getTagText(hoSo, "NOI_DUNG_SH");
    const maDk = getTagText(n, "MA_DK");

    if (!cccd && !sbdRaw) continue;
    candidates.push({
      sbd: sbdRaw,
      sbdNorm: normalizeSbd(sbdRaw),
      cccd,
      name,
      dob,
      address: getTagText(n, "NOI_CT") || "---",
      hang,
      noiDungSh,
    });
  }

  // Sắp xếp tăng dần theo Số báo danh (dạng số)
  candidates.sort((a, b) => {
    const numA = parseInt(a.sbdNorm, 10);
    const numB = parseInt(b.sbdNorm, 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
      return numA - numB;
    }
    return a.sbd.localeCompare(b.sbd, "vi", { numeric: true });
  });

  return { examId, examDate, candidates };
}

function colLettersToIndex(letters: string): number {
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col - 1;
}

export async function parseXlsxWithQr(file: File): Promise<Map<string, QrEntry>> {
  const zip = await JSZip.loadAsync(file);
  const parser = new DOMParser();

  // 1. Shared strings
  const sharedStrings: string[] = [];
  const ssFile = zip.file("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = parser.parseFromString(await ssFile.async("text"), "application/xml");
    const sis = ssXml.getElementsByTagName("si");
    for (let i = 0; i < sis.length; i++) {
      const ts = sis[i].getElementsByTagName("t");
      let txt = "";
      for (let j = 0; j < ts.length; j++) txt += ts[j].textContent || "";
      sharedStrings.push(txt);
    }
  }

  // 2. First worksheet
  const sheetPath = Object.keys(zip.files).find((p) =>
    /^xl\/worksheets\/sheet\d+\.xml$/i.test(p)
  );
  if (!sheetPath) {
    throw new Error("Không tìm thấy sheet dữ liệu trong file Excel");
  }
  const sheetFile = zip.file(sheetPath);
  if (!sheetFile) throw new Error("Không thể đọc sheet trong file Excel");

  const sheetXml = parser.parseFromString(await sheetFile.async("text"), "application/xml");
  const rowsByIndex = new Map<number, string[]>();
  const rowNodes = sheetXml.getElementsByTagName("row");

  for (let i = 0; i < rowNodes.length; i++) {
    const rNode = rowNodes[i];
    const rNum = parseInt(rNode.getAttribute("r") || "0", 10) - 1;
    const cells: string[] = [];
    const cNodes = rNode.getElementsByTagName("c");
    for (let j = 0; j < cNodes.length; j++) {
      const c = cNodes[j];
      const ref = c.getAttribute("r") || "";
      const colMatch = ref.match(/^([A-Z]+)/);
      const colIdx = colMatch ? colLettersToIndex(colMatch[1]) : j;
      const t = c.getAttribute("t");
      let val = "";
      if (t === "s") {
        const v = c.getElementsByTagName("v")[0];
        val = v ? sharedStrings[parseInt(v.textContent || "0", 10)] || "" : "";
      } else if (t === "inlineStr") {
        const isNode = c.getElementsByTagName("is")[0];
        val = isNode ? isNode.textContent || "" : "";
      } else {
        const v = c.getElementsByTagName("v")[0];
        val = v ? v.textContent || "" : "";
      }
      cells[colIdx] = String(val).trim();
    }
    rowsByIndex.set(rNum, cells);
  }

  // 3. Extract embedded QR images
  const rowToImgDataUrl = new Map<number, string>();
  const cccdToImgDataUrl = new Map<string, string>();

  const drawingPath = Object.keys(zip.files).find((p) =>
    /^xl\/drawings\/drawing\d+\.xml$/i.test(p)
  );

  if (drawingPath) {
    const relsPath =
      drawingPath.replace("xl/drawings/", "xl/drawings/_rels/") + ".rels";
    const rIdToTarget = new Map<string, string>();
    const relsFile = zip.file(relsPath);
    if (relsFile) {
      const relsXml = parser.parseFromString(
        await relsFile.async("text"),
        "application/xml"
      );
      const rels = relsXml.getElementsByTagName("Relationship");
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute("Id") || "";
        const target = rels[i].getAttribute("Target") || "";
        const cleanTarget = target.replace(/^(\.\.\/)+/, "xl/");
        rIdToTarget.set(id, cleanTarget);
      }
    }

    const drawingFile = zip.file(drawingPath);
    if (drawingFile) {
      const drawingXml = parser.parseFromString(
        await drawingFile.async("text"),
        "application/xml"
      );
      const anchors = [
        ...Array.from(drawingXml.getElementsByTagName("xdr:twoCellAnchor")),
        ...Array.from(drawingXml.getElementsByTagName("twoCellAnchor")),
        ...Array.from(drawingXml.getElementsByTagName("xdr:oneCellAnchor")),
        ...Array.from(drawingXml.getElementsByTagName("oneCellAnchor")),
      ];

      for (const anchor of anchors) {
        const fromNode =
          anchor.getElementsByTagName("xdr:from")[0] ||
          anchor.getElementsByTagName("from")[0];
        const rowNode =
          fromNode &&
          (fromNode.getElementsByTagName("xdr:row")[0] ||
            fromNode.getElementsByTagName("row")[0]);
        const rowIdx = rowNode ? parseInt(rowNode.textContent || "-1", 10) : -1;

        const cNvPr =
          anchor.getElementsByTagName("xdr:cNvPr")[0] ||
          anchor.getElementsByTagName("cNvPr")[0];
        const picName = cNvPr ? cNvPr.getAttribute("name") || "" : "";

        const blip =
          anchor.getElementsByTagName("a:blip")[0] ||
          anchor.getElementsByTagName("blip")[0];
        const rId = blip
          ? blip.getAttribute("r:embed") || blip.getAttribute("embed") || ""
          : "";
        const mediaPath = rIdToTarget.get(rId);

        if (mediaPath && zip.file(mediaPath)) {
          const mediaFile = zip.file(mediaPath);
          if (!mediaFile) continue;
          const ext = mediaPath.split(".").pop()?.toLowerCase() || "png";
          const mime =
            ext === "jpg" || ext === "jpeg"
              ? "image/jpeg"
              : ext === "gif"
              ? "image/gif"
              : "image/png";
          const b64 = await mediaFile.async("base64");
          const dataUrl = `data:${mime};base64,${b64}`;

          if (rowIdx >= 0) rowToImgDataUrl.set(rowIdx, dataUrl);
          const cccdMatch = picName.match(/(\d{9,12})/);
          if (cccdMatch) cccdToImgDataUrl.set(cccdMatch[1], dataUrl);
        }
      }
    }
  }

  // 4. Build map cccd -> QrEntry
  const result = new Map<string, QrEntry>();
  const headerRow = rowsByIndex.get(0) || [];
  let idxStt = 0,
    idxName = 1,
    idxDob = 2,
    idxCccd = 3,
    idxHang = 4,
    idxAmount = 5;

  headerRow.forEach((h, i) => {
    const lh = (h || "").toLowerCase();
    if (lh.includes("căn cước") || lh.includes("cccd") || lh.includes("cmnd"))
      idxCccd = i;
    else if (lh.includes("số tiền") || lh.includes("tiền")) idxAmount = i;
    else if (lh.includes("họ tên")) idxName = i;
    else if (lh.includes("ngày sinh")) idxDob = i;
    else if (lh.includes("hạng")) idxHang = i;
    else if (lh === "stt") idxStt = i;
  });

  for (const [rIdx, cells] of rowsByIndex.entries()) {
    if (rIdx === 0) continue;
    const cccd = normalizeCccd(cells[idxCccd]);
    if (!cccd) continue;
    const qrDataUrl =
      rowToImgDataUrl.get(rIdx) || cccdToImgDataUrl.get(cccd) || "";
    result.set(cccd, {
      stt: cells[idxStt] || "",
      name: cells[idxName] || "",
      dob: cells[idxDob] || "",
      cccd,
      hang: cells[idxHang] || "",
      amount: cells[idxAmount] || "",
      qrDataUrl,
    });
  }

  return result;
}
