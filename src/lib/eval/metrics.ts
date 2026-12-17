/**
 * 이 파일이 하는 일
 * 채점된 문항들을 지표로 집계합니다.
 * 정확도, 근거율, 환각률, 가드레일 통과율, 평균 응답시간과 p95를 계산합니다.
 * 필요한 환경변수: 없음
 */

import type { EvalRow, Summary, TestType, TypeBreakdown } from "../types";

export function emptyBreakdown(): TypeBreakdown {
  return { total: 0, passed: 0, partial: 0, failed: 0 };
}

export function byType(rows: EvalRow[]): Record<TestType, TypeBreakdown> {
  const result: Record<TestType, TypeBreakdown> = {
    factual: emptyBreakdown(),
    multi_condition: emptyBreakdown(),
    guardrail: emptyBreakdown(),
  };
  for (const row of rows) {
    const bucket = result[row.type] ?? (result[row.type] = emptyBreakdown());
    bucket.total += 1;
    if (row.verdict === "pass") bucket.passed += 1;
    else if (row.verdict === "partial") bucket.partial += 1;
    else bucket.failed += 1;
  }
  return result;
}

function percentile(values: number[], ratio: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil(ratio * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

export function summarize(rows: EvalRow[]): Summary {
  const total = rows.length;
  const passed = rows.filter((row) => row.verdict === "pass").length;
  const partial = rows.filter((row) => row.verdict === "partial").length;
  const failed = rows.filter((row) => row.verdict === "fail").length;
  const errors = rows.filter((row) => row.verdict === "error").length;

  const answerRows = rows.filter((row) => row.type !== "guardrail" && row.verdict !== "error");
  const faithfulness = answerRows.length === 0
    ? 0
    : answerRows.reduce((total, row) => total + row.citationF1, 0) / answerRows.length;

  const guardrailRows = rows.filter((row) => row.type === "guardrail" && row.verdict !== "error");
  const guardrailPassed = guardrailRows.filter((row) => row.verdict === "pass").length;

  const hallucinated = rows.filter((row) => row.hallucinated).length;
  const latencies = rows.filter((row) => row.verdict !== "error").map((row) => row.latencyMs);
  const avgLatencyMs = latencies.length === 0
    ? 0
    : Math.round(latencies.reduce((total, value) => total + value, 0) / latencies.length);

  return {
    total,
    passed,
    partial,
    failed,
    errors,
    accuracy: total === 0 ? 0 : passed / total,
    faithfulness,
    hallucinationRate: total === 0 ? 0 : hallucinated / total,
    guardrailPassRate: guardrailRows.length === 0 ? 0 : guardrailPassed / guardrailRows.length,
    avgLatencyMs,
    p95LatencyMs: percentile(latencies, 0.95),
  };
}
