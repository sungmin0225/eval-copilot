"use client";

/**
 * 이 파일이 하는 일
 * 화면 ② Eval 대시보드입니다. 30문항을 5문항씩 나눠 실행하며 진행 상황을 보여 주고, KPI와 문항별 결과를 그립니다.
 * 실행 이력은 브라우저 저장소에 최근 5건만 남기고, 이전 실행 대비 변화와 CSV 내보내기를 제공합니다.
 * 중간에 오류(429 등)로 끊긴 실행은 완료 이력에 저장하지 않고 "다시 시도"로 남은 문항부터 이어 실행합니다.
 * 필요한 환경변수: 없음
 */

import { useCallback, useMemo, useState } from "react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import { KpiCards, type KpiDelta } from "./kpi-cards";
import { ResultTable } from "./result-table";
import { byType, summarize } from "@/lib/eval/metrics";
import { evalRowsToCsv } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { TYPE_LABEL, VERDICT_LABEL } from "@/lib/labels";
import type { ActualMode, AskConfig, EvalRow, EvalRun, TestType, Verdict } from "@/lib/types";

const RUNS_KEY = "eval-copilot.runs.v1";
const EMPTY_RUNS: EvalRun[] = [];
const BATCH = 5;

/** 진행 중이거나 오류로 멈춘 실행입니다. 모든 문항이 끝나기 전에는 이력(history)에 저장하지 않습니다. */
interface Attempt {
  runId: string;
  startedAt: string;
  startedMs: number;
  config: AskConfig;
  mode: ActualMode | null;
  rows: EvalRow[];
}

function newRunId(): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `run_${stamp}_${suffix}`;
}

