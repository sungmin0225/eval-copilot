/**
 * 이 파일이 하는 일
 * 화면의 실행 결과를 CSV 문자열로 바꿉니다. 브라우저에서 파일로 내려받는 데 씁니다.
 * 엑셀에서 한글이 깨지지 않도록 BOM을 붙이고, 쉼표와 줄바꿈은 따옴표로 감쌉니다.
 * 필요한 환경변수: 없음
 */

import type { DiffRow, EvalRow } from "./types";

function escapeCell(value: string | number | boolean): string {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(header: string[], rows: (string | number | boolean)[][]): string {
  const lines = [header.map(escapeCell).join(",")];
  for (const row of rows) lines.push(row.map(escapeCell).join(","));
  return `\uFEFF${lines.join("\n")}`;
}

export function evalRowsToCsv(rows: EvalRow[]): string {
  const header = [
    "문항 ID",
    "유형",
    "난이도",
    "질문",
    "판정",
    "인용 일치 F1",
    "실제 인용",
    "기대 인용",
    "핵심 사실 충족",
    "핵심 사실 누락",
    "환각 여부",
    "응답시간(ms)",
    "판정 사유",
    "실제 응답",
  ];
  return toCsv(
    header,
    rows.map((row) => [
      row.testCaseId,
      row.type,
      row.difficulty,
      row.question,
      row.verdict,
      row.citationF1.toFixed(2),
      row.citations.join(" "),
      row.expectedCitations.join(" "),
      row.keyFactHits.join(" | "),
      row.keyFactMisses.join(" | "),
      row.hallucinated ? "Y" : "N",
      row.latencyMs,
      row.judgeNote,
      row.answer.replace(/\n/g, " "),
    ]),
  );
}

export function diffRowsToCsv(rows: DiffRow[]): string {
  const header = [
    "문항 ID",
    "유형",
    "질문",
    "A 판정",
    "B 판정",
    "A 인용 F1",
    "B 인용 F1",
    "A 응답시간(ms)",
    "B 응답시간(ms)",
    "변화",
  ];
  return toCsv(
    header,
    rows.map((row) => [
      row.testCaseId,
      row.type,
      row.question,
      row.aVerdict,
      row.bVerdict,
      row.aCitationF1.toFixed(2),
      row.bCitationF1.toFixed(2),
      row.aLatencyMs,
      row.bLatencyMs,
      row.trend,
    ]),
  );
}
