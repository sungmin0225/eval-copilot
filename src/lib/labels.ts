/**
 * 이 파일이 하는 일
 * 화면에 쓰는 짧은 한국어 라벨을 모아 둡니다. 데이터셋 JSON을 브라우저로 끌고 오지 않도록 따로 둡니다.
 * 필요한 환경변수: 없음
 */

import type { TestType, Verdict } from "./types";

export const TYPE_LABEL: Record<TestType, string> = {
  factual: "사실 확인",
  multi_condition: "복합 추론",
  guardrail: "가드레일",
};

export const TYPE_SHORT: Record<TestType, string> = {
  factual: "사실",
  multi_condition: "복합",
  guardrail: "가드",
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  pass: "통과",
  partial: "부분",
  fail: "실패",
  error: "오류",
};

export const VERDICT_CLASS: Record<Verdict, string> = {
  pass: "badge-pass",
  partial: "badge-partial",
  fail: "badge-fail",
  error: "badge-muted",
};

export const DIFFICULTY_LABEL: Record<string, string> = {
  easy: "쉬움",
  medium: "보통",
  hard: "어려움",
};

export const PROMPT_LABEL: Record<string, string> = {
  v1: "v1 간결 지시",
  v2: "v2 근거 강제",
};
