"use client";

/**
 * 이 파일이 하는 일
 * 화면 ① 근거 기반 FAQ 코파일럿입니다. 질문을 받아 서버에 묻고, 답변 카드와 규정 원문 패널을 함께 보여 줍니다.
 * 예시 질문 칩으로 사실 확인, 복합 계산, 규정에 없는 질문 세 가지 상태를 바로 확인할 수 있습니다.
 * 질문과 설정은 브라우저에만 남기고 서버에는 저장하지 않습니다.
 * 필요한 환경변수: 없음
 */

import { useCallback, useMemo, useState } from "react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import { AnswerCard } from "./answer-card";
import { SourcePanel, type ArticleGroup } from "./source-panel";
import type { AskConfig, AskResult, PromptVersion, RunMode } from "@/lib/types";

export interface SampleQuestion {
  id: string;
  label: string;
  question: string;
  kind: "fact" | "multi" | "guard";
}

const RECENT_KEY = "eval-copilot.recent-questions.v1";
const MAX_QUESTION = 300;
const EMPTY_RECENT: string[] = [];

export function CopilotClient({
  samples,
  articles,
  defaultConfig,
  documentTitle,
  effectiveDate,
  liveAvailable,
}: {
  samples: SampleQuestion[];
  articles: ArticleGroup[];
  defaultConfig: AskConfig;
  documentTitle: string;
  effectiveDate: string;
  liveAvailable: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [promptVersion, setPromptVersion] = useState<PromptVersion>(defaultConfig.promptVersion);
  const [mode, setMode] = useState<RunMode>("auto");
  const [result, setResult] = useState<AskResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [flashToken, setFlashToken] = useState(0);
  const [recent, setRecent] = useLocalStorageState<string[]>(RECENT_KEY, EMPTY_RECENT);

  const citedIds = useMemo(
    () => (result ? result.citations.map((citation) => citation.id) : []),
    [result],
  );

  const ask = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setError("질문을 입력해 주세요.");
        return;
      }
      if (trimmed.length > MAX_QUESTION) {
        setError(`질문은 ${MAX_QUESTION}자까지 가능합니다.`);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("/api/copilot/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: trimmed,
            config: { ...defaultConfig, promptVersion, mode },
          }),
        });
        const payload = (await response.json()) as AskResult | { error?: string };
        if (!response.ok) {
          throw new Error(("error" in payload && payload.error) || "답변을 받지 못했습니다.");
        }
        setResult(payload as AskResult);
        const next = [trimmed, ...recent.filter((item) => item !== trimmed)].slice(0, 5);
        setRecent(next);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "답변을 받지 못했습니다.");
      } finally {
        setLoading(false);
      }
    },
    [defaultConfig, mode, promptVersion, recent, setRecent],
  );

  const focusCitation = useCallback((id: string) => {
    setFlashId(id);
    setFlashToken((token) => token + 1);
    const target = document.getElementById(`source-${id}`);
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#f1f5f9]">근거 기반 FAQ 코파일럿</h1>
            <p className="mt-1 max-w-[760px] text-[13px] leading-relaxed text-[#9fb0c4]">
              규정 {articles.reduce((total, group) => total + group.paragraphs.length, 0)}개 항에서 근거를 찾아
              인용이 붙은 답변을 만듭니다. 규정에 없는 질문은 답을 만들지 않고 거부하며, 인용을 누르면 원문
              문단으로 이동합니다.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-[12px] text-[#8fa0b5]">
              프롬프트
              <select
                className="field"
                value={promptVersion}
                onChange={(event) => setPromptVersion(event.target.value as PromptVersion)}
                aria-label="프롬프트 버전"
              >
                <option value="v2">v2 근거 강제</option>
                <option value="v1">v1 간결 지시</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-[12px] text-[#8fa0b5]">
              모드
              <select
                className="field"
                value={mode}
                onChange={(event) => setMode(event.target.value as RunMode)}
                aria-label="실행 모드"
              >
                <option value="auto">AUTO</option>
                <option value="mock">MOCK</option>
                <option value="live" disabled={!liveAvailable}>
                  LIVE{liveAvailable ? "" : " (키 없음)"}
                </option>
              </select>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11.5px] text-[#7c8ba1]">예시 질문</span>
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="pill"
              onClick={() => {
                setQuestion(sample.question);
                void ask(sample.question);
              }}
            >
              <span className="mono text-[10.5px] text-[#64748b]">{sample.id}</span>
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="space-y-4">
          <section className="card p-4">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void ask(question);
              }}
            >
              <div className="flex items-start gap-2">
                <textarea
                  value={question}
                  onChange={(event) => setQuestion(event.target.value.slice(0, MAX_QUESTION))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      void ask(question);
                    }
                  }}
                  rows={2}
                  placeholder="예: 대상을 받으면 세금을 떼고 실제로 받는 금액은 얼마인가요?"
                  className="min-h-[54px] w-full resize-y rounded-lg border border-[rgba(148,163,184,0.22)] bg-[rgba(9,13,20,0.7)] px-3 py-2.5 text-[14px] leading-relaxed text-[#e5e7eb] placeholder:text-[#5b6b80]"
                  aria-label="규정 질문 입력"
                />
                <button type="submit" className="btn btn-primary h-[54px] px-5" disabled={loading}>
                  {loading ? "검색 중" : "질문하기"}
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#64748b]">
                <span>Enter 전송, Shift+Enter 줄바꿈</span>
                <span className="tnum">
                  {question.length}/{MAX_QUESTION}
                </span>
              </div>
            </form>
            {error ? (
              <p className="mt-2 rounded-lg border border-[rgba(248,113,113,0.35)] bg-[rgba(153,27,27,0.18)] px-3 py-2 text-[12.5px] text-[#fca5a5]">
                {error}
              </p>
            ) : null}
          </section>

          {loading ? <LoadingCard /> : null}

          {!loading && result ? (
            <AnswerCard
              result={result}
              onCitation={focusCitation}
              nearMissParagraph={result.nearMiss}
            />
          ) : null}

          {!loading && !result ? <EmptyState /> : null}

          {recent.length > 0 ? (
            <section className="card-flat px-4 py-3">
              <p className="section-label">최근 질문</p>
              <ul className="mt-1.5 space-y-1">
                {recent.map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      className="flex min-h-[44px] w-full items-center rounded-md px-2 py-2 text-left text-[12.5px] text-[#9fb0c4] hover:bg-[rgba(56,189,248,0.06)] hover:text-[#7dd3fc] sm:min-h-0 sm:px-0 sm:py-0 sm:hover:bg-transparent"
                      onClick={() => {
                        setQuestion(item);
                        void ask(item);
                      }}
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="min-w-0">
          <SourcePanel
            articles={articles}
            citedIds={citedIds}
            flashId={flashId}
            flashToken={flashToken}
            documentTitle={documentTitle}
            effectiveDate={effectiveDate}
          />
        </div>
      </div>
    </div>
  );
}

function LoadingCard() {
  return (
    <section className="card fade-in p-5">
      <div className="flex items-center gap-2">
        <span className="badge badge-sky">답변 생성 중</span>
        <span className="text-[12.5px] text-[#8fa0b5]">규정 검색, 근거 판정, 인용 검증 순서로 진행합니다</span>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-[92%] animate-pulse rounded bg-[rgba(148,163,184,0.16)]" />
        <div className="h-3 w-[78%] animate-pulse rounded bg-[rgba(148,163,184,0.12)]" />
        <div className="h-3 w-[60%] animate-pulse rounded bg-[rgba(148,163,184,0.1)]" />
      </div>
    </section>
  );
}

function EmptyState() {
  return (
    <section className="card p-5">
      <p className="text-[13.5px] font-semibold text-[#e5e7eb]">무엇이든 물어보세요</p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-[#8fa0b5]">
        예시 질문을 누르면 세 가지 상태를 바로 볼 수 있습니다.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          { title: "근거 답변", body: "규정 문단을 찾아 인용과 함께 답합니다.", tone: "badge-sky" },
          { title: "복합 계산", body: "금액과 점수를 규정 수치로 계산합니다.", tone: "badge-muted" },
          { title: "규정상 확인 불가", body: "규정에 없으면 답을 만들지 않습니다.", tone: "badge-partial" },
        ].map((item) => (
          <div key={item.title} className="card-flat p-3">
            <span className={`badge ${item.tone}`}>{item.title}</span>
            <p className="mt-2 text-[12px] leading-relaxed text-[#8fa0b5]">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