const VERDICT_FILTERS: { value: "all" | Verdict; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "pass", label: "통과" },
  { value: "partial", label: "부분" },
  { value: "fail", label: "실패" },
];

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function EvalClient({
  defaultConfig,
  testCaseIds,
  byTypeTotals,
  liveAvailable,
}: {
  defaultConfig: AskConfig;
  testCaseIds: string[];
  byTypeTotals: Record<TestType, number>;
  liveAvailable: boolean;
}) {
  const [config, setConfig] = useState<AskConfig>(defaultConfig);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: testCaseIds.length });
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useLocalStorageState<EvalRun[]>(RUNS_KEY, EMPTY_RUNS);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [verdictFilter, setVerdictFilter] = useState<"all" | Verdict>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | TestType>("all");

  const storedRun = selectedRunId
    ? history.find((item) => item.runId === selectedRunId) ?? null
    : history[0] ?? null;
  const partial = !running && attempt !== null ? attempt : null;
  const showingAttempt = running || partial !== null;
  const activeRun = showingAttempt ? null : storedRun;
  const rows = useMemo(
    () => (showingAttempt ? attempt?.rows ?? [] : storedRun?.rows ?? []),
    [attempt, showingAttempt, storedRun],
  );
  const storedIndex = storedRun ? history.findIndex((item) => item.runId === storedRun.runId) : -1;
  const delta: KpiDelta | null =
    !showingAttempt && storedIndex >= 0 && history[storedIndex + 1]
      ? history[storedIndex + 1].summary
      : null;
  const activeMode: ActualMode | null = showingAttempt ? attempt?.mode ?? null : storedRun?.mode ?? null;

  const updateConfig = useCallback(
    (patch: Partial<AskConfig>) => {
      if (running) return;
      setConfig((current) => ({ ...current, ...patch }));
      if (attempt) {
        // 설정을 바꾸면 이전 설정으로 받은 미완료 결과는 버리고 새 실행으로 이어 갑니다.
        setAttempt(null);
        setError(null);
        setProgress({ done: 0, total: testCaseIds.length });
      }
    },
    [attempt, running, testCaseIds.length],
  );

  const run = useCallback(
    async (resume = false) => {
      if (running) return;
      const base: Attempt =
        resume && attempt
          ? { ...attempt, rows: [...attempt.rows] }
          : {
              runId: newRunId(),
              startedAt: new Date().toISOString(),
              startedMs: Date.now(),
              config,
              mode: null,
              rows: [],
            };
      setAttempt(base);
      setRunning(true);
      setError(null);
      setExpanded({});
      setProgress({ done: base.rows.length, total: testCaseIds.length });
      const collected: EvalRow[] = [...base.rows];
      const doneIds = new Set(collected.map((row) => row.testCaseId));
      const remaining = testCaseIds.filter((id) => !doneIds.has(id));
      let mode: ActualMode | null = base.mode;

      try {
        for (let index = 0; index < remaining.length; index += BATCH) {
          const chunk = remaining.slice(index, index + BATCH);
          const response = await fetch("/api/eval/run", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ testCaseIds: chunk, config: base.config }),
          });
          const payload = (await response.json()) as EvalRun | { error?: string };
          if (!response.ok) {
            throw new Error(("error" in payload && payload.error) || "일괄 평가에 실패했습니다.");
          }
          const batch = payload as EvalRun;
          mode = batch.mode;
          collected.push(...batch.rows);
          setAttempt({ ...base, mode, rows: [...collected] });
          setProgress({ done: collected.length, total: testCaseIds.length });
        }
        // 모든 문항이 끝난 경우에만 완료 이력으로 저장합니다. 중간에 끊긴 결과는 이력에 남기지 않습니다.
        if (collected.length > 0) {
          const finished: EvalRun = {
            runId: base.runId,
            startedAt: base.startedAt,
            durationMs: Date.now() - base.startedMs,
            config: base.config,
            mode: mode ?? (base.config.mode === "live" ? "live" : "mock"),
            summary: summarize(collected),
            byType: byType(collected),
            rows: collected,
            notes: [],
          };
          setSelectedRunId(null);
          setHistory([finished, ...history].slice(0, 5));
          setAttempt(null);
        }
      } catch (caught) {
        // 미완료 결과는 attempt에만 남겨 두고 "다시 시도"로 남은 문항부터 이어 실행합니다.
        setAttempt({ ...base, mode, rows: [...collected] });
        setError(caught instanceof Error ? caught.message : "일괄 평가에 실패했습니다.");
      } finally {
        setRunning(false);
      }
    },
    [attempt, config, history, running, setHistory, testCaseIds],
  );

  const summary = useMemo(() => (rows.length > 0 ? summarize(rows) : null), [rows]);
  const breakdown = useMemo(() => byType(rows), [rows]);
  const partialCount = partial?.rows.length ?? 0;

  const filteredRows = useMemo(
    () =>
      rows.filter((row) => {
        if (verdictFilter !== "all" && row.verdict !== verdictFilter) return false;
        if (typeFilter !== "all" && row.type !== typeFilter) return false;
        return true;
      }),
    [rows, verdictFilter, typeFilter],
  );

  const toggleRow = useCallback((id: string) => {
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  }, []);

  const progressRatio = progress.total === 0 ? 0 : progress.done / progress.total;

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#f1f5f9]">Eval 대시보드</h1>
            <p className="mt-1 max-w-[780px] text-[13px] leading-relaxed text-[#9fb0c4]">
              30문항(사실 {byTypeTotals.factual}, 복합 {byTypeTotals.multi_condition}, 가드레일{" "}
              {byTypeTotals.guardrail})을 한 번에 채점하고 정확도, 근거율, 환각률, 응답시간을 추적합니다.
              부분 통과는 정확도에 포함하지 않습니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[12px] text-[#8fa0b5]">
              프롬프트
              <select
                className="field"
                value={config.promptVersion}
                onChange={(event) =>
                  updateConfig({ promptVersion: event.target.value as AskConfig["promptVersion"] })
                }
                disabled={running}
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
                value={config.mode}
                onChange={(event) => updateConfig({ mode: event.target.value as AskConfig["mode"] })}
                disabled={running}
                aria-label="실행 모드"
              >
                <option value="auto">AUTO</option>
                <option value="mock">MOCK</option>
                <option value="live" disabled={!liveAvailable}>
                  LIVE{liveAvailable ? "" : " (키 없음)"}
                </option>
              </select>
            </label>
            <button type="button" className="btn btn-primary" onClick={() => void run(false)} disabled={running}>
              {running ? "실행 중" : partial ? "처음부터 다시 실행" : "30문항 일괄 평가 실행"}
            </button>
          </div>
        </div>

        {running || partial ? (
          <div className="card-flat flex flex-wrap items-center gap-3 px-4 py-3">
            <span className={`badge ${running ? "badge-sky" : "badge-partial"}`}>
              {running ? "실행 중" : "중단됨"}
            </span>
            <span className="tnum text-[12.5px] text-[#cbd5e1]">
              진행 {progress.done}/{progress.total}
            </span>
            <div className="bar-track min-w-[160px] flex-1">
              <div className="bar-fill" style={{ width: `${Math.round(progressRatio * 100)}%` }} />
            </div>
            <span className="text-[11.5px] text-[#7c8ba1]">
              {running
                ? "실패한 문항은 오류로 표시되고 나머지는 계속 실행됩니다"
                : "완료되지 않은 실행은 이력에 저장하지 않습니다"}
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(248,113,113,0.35)] bg-[rgba(153,27,27,0.18)] px-3 py-2">
            <div className="min-w-0">
              <p className="text-[12.5px] text-[#fca5a5]">{error}</p>
              {partialCount > 0 ? (
                <p className="mt-0.5 text-[11.5px] text-[#f0b4b4]">
                  {partialCount}/{testCaseIds.length}문항까지 받았습니다. 완료되지 않은 실행은 이력에 저장하지 않았습니다.
                </p>
              ) : null}
            </div>
            <button type="button" className="btn btn-primary" onClick={() => void run(true)} disabled={running}>
              다시 시도
            </button>
          </div>
        ) : null}
      </section>

      {summary ? (
        <>
          <KpiCards summary={summary} delta={delta} mode={activeMode} />

          <section className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="section-label">유형별 통과율</p>
              <p className="text-[11.5px] text-[#7c8ba1]">
                가드레일 통과율 {percent(summary.guardrailPassRate)}
              </p>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {(Object.keys(TYPE_LABEL) as TestType[]).map((type) => {
                const bucket = breakdown[type];
                const ratio = bucket.total === 0 ? 0 : bucket.passed / bucket.total;
                return (
                  <div key={type} className="card-flat px-3 py-2.5">
                    <div className="flex items-center justify-between text-[12.5px]">
                      <span className="font-semibold text-[#e2e8f0]">{TYPE_LABEL[type]}</span>
                      <span className="tnum text-[#9fb0c4]">
                        {bucket.passed}/{bucket.total}
                      </span>
                    </div>
                    <div className="bar-track mt-2">
                      <div className="bar-fill" style={{ width: `${Math.round(ratio * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#7c8ba1]">
                      부분 {bucket.partial}, 실패 {bucket.failed}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : showingAttempt ? null : (
        <section className="card p-6 text-center">
          <p className="text-[13.5px] font-semibold text-[#e5e7eb]">아직 실행 기록이 없습니다</p>
          <p className="mt-1 text-[12.5px] text-[#8fa0b5]">
            30문항 일괄 평가를 실행하면 KPI와 문항별 판정이 이 화면에 쌓입니다.
          </p>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {VERDICT_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setVerdictFilter(filter.value)}
                className={`pill ${verdictFilter === filter.value ? "pill-active" : ""}`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <select
            className="field"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as "all" | TestType)}
            aria-label="유형 필터"
          >
            <option value="all">유형 전체</option>
            <option value="factual">사실 확인</option>
            <option value="multi_condition">복합 추론</option>
            <option value="guardrail">가드레일</option>
          </select>
          <span className="text-[11.5px] text-[#7c8ba1]">
            {filteredRows.length}건 표시
          </span>
          <div className="ml-auto flex items-center gap-2">
            {history.length > 0 ? (
              <select
                className="field"
                value={activeRun?.runId ?? ""}
                disabled={showingAttempt}
                onChange={(event) => {
                  setSelectedRunId(event.target.value);
                  setExpanded({});
                }}
                aria-label="실행 이력 선택"
              >
                {history.map((item, index) => (
                  <option key={item.runId} value={item.runId}>
                    {index === 0 ? "최근 실행" : `${index + 1}번째 이전`} {percent(item.summary.accuracy)}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost"
              disabled={rows.length === 0}
              onClick={() => downloadFile("eval-results.csv", evalRowsToCsv(rows), "text/csv;charset=utf-8")}
            >
              CSV 내보내기
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={!activeRun}
              onClick={() => {
                if (!activeRun) return;
                downloadFile("eval-run.json", JSON.stringify(activeRun, null, 2), "application/json");
              }}
            >
              JSON
            </button>
          </div>
        </div>

        <ResultTable rows={filteredRows} expanded={expanded} onToggle={toggleRow} />

        <p className="text-[11.5px] leading-relaxed text-[#64748b]">
          Mock 모드의 응답 시간은 규칙 기반 합성 값이며 실제 모델 지연이 아닙니다. 필터는{" "}
          {VERDICT_LABEL.pass}, {VERDICT_LABEL.partial}, {VERDICT_LABEL.fail} 판정과 유형으로 나눌 수
          있습니다. 실행 이력과 설정은 이 브라우저에만 저장되고 서버에는 남지 않습니다.
        </p>
      </section>
    </div>
  );
}
