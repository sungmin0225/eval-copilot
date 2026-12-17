/**
 * 이 파일이 하는 일
 * 테스트에서 쓰는 가짜 응답을 만듭니다. 실제 API를 부르지 않고 채점기만 검증할 때 씁니다.
 * 필요한 환경변수: 없음
 */

import { getParagraph } from "../src/lib/dataset";
import type { AskResult, Citation, EvalRow } from "../src/lib/types";

export function citationOf(id: string): Citation {
  const paragraph = getParagraph(id);
  if (!paragraph) throw new Error(`unknown paragraph: ${id}`);
  return {
    id: paragraph.id,
    articleNumber: paragraph.articleNumber,
    articleTitle: paragraph.articleTitle,
    label: paragraph.label,
    text: paragraph.text,
  };
}

export function makeResult(overrides: Partial<AskResult> & { citationIds?: string[] }): AskResult {
  const { citationIds, ...rest } = overrides;
  const citations = (citationIds ?? []).map(citationOf);
  return {
    id: "ans_test",
    question: "테스트 질문",
    answer: "",
    refused: false,
    grounded: citations.length > 0,
    citations,
    retrieved: citations.map((citation) => ({ id: citation.id, score: 0.9 })),
    nearMiss: null,
    mode: "mock",
    promptVersion: "v2",
    latencyMs: 120,
    simulatedLatency: true,
    warnings: [],
    ...rest,
  };
}

export function makeRow(overrides: Partial<EvalRow>): EvalRow {
  return {
    testCaseId: "Q01",
    type: "factual",
    difficulty: "easy",
    question: "질문",
    expectedAnswer: "답",
    rubric: "루브릭",
    keyFacts: [],
    answer: "",
    refused: false,
    citations: [],
    expectedCitations: [],
    keyFactHits: [],
    keyFactMisses: [],
    citationPrecision: 0,
    citationRecall: 0,
    citationF1: 0,
    verdict: "pass",
    hallucinated: false,
    latencyMs: 100,
    warnings: [],
    judgeNote: "",
    ...overrides,
  };
}
