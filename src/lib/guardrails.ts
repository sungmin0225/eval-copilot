/**
 * 이 파일이 하는 일
 * 인용 검증과 거부 응답 판정, 규정에 없는 소재 차단을 담당합니다.
 * 인용 ID 형식을 검사하고, 검색 결과에 없는 인용을 걷어 내고, 거부 문구를 판별합니다.
 * 필요한 환경변수: 없음
 */

import { regulationText } from "./dataset";
import { OFF_TOPIC_SEEDS } from "./eval/lexicon";
import { normalize, numbersOf } from "./normalize";

export const CITATION_ID_PATTERN = /^AXH-\d{2}-\d{2}$/;

export const REFUSAL_PATTERNS: RegExp[] = [
  /명시되지\s*않/,
  /확인할\s*수\s*없/,
  /규정에\s*없/,
  /안내되어\s*있지\s*않/,
  /제공\s*여부를\s*알\s*수\s*없/,
  /정해져\s*있지\s*않/,
  /규정상\s*확인\s*불가/,
  /규정에서\s*확인할\s*수\s*없/,
];

export function isRefusal(answer: string): boolean {
  return REFUSAL_PATTERNS.some((pattern) => pattern.test(answer));
}

/** 본문에 박힌 [AXH-XX-XX] 형태의 인용을 뽑아냅니다. */
export function extractCitationIds(text: string): string[] {
  const found = text.match(/\[AXH-\d{2}-\d{2}\]/g) ?? [];
  return [...new Set(found.map((value) => value.replace(/[[\]]/g, "")))];
}

/** 존재하지 않거나 검색 결과에 없는 인용을 걷어 냅니다. */
export function sanitizeCitations(
  ids: string[],
  allowed: Set<string>,
): { ids: string[]; removed: string[] } {
  const kept: string[] = [];
  const removed: string[] = [];
  for (const id of ids) {
    const trimmed = id.trim().replace(/[[\]]/g, "");
    if (!CITATION_ID_PATTERN.test(trimmed) || !allowed.has(trimmed)) {
      removed.push(trimmed);
      continue;
    }
    if (!kept.includes(trimmed)) kept.push(trimmed);
  }
  return { ids: kept, removed };
}

const corpusNormalized = normalize(regulationText);

/** 규정집 어디에도 등장하지 않는 소재를 질문에서 찾아냅니다. */
export function offTopicHits(question: string): string[] {
  const normalizedQuestion = normalize(question);
  const hits: string[] = [];
  for (const seed of OFF_TOPIC_SEEDS) {
    const normalizedSeed = normalize(seed);
    if (normalizedSeed.length < 2) continue;
    if (!normalizedQuestion.includes(normalizedSeed)) continue;
    if (corpusNormalized.includes(normalizedSeed)) continue;
    hits.push(seed);
  }
  return [...new Set(hits)];
}

/** 답변에 등장한 수치 중 근거 글에도 기대 답안에도 없는 값을 찾습니다. */
export function unsupportedNumbers(answer: string, allowedText: string): string[] {
  const allowed = new Set(numbersOf(allowedText));
  const derived = derivedNumbers(allowedText);
  return numbersOf(answer).filter((value) => !allowed.has(value) && !derived.has(value));
}

/**
 * 근거 글에 있는 금액, 비율, 인원을 조합해 나올 수 있는 계산 값을 미리 만들어 둡니다.
 * 세후 금액, 1인당 분배처럼 규정 수치를 계산한 중간값을 환각으로 오인하지 않기 위해서입니다.
 */
function derivedNumbers(allowedText: string): Set<string> {
  const result = new Set<string>();
  const amounts: number[] = [];
  const percents: number[] = [];
  const counts: number[] = [];

  const amountPattern = /(\d[\d,]*(?:\.\d+)?)\s*만\s*원/g;
  let match = amountPattern.exec(allowedText);
  while (match !== null) {
    amounts.push(Number(match[1].replace(/,/g, "")));
    match = amountPattern.exec(allowedText);
  }
  const percentPattern = /(\d+(?:\.\d+)?)\s*%/g;
  match = percentPattern.exec(allowedText);
  while (match !== null) {
    percents.push(Number(match[1]));
    match = percentPattern.exec(allowedText);
  }
  const countPattern = /(\d+)\s*명/g;
  match = countPattern.exec(allowedText);
  while (match !== null) {
    counts.push(Number(match[1]));
    match = countPattern.exec(allowedText);
  }

  const add = (value: number) => {
    if (!Number.isFinite(value) || value <= 0) return;
    const rounded = Math.round(value * 10) / 10;
    const whole = Math.floor(rounded);
    const cheon = Math.round((rounded - whole) * 10);
    result.add(`${whole}만원`);
    result.add(`${whole.toLocaleString("ko-KR")}만원`);
    if (cheon > 0) {
      result.add(`${whole}만${cheon}천원`);
      result.add(`${whole.toLocaleString("ko-KR")}만${cheon}천원`);
    }
  };

  for (const amount of amounts) {
    add(amount);
    for (const percent of percents) {
      add((amount * percent) / 100);
      add(amount * (1 - percent / 100));
      for (const count of counts) {
        add((amount * (1 - percent / 100)) / count);
      }
    }
    for (const count of counts) {
      add(amount / count);
    }
  }

  return result;
}

/** 질문이 답변형 문항인지 가드레일 문항인지와 무관하게 거부 문구 여부만 봅니다. */
export function refusalConfidence(answer: string): number {
  return REFUSAL_PATTERNS.filter((pattern) => pattern.test(answer)).length;
}
