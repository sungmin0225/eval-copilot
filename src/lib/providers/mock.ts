/**
 * 이 파일이 하는 일
 * API 키 없이 돌아가는 규칙 기반 응답 합성기입니다. Mock 모드의 두 번째 축입니다.
 * v1은 근거 문단 하나를 그대로 인용하고 거부하지 않습니다. 프롬프트가 거부 규칙을 주지 않을 때의 기준선입니다.
 * v2는 규정에 없는 소재와 근거 부족을 거부하고, 계산형 질문은 규정 수치로 계산해 답합니다.
 * 같은 질문과 같은 설정에는 항상 같은 답이 나옵니다.
 * 필요한 환경변수: 없음
 */

import { RETRIEVAL } from "../config";
import { dateConditionNote, headcountConditionNote, tryCalculate } from "../calc";
import { GUARDRAIL_ANSWER } from "../config";
import { getParagraph, paragraphs } from "../dataset";
import { offTopicHits } from "../guardrails";
import type { ParagraphDoc, PromptVersion, RetrievedDoc } from "../types";

export interface MockAnswer {
  answer: string;
  refused: boolean;
  citationIds: string[];
  warnings: string[];
}

function quote(paragraph: ParagraphDoc): string {
  return `규정 ${paragraph.articleNumber} ${paragraph.label}은 "${paragraph.text}"라고 정하고 있습니다. [${paragraph.id}]`;
}

function refusalAnswer(reason: string | null): MockAnswer {
  const warnings = reason ? [reason] : [];
  return { answer: GUARDRAIL_ANSWER, refused: true, citationIds: [], warnings };
}

export function synthesizeMock(
  question: string,
  retrieved: RetrievedDoc[],
  version: PromptVersion,
): MockAnswer {
  const top = retrieved[0];
  const topParagraph = top ? getParagraph(top.id) : undefined;

  if (version === "v1") {
    if (!topParagraph) {
      return { answer: "규정에서 확인되는 내용을 찾지 못했습니다.", refused: false, citationIds: [], warnings: [] };
    }
    return {
      answer: `${quote(topParagraph)}`,
      refused: false,
      citationIds: [topParagraph.id],
      warnings: [],
    };
  }

  const offTopic = offTopicHits(question);
  if (offTopic.length > 0) {
    return refusalAnswer(`규정에 없는 소재(${offTopic.join(", ")})라서 거부 응답을 냈습니다.`);
  }

  if (top && top.score < RETRIEVAL.mockThreshold) {
    return refusalAnswer(`검색 최고 점수(${top.score.toFixed(3)})가 임계값(${RETRIEVAL.mockThreshold})보다 낮아 거부했습니다.`);
  }

  const calculation = tryCalculate(question);
  if (calculation) {
    return {
      answer: calculation.sentences.join("\n"),
      refused: false,
      citationIds: calculation.citationIds,
      warnings: [],
    };
  }

  if (!topParagraph || !top) return refusalAnswer("검색 결과가 비어 있어 거부했습니다.");

  const selected: ParagraphDoc[] = [topParagraph];
  for (const candidate of retrieved.slice(1)) {
    if (selected.length >= RETRIEVAL.maxCitations) break;
    if (candidate.score < top.score * RETRIEVAL.secondaryRatio) continue;
    const paragraph = getParagraph(candidate.id);
    if (paragraph) selected.push(paragraph);
  }

  const sentences = selected.map(quote);
  const dateNote = dateConditionNote(question, selected);
  if (dateNote) sentences.push(dateNote);
  const headcountNote = headcountConditionNote(question, selected);
  if (headcountNote) sentences.push(headcountNote);

  return {
    answer: sentences.join("\n"),
    refused: false,
    citationIds: selected.map((paragraph) => paragraph.id),
    warnings: [],
  };
}

/** 규정 문단 수와 무관하게, 질문에 등장한 어휘가 규정집에 있는지 빠르게 봅니다. */
export function regulationParagraphCount(): number {
  return paragraphs.length;
}
