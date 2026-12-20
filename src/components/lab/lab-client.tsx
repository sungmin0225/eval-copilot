"use client";

/**
 * 이 파일이 하는 일
 * 화면 ③ 프롬프트 및 모델 A/B 실험실입니다. 두 설정으로 같은 30문항을 실행해 지표별 승자와 문항별 차이를 보여 줍니다.
 * 판정이 바뀐 문항만 보기, 결과 CSV 내보내기, 최근 실험 이력을 제공합니다.
 * 필요한 환경변수: 없음
 */

import { useCallback, useMemo, useState } from "react";
import { useLocalStorageState } from "@/lib/use-local-storage";
import { ConfigCard, type ModelOption } from "./config-card";
import { VerdictBadge } from "@/components/verdict-badge";
import { diffRowsToCsv } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { TYPE_LABEL } from "@/lib/labels";
import type { AskConfig, CompareResult, MetricComparison } from "@/lib/types";

const EXPERIMENTS_KEY = "eval-copilot.experiments.v1";
const EMPTY_EXPERIMENTS: ExperimentHistoryItem[] = [];

interface ExperimentHistoryItem {
  id: string;
  at: string;
  aLabel: string;
  bLabel: string;
  aAccuracy: number;
  bAccuracy: number;
  changedCount: number;
}

function defaultConfig(promptVersion: "v1" | "v2", model: string, temperature: number, topK: number): AskConfig {
  return { promptVersion, model, temperature, topK, mode: "auto" };
}

function metricCell(metric: MetricComparison) {
  const value = metric.unit === "ms" ? `${Math.round(metric.a)}ms` : `${(metric.a * 100).toFixed(1)}%`;
  const valueB = metric.unit === "ms" ? `${Math.round(metric.b)}ms` : `${(metric.b * 100).toFixed(1)}%`;
  const delta = metric.unit === "ms"
    ? `${metric.delta > 0 ? "+" : ""}${Math.round(metric.delta)}ms`
    : `${metric.delta > 0 ? "+" : ""}${metric.delta.toFixed(1)}%p`;
  return { a: value, b: valueB, delta };
}

