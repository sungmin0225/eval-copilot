"use client";

/**
 * 이 파일이 하는 일
 * KPI 카드 네 장을 보여 줍니다. 정확도, 근거율, 환각률, 평균 응답시간이며
 * 목표치 대비 달성 여부를 색과 문구로 함께 표시하고, 이전 실행 대비 변화도 적습니다.
 * 필요한 환경변수: 없음
 */

import type { ActualMode, Summary } from "@/lib/types";

export interface KpiDelta {
  accuracy: number;
  faithfulness: number;
  hallucinationRate: number;
  avgLatencyMs: number;
}

interface KpiSpec {
  key: "accuracy" | "faithfulness" | "hallucinationRate" | "avgLatencyMs";
  label: string;
  target: string;
  value: string;
  met: boolean;
  note: string;
  delta: string | null;
  deltaGood: boolean | null;
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function KpiCards({
  summary,
  delta,
  mode,
}: {
  summary: Summary;
  delta: KpiDelta | null;
  mode: ActualMode | null;
}) {
  const latencyDelta = delta ? summary.avgLatencyMs - delta.avgLatencyMs : null;
  const latencyBasis = mode === "live" ? "LIVE 기준" : mode === "mock" ? "Mock 기준" : null;
  const specs: KpiSpec[] = [
    {
      key: "accuracy",
      label: "정확도",
      target: "목표 85% 이상",
      value: percent(summary.accuracy),
      met: summary.accuracy >= 0.85,
      note: `${summary.passed}/${summary.total} 통과, 부분 ${summary.partial}, 실패 ${summary.failed}`,
      delta: delta ? `${(summary.accuracy - delta.accuracy >= 0 ? "+" : "")}${((summary.accuracy - delta.accuracy) * 100).toFixed(1)}%p` : null,
      deltaGood: delta ? summary.accuracy >= delta.accuracy : null,
    },
    {
      key: "faithfulness",
      label: "근거율",
      target: "목표 90% 이상",
      value: percent(summary.faithfulness),
      met: summary.faithfulness >= 0.9,
      note: "답변형 문항의 인용 F1 평균",
      delta: delta ? `${(summary.faithfulness - delta.faithfulness >= 0 ? "+" : "")}${((summary.faithfulness - delta.faithfulness) * 100).toFixed(1)}%p` : null,
      deltaGood: delta ? summary.faithfulness >= delta.faithfulness : null,
    },
    {
      key: "hallucinationRate",
      label: "환각률",
      target: "목표 5% 이하",
      value: percent(summary.hallucinationRate),
      met: summary.hallucinationRate <= 0.05,
      note: "규정에 없는 수치나 사실을 단정한 문항",
      delta: delta ? `${(summary.hallucinationRate - delta.hallucinationRate >= 0 ? "+" : "")}${((summary.hallucinationRate - delta.hallucinationRate) * 100).toFixed(1)}%p` : null,
      deltaGood: delta ? summary.hallucinationRate <= delta.hallucinationRate : null,
    },
    {
      key: "avgLatencyMs",
      label: "평균 응답시간",
      target: "목표 4000ms 이하",
      value: `${summary.avgLatencyMs}ms`,
      met: summary.avgLatencyMs <= 4000,
      note: latencyBasis ? `p95 ${summary.p95LatencyMs}ms, ${latencyBasis}` : `p95 ${summary.p95LatencyMs}ms`,
      delta: latencyDelta === null ? null : `${latencyDelta >= 0 ? "+" : ""}${Math.round(latencyDelta)}ms`,
      deltaGood: latencyDelta === null ? null : latencyDelta <= 0,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
      {specs.map((spec) => (
        <section key={spec.key} className="card p-3 sm:p-4">
          <div className="flex items-center justify-between">
            <p className="section-label">{spec.label}</p>
            <span className={`badge ${spec.met ? "badge-pass" : "badge-fail"}`}>
              {spec.met ? "목표 달성" : "목표 미달"}
            </span>
          </div>
          <p className={`tnum mt-2 text-[21px] font-bold leading-none sm:text-[26px] ${spec.met ? "text-[#e8f7ee]" : "text-[#fecaca]"}`}>
            {spec.value}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[11.5px] text-[#7c8ba1]">{spec.target}</span>
            {spec.delta ? (
              <span
                className={`badge ${spec.deltaGood ? "badge-pass" : "badge-muted"}`}
                title="이전 실행 대비"
              >
                {spec.delta}
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#8fa0b5]">{spec.note}</p>
        </section>
      ))}
    </div>
  );
}
