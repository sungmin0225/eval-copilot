/**
 * 이 파일이 하는 일
 * 질문 하나를 받아 검색, 근거 판정, 생성, 인용 검증을 거쳐 답변을 만듭니다.
 * 모든 화면과 일괄 평가가 같은 함수를 씁니다. Mock 모드와 Live 모드의 계약이 같습니다.
 * 필요한 환경변수: GEMINI_API_KEY (Live 모드일 때만)
 */

import { GUARDRAIL_ANSWER, LIMITS, RETRIEVAL, resolveMode } from "./config";
import { getParagraph, paragraphs } from "./dataset";
import { extractCitationIds, isRefusal, offTopicHits, sanitizeCitations } from "./guardrails";
import { generateWithGemini } from "./providers/gemini";
import { synthesizeMock } from "./providers/mock";
import { retrieve } from "./retriever";
import type { ActualMode, AskConfig, AskResult, Citation, RetrievedDoc } from "./types";

const paragraphIds = new Set(paragraphs.map((paragraph) => paragraph.id));
let answerCounter = 0;

function toCitation(id: string): Citation | null {
  const paragraph = getParagraph(id);
  if (!paragraph) return null;
  return {
    id: paragraph.id,
    articleNumber: paragraph.articleNumber,
    articleTitle: paragraph.articleTitle,
    label: paragraph.label,
    text: paragraph.text,
  };
}

function simulatedLatency(answer: string): number {
  return 30 + Math.round(answer.length * 1.4);
}

export async function askCopilot(question: string, config: AskConfig): Promise<AskResult> {
  const startedAt = Date.now();
  const requestedMode = resolveMode(config.mode);
  const warnings: string[] = [];
  const retrieval = await retrieve(question, config.topK, requestedMode);
  warnings.push(...retrieval.warnings);

  const mode: ActualMode = retrieval.mode;
  const retrieved = retrieval.retrieved;
  const evidence = retrieved
    .map((doc) => toCitation(doc.id))
    .filter((citation): citation is Citation => citation !== null);

  const offTopic = offTopicHits(question);
  let answer = "";
  let refused = false;
  let citationIds: string[] = [];
  let usedFallback = false;

  const liveThresholdMiss = mode === "live" && (retrieved[0]?.score ?? 0) < RETRIEVAL.liveThreshold;

  if (mode === "live" && !liveThresholdMiss) {
    try {
      const result = await generateWithGemini({
        question,
        context: evidence,
        version: config.promptVersion,
        model: config.model,
        temperature: config.temperature,
      });
      answer = result.answer;
      refused = result.refused || isRefusal(result.answer);
      citationIds = result.citationIds.length > 0 ? result.citationIds : extractCitationIds(result.answer);
    } catch (error) {
      usedFallback = true;
      const reason = error instanceof Error ? error.message : "Gemini 호출 실패";
      warnings.push(`Gemini 호출에 실패해 Mock 모드로 대체했습니다. (${reason})`);
    }
  }

  if (mode === "mock" || usedFallback) {
    const mock = synthesizeMock(question, retrieved, config.promptVersion);
    answer = mock.answer;
    refused = mock.refused;
    citationIds = mock.citationIds;
    warnings.push(...mock.warnings);
  }

  if (liveThresholdMiss) {
    warnings.push(`임베딩 유사도가 임계값(${RETRIEVAL.liveThreshold})보다 낮아 모델을 호출하지 않고 거부했습니다.`);
    answer = GUARDRAIL_ANSWER;
    refused = true;
    citationIds = [];
  }

  // 세 번째 방어선: 규정집 어디에도 없는 소재를 질문했다면 답을 만들지 않습니다.
  if (offTopic.length > 0 && !refused && config.promptVersion === "v2") {
    answer = GUARDRAIL_ANSWER;
    refused = true;
    citationIds = [];
    warnings.push(`규정에 없는 소재(${offTopic.join(", ")})를 감지해 강제 거부했습니다.`);
  }

  if (answer.length > LIMITS.maxAnswerLength) {
    answer = `${answer.slice(0, LIMITS.maxAnswerLength)}...`;
    warnings.push(`답변이 ${LIMITS.maxAnswerLength}자를 넘어 잘랐습니다.`);
  }

  const sanitized = sanitizeCitations(citationIds, paragraphIds);
  if (sanitized.removed.length > 0) {
    warnings.push(`존재하지 않는 인용을 제거했습니다: ${sanitized.removed.join(", ")}`);
  }

  let citations: Citation[] = sanitized.ids
    .map((id) => toCitation(id))
    .filter((citation): citation is Citation => citation !== null);

  if (refused) {
    if (citations.length > 0) {
      warnings.push("거부 응답에 붙은 인용을 제거했습니다.");
      citations = [];
    }
  }

  const grounded = !refused && citations.length > 0;
  if (!refused && citations.length === 0) {
    warnings.push("인용이 없어 근거를 확인하지 못했습니다.");
  }

  const nearMissDoc = refused ? retrieved[0] : undefined;
  const nearMiss = nearMissDoc ? toCitation(nearMissDoc.id) : null;

  const latencyMs = mode === "live" && !usedFallback ? Date.now() - startedAt : simulatedLatency(answer);

  answerCounter += 1;
  const id = `ans_${new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}_${String(answerCounter).padStart(4, "0")}`;

  return {
    id,
    question,
    answer,
    refused,
    grounded,
    citations,
    retrieved: retrieved as RetrievedDoc[],
    nearMiss,
    mode: usedFallback ? "mock" : mode,
    promptVersion: config.promptVersion,
    latencyMs,
    simulatedLatency: !(mode === "live" && !usedFallback),
    warnings,
  };
}
