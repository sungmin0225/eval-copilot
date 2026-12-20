/**
 * 이 파일이 하는 일
 * 모델 ID, 검색 임계값, 요청 한도처럼 조정이 필요한 값을 한 곳에서 관리합니다.
 * 서버 환경변수는 이 파일과 서버 코드에서만 읽습니다. 브라우저로 키를 내보내지 않습니다.
 * 필요한 환경변수: GEMINI_API_KEY(선택), GEMINI_MODEL(선택), GEMINI_MODEL_LITE(선택), GEMINI_EMBED_MODEL(선택)
 */

import type { AskConfig, PromptVersion, RunMode } from "./types";

export const MODELS = {
  flash: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  lite: process.env.GEMINI_MODEL_LITE || "gemini-3.1-flash-lite",
  embed: process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001",
} as const;

/** A/B 실험실의 모델 선택지입니다. 선택지 이름은 실제로 호출되는 모델 ID와 같습니다. */
export const MODEL_OPTIONS: { value: string; label: string }[] = Array.from(
  new Map(
    [
      { value: MODELS.flash, label: MODELS.flash },
      { value: MODELS.lite, label: MODELS.lite },
    ].map((option) => [option.value, option]),
  ).values(),
);

export const PROMPT_OPTIONS: { value: PromptVersion; label: string }[] = [
  { value: "v1", label: "v1 간결 지시" },
  { value: "v2", label: "v2 근거 강제" },
];

export const TEMPERATURE_OPTIONS = [0, 0.2, 0.7];
export const TOPK_OPTIONS = [2, 4, 6, 8];

export const DEFAULT_CONFIG: AskConfig = {
  promptVersion: "v2",
  model: MODELS.flash,
  temperature: 0,
  topK: 4,
  mode: "auto",
};

export const RETRIEVAL = {
  /** 어휘 검색 점수가 이 값보다 낮으면 근거 부족으로 보고 거부합니다. */
  mockThreshold: 0.12,
  /** 임베딩 코사인 유사도 임계값입니다. Live 모드에서만 씁니다. */
  liveThreshold: 0.62,
  /** 1위 점수 대비 이 비율 이상이면 보조 근거로 함께 인용합니다. */
  secondaryRatio: 0.8,
  /** 한 답변에 인용하는 문단 수 상한입니다. */
  maxCitations: 3,
  /** 어휘 검색에서 키워드가 정확히 겹칠 때 더하는 보정값입니다. */
  keywordBonus: 0.05,
} as const;

export const LIMITS = {
  maxQuestionLength: 300,
  maxAnswerLength: 1200,
  // 한도는 라우트별 버킷(코파일럿/평가/비교)에 따로 적용됩니다. 30문항 평가는 5문항씩 6번 호출하므로
  // 코파일럿 질문 몇 번 뒤에 평가를 이어 실행해도 끊기지 않도록 여유를 둡니다.
  requestsPerMinute: 45,
  maxTestCasesPerRequest: 30,
  concurrency: 2,
  historyLimit: 5,
} as const;

export const GUARDRAIL_ANSWER =
  "규정상 명시되지 않아 확인할 수 없습니다. 운영사무국(axh2026@example.org)으로 문의해 주세요.";

export const CONTACT_PARAGRAPH_ID = "AXH-12-01";
export const FALLBACK_PARAGRAPH_ID = "AXH-12-02";

/** 서버에 Gemini 키가 있는지 확인합니다. 이 함수는 서버 코드에서만 호출합니다. */
export function hasGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return typeof key === "string" && key.trim().length > 0;
}

/** 요청한 모드와 키 존재 여부로 실제 실행 모드를 정합니다. */
export function resolveMode(requested: RunMode): "mock" | "live" {
  if (requested === "mock") return "mock";
  if (requested === "live") return hasGeminiKey() ? "live" : "mock";
  return hasGeminiKey() ? "live" : "mock";
}

/** 외부에서 들어온 설정을 허용 범위 안으로 정리합니다. */
export function sanitizeConfig(input: unknown): AskConfig {
  const raw = (input ?? {}) as Partial<AskConfig>;
  const promptVersion: PromptVersion = raw.promptVersion === "v1" ? "v1" : "v2";
  const mode: RunMode = raw.mode === "mock" || raw.mode === "live" ? raw.mode : "auto";
  const model = typeof raw.model === "string" && raw.model.trim() ? raw.model.trim() : DEFAULT_CONFIG.model;
  const temperature = typeof raw.temperature === "number" && Number.isFinite(raw.temperature)
    ? Math.min(1, Math.max(0, raw.temperature))
    : DEFAULT_CONFIG.temperature;
  const topK = typeof raw.topK === "number" && Number.isFinite(raw.topK)
    ? Math.min(8, Math.max(1, Math.round(raw.topK)))
    : DEFAULT_CONFIG.topK;
  return { promptVersion, model, temperature, topK, mode };
}

export const MODE_LABEL: Record<"mock" | "live", string> = {
  mock: "MOCK MODE",
  live: "GEMINI LIVE",
};

export const SAMPLE_QUESTIONS = [
  { id: "Q13", label: "복합 계산", kind: "multi" },
  { id: "Q09", label: "사실 확인", kind: "fact" },
  { id: "Q16", label: "복합 계산", kind: "multi" },
  { id: "Q23", label: "규정에 없음", kind: "guard" },
] as const;
