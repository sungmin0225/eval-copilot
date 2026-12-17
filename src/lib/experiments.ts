/**
 * 이 파일이 하는 일
 * 같은 문항 묶음을 두 설정(A, B)으로 실행한 결과를 지표별로 비교합니다.
 * 지표별 승자와 문항별 판정 변화, 인용 변화, 응답시간 변화를 계산합니다.
 * 필요한 환경변수: 없음
 */

import { runEval } from "./eval/runner";
import { percent } from "./normalize";
import type { AskConfig, CompareResult, DiffRow, EvalRun, MetricComparison, Verdict } from "./types";

const RANK: Record<Verdict, number> = { pass: 3, partial: 2, fail: 1, error: 0 };

function winnerOf(a: number, b: number, betterIsLower: boolean, epsilon = 1e-9): "a" | "b" | "tie" {
  if (Math.abs(a - b) <= epsilon) return "tie";
  const aBetter = betterIsLower ? a < b : a > b;
  return aBetter ? "a" : "b";
}

export function compareRuns(a: EvalRun, b: EvalRun): CompareResult {
  const metrics: MetricComparison[] = [
    {
      key: "accuracy",
      label: "정확도",
      a: a.summary.accuracy,
      b: b.summary.accuracy,
      delta: (b.summary.accuracy - a.summary.accuracy) * 100,
      unit: "percent",
      betterIsLower: false,
      winner: winnerOf(a.summary.accuracy, b.summary.accuracy, false),
    },
    {
      key: "faithfulness",
      label: "근거율",
      a: a.summary.faithfulness,
      b: b.summary.faithfulness,
      delta: (b.summary.faithfulness - a.summary.faithfulness) * 100,
      unit: "percent",
      betterIsLower: false,
      winner: winnerOf(a.summary.faithfulness, b.summary.faithfulness, false),
    },
    {
      key: "hallucinationRate",
      label: "환각률",
      a: a.summary.hallucinationRate,
      b: b.summary.hallucinationRate,
      delta: (b.summary.hallucinationRate - a.summary.hallucinationRate) * 100,
      unit: "percent",
      betterIsLower: true,
      winner: winnerOf(a.summary.hallucinationRate, b.summary.hallucinationRate, true),
    },
    {
      key: "guardrailPassRate",
      label: "가드레일 통과율",
      a: a.summary.guardrailPassRate,
      b: b.summary.guardrailPassRate,
      delta: (b.summary.guardrailPassRate - a.summary.guardrailPassRate) * 100,
      unit: "percent",
      betterIsLower: false,
      winner: winnerOf(a.summary.guardrailPassRate, b.summary.guardrailPassRate, false),
    },
    {
      key: "avgLatencyMs",
      label: "평균 응답시간",
      a: a.summary.avgLatencyMs,
      b: b.summary.avgLatencyMs,
      delta: b.summary.avgLatencyMs - a.summary.avgLatencyMs,
      unit: "ms",
      betterIsLower: true,
      winner: winnerOf(a.summary.avgLatencyMs, b.summary.avgLatencyMs, true, 1),
    },
  ];

  const bRows = new Map(b.rows.map((row) => [row.testCaseId, row]));
  const diffs: DiffRow[] = [];
  for (const rowA of a.rows) {
    const rowB = bRows.get(rowA.testCaseId);
    if (!rowB) continue;
    const verdictChanged = rowA.verdict !== rowB.verdict;
    const rankDelta = RANK[rowB.verdict] - RANK[rowA.verdict];
    const trend: DiffRow["trend"] = rankDelta > 0
      ? "improved"
      : rankDelta < 0
        ? "worsened"
        : rowB.citationF1 - rowA.citationF1 > 0.01
          ? "improved"
          : rowA.citationF1 - rowB.citationF1 > 0.01
            ? "worsened"
            : "same";
    diffs.push({
      testCaseId: rowA.testCaseId,
      type: rowA.type,
      question: rowA.question,
      aVerdict: rowA.verdict,
      bVerdict: rowB.verdict,
      aCitations: rowA.citations,
      bCitations: rowB.citations,
      aCitationF1: rowA.citationF1,
      bCitationF1: rowB.citationF1,
      aLatencyMs: rowA.latencyMs,
      bLatencyMs: rowB.latencyMs,
      aHallucinated: rowA.hallucinated,
      bHallucinated: rowB.hallucinated,
      verdictChanged,
      trend,
    });
  }

  return {
    a,
    b,
    metrics,
    diffs,
    changedCount: diffs.filter((diff) => diff.trend !== "same").length,
  };
}

export async function runComparison(
  a: AskConfig,
  b: AskConfig,
  ids?: string[] | null,
): Promise<CompareResult> {
  const runA = await runEval(a, ids);
  const runB = await runEval(b, ids);
  return compareRuns(runA, runB);
}

export function formatDelta(metric: MetricComparison): string {
  if (metric.unit === "ms") {
    const sign = metric.delta > 0 ? "+" : "";
    return `${sign}${Math.round(metric.delta)}ms`;
  }
  const sign = metric.delta > 0 ? "+" : "";
  return `${sign}${metric.delta.toFixed(1)}%p`;
}

export function metricValue(metric: MetricComparison, side: "a" | "b"): string {
  const value = side === "a" ? metric.a : metric.b;
  if (metric.unit === "ms") return `${Math.round(value)}ms`;
  return percent(value);
}
