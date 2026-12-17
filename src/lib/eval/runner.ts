/**
 * 이 파일이 하는 일
 * 선택한 문항(기본 30문항)을 일괄 실행하고 채점해 하나의 실행 결과로 묶습니다.
 * 무료 티어 한도와 응답 시간 왜곡을 줄이기 위해 동시 실행 수를 2로 제한합니다.
 * 실행 결과는 서버에 저장하지 않고 응답으로만 돌려줍니다.
 * 필요한 환경변수: 없음 (Live 모드일 때만 GEMINI_API_KEY)
 */

import { askCopilot } from "../rag";
import { testCases } from "../dataset";
import { LIMITS, resolveMode } from "../config";
import type { AskConfig, EvalRow, EvalRun, TestCase } from "../types";
import { scoreCase } from "./scorer";
import { byType, summarize } from "./metrics";

export function selectCases(ids?: string[] | null): TestCase[] {
  if (!ids || ids.length === 0) return testCases;
  const wanted = new Set(ids);
  return testCases.filter((testCase) => wanted.has(testCase.id));
}

async function runOne(testCase: TestCase, config: AskConfig): Promise<EvalRow> {
  const startedAt = Date.now();
  try {
    const result = await askCopilot(testCase.question, config);
    const score = scoreCase(testCase, result);
    return {
      testCaseId: testCase.id,
      type: testCase.type,
      difficulty: testCase.difficulty,
      question: testCase.question,
      expectedAnswer: testCase.expectedAnswer,
      rubric: testCase.rubric,
      keyFacts: testCase.keyFacts,
      answer: result.answer,
      refused: result.refused,
      citations: result.citations.map((citation) => citation.id),
      expectedCitations: testCase.expectedCitations,
      keyFactHits: score.keyFactHits,
      keyFactMisses: score.keyFactMisses,
      citationPrecision: score.citationPrecision,
      citationRecall: score.citationRecall,
      citationF1: score.citationF1,
      verdict: score.verdict,
      hallucinated: score.hallucinated,
      latencyMs: result.latencyMs,
      warnings: result.warnings,
      judgeNote: score.judgeNote,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "실행 실패";
    return {
      testCaseId: testCase.id,
      type: testCase.type,
      difficulty: testCase.difficulty,
      question: testCase.question,
      expectedAnswer: testCase.expectedAnswer,
      rubric: testCase.rubric,
      keyFacts: testCase.keyFacts,
      answer: "",
      refused: false,
      citations: [],
      expectedCitations: testCase.expectedCitations,
      keyFactHits: [],
      keyFactMisses: testCase.keyFacts,
      citationPrecision: 0,
      citationRecall: 0,
      citationF1: 0,
      verdict: "error",
      hallucinated: false,
      latencyMs: Date.now() - startedAt,
      warnings: [],
      judgeNote: reason,
    };
  }
}

function newRunId(): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `run_${stamp}_${suffix}`;
}

export async function runEval(config: AskConfig, ids?: string[] | null): Promise<EvalRun> {
  const cases = selectCases(ids).slice(0, LIMITS.maxTestCasesPerRequest);
  const startedAt = new Date().toISOString();
  const startedMs = Date.now();
  const rows: EvalRow[] = new Array(cases.length);

  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < cases.length) {
      const index = cursor;
      cursor += 1;
      rows[index] = await runOne(cases[index], config);
    }
  }

  const workers = Array.from({ length: Math.min(LIMITS.concurrency, cases.length) }, () => worker());
  await Promise.all(workers);

  const summary = summarize(rows);
  const mode = resolveMode(config.mode);
  const notes: string[] = [];
  notes.push(config.promptVersion === "v1" ? "프롬프트 v1 기준선입니다." : "프롬프트 v2 근거 강제 설정입니다.");
  if (summary.errors > 0) notes.push(`실행 오류로 끝난 문항이 ${summary.errors}개 있습니다.`);

  return {
    runId: newRunId(),
    startedAt,
    durationMs: Date.now() - startedMs,
    config,
    mode,
    summary,
    byType: byType(rows),
    rows,
    notes,
  };
}