export function LabClient({
  liveAvailable,
  modelOptions,
}: {
  liveAvailable: boolean;
  modelOptions: ModelOption[];
}) {
  const primaryModel = modelOptions[0]?.value ?? "";
  const [configA, setConfigA] = useState<AskConfig>(() => defaultConfig("v1", primaryModel, 0, 4));
  const [configB, setConfigB] = useState<AskConfig>(() => defaultConfig("v2", primaryModel, 0.2, 6));
  const [result, setResult] = useState<CompareResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changedOnly, setChangedOnly] = useState(false);
  const [history, setHistory] = useLocalStorageState<ExperimentHistoryItem[]>(
    EXPERIMENTS_KEY,
    EMPTY_EXPERIMENTS,
  );

  const run = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const response = await fetch("/api/experiments/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ a: configA, b: configB }),
      });
      const payload = (await response.json()) as CompareResult | { error?: string };
      if (!response.ok) {
        throw new Error(("error" in payload && payload.error) || "비교 실행에 실패했습니다.");
      }
      const comparison = payload as CompareResult;
      setResult(comparison);
      const item: ExperimentHistoryItem = {
        id: comparison.a.runId,
        at: new Date().toISOString(),
        aLabel: configA.promptVersion.toUpperCase(),
        bLabel: configB.promptVersion.toUpperCase(),
        aAccuracy: comparison.a.summary.accuracy,
        bAccuracy: comparison.b.summary.accuracy,
        changedCount: comparison.changedCount,
      };
      setHistory([item, ...history].slice(0, 5));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "비교 실행에 실패했습니다.");
    } finally {
      setRunning(false);
    }
  }, [configA, configB, history, setHistory]);

  const diffs = useMemo(() => {
    if (!result) return [];
    return changedOnly ? result.diffs.filter((diff) => diff.trend !== "same") : result.diffs;
  }, [changedOnly, result]);

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h1 className="text-[22px] font-bold tracking-tight text-[#f1f5f9]">프롬프트 및 모델 A/B 실험실</h1>
        <p className="max-w-[820px] text-[13px] leading-relaxed text-[#9fb0c4]">
          같은 30문항을 두 설정으로 실행해 어떤 변경이 어떤 지표를 얼마나 올렸는지 비교합니다. 실험 가설은
          &quot;v2는 근거 강제와 거부 규칙을 명시해 가드레일 통과율과 근거율을 올리지만, 답변이 길어져 평균
          응답시간이 소폭 늘어난다&quot;입니다.
        </p>
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <ConfigCard
          title="실험 A (기준선)"
          tone="a"
          config={configA}
          modelOptions={modelOptions}
          onChange={setConfigA}
          disabled={running}
        />
        <ConfigCard
          title="실험 B (가설)"
          tone="b"
          config={configB}
          modelOptions={modelOptions}
          onChange={setConfigB}
          disabled={running}
        />
      </div>

      <section className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => void run()} disabled={running}>
          {running ? "비교 실행 중" : "A/B 30문항 비교 실행"}
        </button>
        <span className="badge badge-muted">문항당 2회, 총 60회 실행</span>
        {!liveAvailable ? (
          <span className="text-[11.5px] text-[#7c8ba1]">
            Mock 모드에서는 프롬프트 버전 차이만 반영됩니다
          </span>
        ) : null}
        <button
          type="button"
          className="btn btn-ghost ml-auto"
          disabled={!result}
          onClick={() => {
            if (!result) return;
            downloadFile("ab-diff.csv", diffRowsToCsv(result.diffs), "text/csv;charset=utf-8");
          }}
        >
          결과 CSV 내보내기
        </button>
      </section>

      {error ? (
        <p className="rounded-lg border border-[rgba(248,113,113,0.35)] bg-[rgba(153,27,27,0.18)] px-3 py-2 text-[12.5px] text-[#fca5a5]">
          {error}
        </p>
      ) : null}

      {result ? (
        <>
          <section className="card overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(148,163,184,0.14)] px-4 py-3">
              <p className="section-label">지표 비교</p>
              <div className="flex items-center gap-2 text-[11.5px] text-[#8fa0b5]">
                <span className="badge badge-muted">A {result.a.config.promptVersion.toUpperCase()}</span>
                <span className="badge badge-sky">B {result.b.config.promptVersion.toUpperCase()}</span>
                <span>판정 변화 {result.changedCount}문항</span>
              </div>
            </header>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>지표</th>
                    <th className="text-right">A</th>
                    <th className="text-right">B</th>
                    <th className="text-right">변화</th>
                    <th>승자</th>
                  </tr>
                </thead>
                <tbody>
                  {result.metrics.map((metric) => {
                    const cells = metricCell(metric);
                    return (
                      <tr key={metric.key}>
                        <td className="text-[12.5px] font-semibold text-[#e2e8f0]">{metric.label}</td>
                        <td className="tnum text-right text-[12.5px] text-[#cbd5e1]">{cells.a}</td>
                        <td className="tnum text-right text-[12.5px] text-[#e2e8f0]">{cells.b}</td>
                        <td className="tnum text-right text-[12.5px] text-[#9fb0c4]">{cells.delta}</td>
                        <td>
                          <span className={`badge ${metric.winner === "b" ? "badge-sky" : metric.winner === "a" ? "badge-muted" : "badge-muted"}`}>
                            {metric.winner === "tie" ? "동일" : metric.winner.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="section-label">문항별 비교</p>
              <button
                type="button"
                className={`pill h-[28px] text-[12px] ${changedOnly ? "pill-active" : ""}`}
                onClick={() => setChangedOnly((current) => !current)}
              >
                판정이 바뀐 문항만
              </button>
              <span className="text-[11.5px] text-[#7c8ba1]">{diffs.length}건</span>
              <span className="ml-auto text-[11.5px] text-[#64748b]">
                정확도 {(result.a.summary.accuracy * 100).toFixed(1)}% → {(result.b.summary.accuracy * 100).toFixed(1)}%
              </span>
            </div>
            <div className="card overflow-hidden">
              <div className="max-h-[520px] overflow-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>유형</th>
                      <th>질문</th>
                      <th>A 판정</th>
                      <th>B 판정</th>
                      <th>인용 F1</th>
                      <th>응답시간</th>
                      <th>변화</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffs.map((diff) => (
                      <tr key={diff.testCaseId}>
                        <td className="mono text-[12px] text-[#9fb0c4]">{diff.testCaseId}</td>
                        <td className="whitespace-nowrap text-[12px] text-[#9fb0c4]">{TYPE_LABEL[diff.type]}</td>
                        <td className="max-w-[300px]">
                          <span className="line-clamp-1 text-[12.5px]">{diff.question}</span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <VerdictBadge verdict={diff.aVerdict} />
                            {diff.aHallucinated ? <span className="badge badge-fail">환각</span> : null}
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <VerdictBadge verdict={diff.bVerdict} />
                            {diff.bHallucinated ? <span className="badge badge-fail">환각</span> : null}
                          </div>
                        </td>
                        <td className="tnum text-[12px] text-[#9fb0c4]">
                          {diff.type === "guardrail" ? "-" : `${diff.aCitationF1.toFixed(2)} → ${diff.bCitationF1.toFixed(2)}`}
                        </td>
                        <td className="tnum text-[12px] text-[#9fb0c4]">
                          {diff.aLatencyMs} → {diff.bLatencyMs}ms
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              diff.trend === "improved" ? "badge-pass" : diff.trend === "worsened" ? "badge-fail" : "badge-muted"
                            }`}
                          >
                            {diff.trend === "improved" ? "개선" : diff.trend === "worsened" ? "악화" : "동일"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="card p-6 text-center">
          <p className="text-[13.5px] font-semibold text-[#e5e7eb]">아직 비교 결과가 없습니다</p>
          <p className="mt-1 text-[12.5px] text-[#8fa0b5]">
            A와 B 설정을 고르고 비교를 실행하면 지표별 승자와 문항별 차이가 나타납니다.
          </p>
        </section>
      )}

      {history.length > 0 ? (
        <section className="card-flat px-4 py-3">
          <p className="section-label">최근 실험</p>
          <ul className="mt-1.5 space-y-1 text-[12px] text-[#9fb0c4]">
            {history.map((item) => (
              <li key={`${item.id}-${item.at}`} className="flex flex-wrap items-center gap-2">
                <span className="mono text-[11px] text-[#64748b]">{item.at.slice(5, 16).replace("T", " ")}</span>
                <span>
                  {item.aLabel} → {item.bLabel}
                </span>
                <span className="tnum">
                  정확도 {(item.aAccuracy * 100).toFixed(1)}% → {(item.bAccuracy * 100).toFixed(1)}%
                </span>
                <span className="badge badge-muted">변화 {item.changedCount}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
