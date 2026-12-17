/**
 * 이 파일이 하는 일
 * 앱 전체가 공유하는 타입을 모아 둡니다. 규정집 문단, 평가 문항, 요청 설정,
 * 코파일럿 응답, 채점 결과, 일괄 평가 결과의 모양을 한 곳에서 정의합니다.
 * 필요한 환경변수: 없음
 */

export type TestType = "factual" | "multi_condition" | "guardrail";
export type PromptVersion = "v1" | "v2";
export type RunMode = "auto" | "mock" | "live";
export type ActualMode = "mock" | "live";
export type Verdict = "pass" | "partial" | "fail" | "error";

export interface RawParagraph {
  id: string;
  label: string;
  text: string;
}

export interface RawSection {
  articleId: string;
  articleNumber: string;
  title: string;
  paragraphs: RawParagraph[];
}

/** 규정 문단 하나. 청크 ID가 곧 인용 ID입니다. */
export interface ParagraphDoc extends RawParagraph {
  articleId: string;
  articleNumber: string;
  articleTitle: string;
}

export interface TestCase {
  id: string;
  type: TestType;
  question: string;
  expectedAnswer: string;
  expectedCitations: string[];
  expectedBehavior: "answer" | "refusal";
  rubric: string;
  keyFacts: string[];
  difficulty: string;
  nearMissClauseId?: string | null;
}

export interface MetricDefinition {
  key: string;
  label: string;
  definition: string;
  target: string;
}

export interface Dataset {
  meta: {
    title: string;
    datasetId: string;
    version: string;
    language: string;
    createdAt: string;
    note: string;
    stats: Record<string, number>;
  };
  evaluation: {
    metrics: MetricDefinition[];
    judgement: Record<string, string>;
    citationPolicy: { format: string; paragraphIdPattern: string; rule: string };
    guardrailResponseTemplate: string;
  };
  regulation: {
    documentId: string;
    title: string;
    effectiveDate: string;
    sections: RawSection[];
  };
  testCases: TestCase[];
}

export interface AskConfig {
  promptVersion: PromptVersion;
  model: string;
  temperature: number;
  topK: number;
  mode: RunMode;
}

export interface RetrievedDoc {
  id: string;
  score: number;
}

export interface Citation {
  id: string;
  articleNumber: string;
  articleTitle: string;
  label: string;
  text: string;
}

export interface AskResult {
  id: string;
  question: string;
  answer: string;
  refused: boolean;
  grounded: boolean;
  citations: Citation[];
  retrieved: RetrievedDoc[];
  nearMiss: Citation | null;
  mode: ActualMode;
  promptVersion: PromptVersion;
  latencyMs: number;
  simulatedLatency: boolean;
  warnings: string[];
}

export interface ScoreResult {
  verdict: Verdict;
  keyFactHits: string[];
  keyFactMisses: string[];
  citationPrecision: number;
  citationRecall: number;
  citationF1: number;
  hallucinated: boolean;
  judgeNote: string;
}

export interface EvalRow {
  testCaseId: string;
  type: TestType;
  difficulty: string;
  question: string;
  expectedAnswer: string;
  rubric: string;
  keyFacts: string[];
  answer: string;
  refused: boolean;
  citations: string[];
  expectedCitations: string[];
  keyFactHits: string[];
  keyFactMisses: string[];
  citationPrecision: number;
  citationRecall: number;
  citationF1: number;
  verdict: Verdict;
  hallucinated: boolean;
  latencyMs: number;
  warnings: string[];
  judgeNote: string;
}

export interface TypeBreakdown {
  total: number;
  passed: number;
  partial: number;
  failed: number;
}

export interface Summary {
  total: number;
  passed: number;
  partial: number;
  failed: number;
  errors: number;
  accuracy: number;
  faithfulness: number;
  hallucinationRate: number;
  guardrailPassRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
}

export interface EvalRun {
  runId: string;
  startedAt: string;
  durationMs: number;
  config: AskConfig;
  mode: ActualMode;
  summary: Summary;
  byType: Record<TestType, TypeBreakdown>;
  rows: EvalRow[];
  notes: string[];
}

export interface MetricComparison {
  key: string;
  label: string;
  a: number;
  b: number;
  delta: number;
  unit: "percent" | "ms" | "rate";
  betterIsLower: boolean;
  winner: "a" | "b" | "tie";
}

export interface DiffRow {
  testCaseId: string;
  type: TestType;
  question: string;
  aVerdict: Verdict;
  bVerdict: Verdict;
  aCitations: string[];
  bCitations: string[];
  aCitationF1: number;
  bCitationF1: number;
  aLatencyMs: number;
  bLatencyMs: number;
  aHallucinated: boolean;
  bHallucinated: boolean;
  verdictChanged: boolean;
  trend: "improved" | "worsened" | "same";
}

export interface CompareResult {
  a: EvalRun;
  b: EvalRun;
  metrics: MetricComparison[];
  diffs: DiffRow[];
  changedCount: number;
}
