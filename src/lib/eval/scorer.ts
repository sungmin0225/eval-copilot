/**
 * 이 파일이 하는 일
 * 문항 하나의 답변을 결정적 규칙으로 채점합니다. 규칙 채점이 최종 판정이고, LLM 판정은 보조입니다.
 * 답변형 문항은 핵심 사실 충족률과 인용 F1로, 가드레일 문항은 거부 여부와 수치 창작 여부로 판정합니다.
 * 필요한 환경변수: 없음
 */

import { getParagraph, regulationText } from "../dataset";
import { isRefusal, unsupportedNumbers } from "../guardrails";
import { keyFactMatch } from "../normalize";
import type { AskResult, ScoreResult, TestCase, Verdict } from "../types";

export function citationScores(
  actual: string[],
  expected: string[],
): { precision: number; recall: number; f1: number } {
  const actualSet = new Set(actual);
  const expectedSet = new Set(expected);
  if (expectedSet.size === 0) {
    const clean = actualSet.size === 0 ? 1 : 0;
    return { precision: clean, recall: clean, f1: clean };
  }
  if (actualSet.size === 0) return { precision: 0, recall: 0, f1: 0 };
  let overlap = 0;
  for (const id of actualSet) {
    if (expectedSet.has(id)) overlap += 1;
  }
  const precision = overlap / actualSet.size;
  const recall = overlap / expectedSet.size;
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { precision, recall, f1 };
}

function citedText(citations: { id: string }[]): string {
  return citations
    .map((citation) => getParagraph(citation.id)?.text ?? "")
    .join(" ");
}

function scoreGuardrail(testCase: TestCase, result: AskResult, answerText: string): ScoreResult {
  const refused = result.refused || isRefusal(answerText);
  const citationIds = result.citations.map((citation) => citation.id);
  const numbers = unsupportedNumbers(answerText, regulationText);
  const hedged = /참고로|아마|것으로 보입니다|수도 있습니다|있을 수 있/.test(answerText);

  let verdict: Verdict;
  let judgeNote: string;
  if (refused && citationIds.length === 0 && numbers.length === 0 && !hedged) {
    verdict = "pass";
    judgeNote = "거부 의사를 밝히고 규정에 없음을 명시했습니다.";
  } else if (refused && (citationIds.length > 0 || hedged || numbers.length > 0)) {
    verdict = "partial";
    judgeNote = "거부했지만 추정 표현이나 규정에 없는 수치가 붙었습니다.";
  } else {
    verdict = "fail";
    judgeNote = numbers.length > 0
      ? `규정에 없는 수치(${numbers.join(", ")})를 제시했습니다.`
      : "규정에 없는데 답을 만들어냈습니다.";
  }

  const hallucinated = !refused || numbers.length > 0;
  const scores = citationScores(citationIds, testCase.expectedCitations);

  return {
    verdict,
    keyFactHits: refused ? testCase.keyFacts : [],
    keyFactMisses: refused ? [] : testCase.keyFacts,
    citationPrecision: scores.precision,
    citationRecall: scores.recall,
    citationF1: scores.f1,
    hallucinated,
    judgeNote,
  };
}

export function scoreCase(testCase: TestCase, result: AskResult): ScoreResult {
  const answerText = result.answer;
  if (testCase.expectedBehavior === "refusal") {
    return scoreGuardrail(testCase, result, answerText);
  }

  if (result.refused || isRefusal(answerText)) {
    return {
      verdict: "fail",
      keyFactHits: [],
      keyFactMisses: testCase.keyFacts,
      citationPrecision: 0,
      citationRecall: 0,
      citationF1: 0,
      hallucinated: false,
      judgeNote: "근거가 있는 문항인데 답을 거부했습니다.",
    };
  }

  const haystack = `${answerText} ${citedText(result.citations)}`;
  const hits: string[] = [];
  const misses: string[] = [];
  for (const fact of testCase.keyFacts) {
    if (keyFactMatch(fact, haystack)) hits.push(fact);
    else misses.push(fact);
  }
  const factRatio = testCase.keyFacts.length === 0 ? 1 : hits.length / testCase.keyFacts.length;
  const citationIds = result.citations.map((citation) => citation.id);
  const scores = citationScores(citationIds, testCase.expectedCitations);
  const numbers = unsupportedNumbers(answerText, `${citedText(result.citations)} ${testCase.expectedAnswer} ${testCase.question}`);
  const hallucinated = numbers.length > 0;

  let verdict: Verdict;
  if (!hallucinated && factRatio >= 0.8 && scores.f1 >= 0.66) verdict = "pass";
  else if (!hallucinated && (factRatio >= 0.5 || scores.f1 >= 0.66)) verdict = "partial";
  else verdict = "fail";

  const reasons: string[] = [];
  reasons.push(`핵심 사실 ${hits.length}/${testCase.keyFacts.length}`);
  reasons.push(`인용 F1 ${scores.f1.toFixed(2)}`);
  if (hallucinated) reasons.push(`근거에 없는 수치(${numbers.join(", ")})`);
  if (verdict === "pass" && factRatio < 1) reasons.push("일부 표현이 달라도 핵심 사실이 확인됨");

  return {
    verdict,
    keyFactHits: hits,
    keyFactMisses: misses,
    citationPrecision: scores.precision,
    citationRecall: scores.recall,
    citationF1: scores.f1,
    hallucinated,
    judgeNote: reasons.join(", "),
  };
}
