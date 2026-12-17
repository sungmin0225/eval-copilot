/**
 * 이 파일이 하는 일
 * 검색 방식을 하나의 인터페이스로 묶습니다. Live 모드에서는 임베딩 검색을 쓰고,
 * 키가 없거나 호출이 실패하면 어휘 검색으로 되돌리며 그 사실을 경고로 남깁니다.
 * 필요한 환경변수: 없음 (Live 검색을 쓸 때만 GEMINI_API_KEY)
 */

import { lexicalSearch } from "./retriever.mock";
import { semanticSearch } from "./retriever.live";
import type { ActualMode, RetrievedDoc } from "./types";

export interface RetrievalResult {
  retrieved: RetrievedDoc[];
  mode: ActualMode;
  warnings: string[];
}

export async function retrieve(
  question: string,
  topK: number,
  requestedMode: ActualMode,
): Promise<RetrievalResult> {
  if (requestedMode === "live") {
    try {
      const retrieved = await semanticSearch(question, topK);
      if (retrieved.length > 0) return { retrieved, mode: "live", warnings: [] };
      return {
        retrieved: lexicalSearch(question, topK),
        mode: "mock",
        warnings: ["임베딩 검색 결과가 비어 어휘 검색으로 대체했습니다."],
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "임베딩 호출 실패";
      return {
        retrieved: lexicalSearch(question, topK),
        mode: "mock",
        warnings: [`임베딩 검색을 쓰지 못해 어휘 검색으로 대체했습니다. (${reason})`],
      };
    }
  }
  return { retrieved: lexicalSearch(question, topK), mode: "mock", warnings: [] };
}
