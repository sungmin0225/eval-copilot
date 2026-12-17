"use client";

/**
 * 이 파일이 하는 일
 * 문항별 결과 표입니다. 행을 펼치면 기대 답안, 채점 루브릭, 핵심 사실 체크, 실제 응답, 인용 대조를 보여 줍니다.
 * 가드레일 문항은 인용이 없는 것이 정답이므로 인용 일치를 "-"로 표시합니다.
 * 필요한 환경변수: 없음
 */

import { TYPE_LABEL, DIFFICULTY_LABEL } from "@/lib/labels";
import { VerdictBadge } from "@/components/verdict-badge";
import type { EvalRow } from "@/lib/types";

function FactCheck({ label, ok }: { label: string; ok: boolean }) {
  return (
    <li className="flex items-start gap-1.5">
      <span className={`mt-[3px] text-[11px] ${ok ? "text-[#4ade80]" : "text-[#f87171]"}`}>
        {ok ? "✓" : "✕"}
      </span>
      <span className={ok ? "text-[#cbd5e1]" : "text-[#fca5a5]"}>{label}</span>
    </li>
  );
}

function Detail({ row }: { row: EvalRow }) {
  return (
    <div className="grid gap-4 border-t border-[rgba(148,163,184,0.12)] bg-[rgba(8,12,18,0.45)] px-4 py-4 md:grid-cols-2">
      <div className="space-y-3">
        <div>
          <p className="section-label">기대 답안</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#d8e0ea]">{row.expectedAnswer}</p>
        </div>
        <div>
          <p className="section-label">채점 루브릭</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#9fb0c4]">{row.rubric}</p>
        </div>
        <div>
          <p className="section-label">핵심 사실 체크</p>
          <ul className="mt-1 space-y-1 text-[12.5px]">
            {row.keyFacts.map((fact) => (
              <FactCheck
                key={fact}
                label={fact}
                ok={row.type === "guardrail" ? row.keyFactHits.includes(fact) : !row.keyFactMisses.includes(fact)}
              />
            ))}
          </ul>
        </div>
        <div>
          <p className="section-label">인용 대조</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px]">
            <span className="text-[#7c8ba1]">실제</span>
            {row.citations.length === 0 ? (
              <span className="badge badge-muted">없음</span>
            ) : (
              row.citations.map((id) => (
                <span key={id} className={`mono ${row.expectedCitations.includes(id) ? "text-[#7dd3fc]" : "text-[#fca5a5]"}`}>
                  {id}
                </span>
              ))
            )}
            <span className="ml-2 text-[#7c8ba1]">기대</span>
            {row.expectedCitations.length === 0 ? (
              <span className="badge badge-muted">없음</span>
            ) : (
              row.expectedCitations.map((id) => (
                <span key={id} className="mono text-[#9fb0c4]">
                  {id}
                </span>
              ))
            )}
          </div>
          <p className="mt-1.5 text-[11.5px] text-[#7c8ba1]">
            정밀도 {row.citationPrecision.toFixed(2)}, 재현율 {row.citationRecall.toFixed(2)}, F1{" "}
            {row.citationF1.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <p className="section-label">실제 응답</p>
          <p className="mt-1 whitespace-pre-line rounded-lg border border-[rgba(148,163,184,0.14)] bg-[rgba(9,13,20,0.6)] px-3 py-2 text-[12.5px] leading-[1.8] text-[#e2e8f0]">
            {row.answer || "응답이 없습니다."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {row.hallucinated ? <span className="badge badge-fail">환각 플래그</span> : <span className="badge badge-pass">환각 없음</span>}
          {row.refused ? <span className="badge badge-partial">거부 응답</span> : null}
          <span className="badge badge-muted tnum">{row.latencyMs}ms</span>
          <span className="badge badge-muted">{DIFFICULTY_LABEL[row.difficulty] ?? row.difficulty}</span>
        </div>
        <div>
          <p className="section-label">판정 사유</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[#9fb0c4]">{row.judgeNote}</p>
        </div>
        {row.warnings.length > 0 ? (
          <div>
            <p className="section-label">경고</p>
            <ul className="mt-1 space-y-0.5">
              {row.warnings.map((warning) => (
                <li key={warning} className="text-[11.5px] text-[#e6c07a]">
                  {warning}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ResultTable({
  rows,
  expanded,
  onToggle,
}: {
  rows: EvalRow[];
  expanded: Record<string, boolean>;
  onToggle: (id: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="card p-6 text-center text-[13px] text-[#8fa0b5]">
        조건에 맞는 문항이 없습니다. 필터를 바꿔 보세요.
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="max-h-[640px] overflow-auto">
        <table className="table-base">
          <thead>
            <tr>
              <th>결과</th>
              <th>ID</th>
              <th>유형</th>
              <th>질문</th>
              <th className="text-right">인용 일치</th>
              <th className="text-right">응답시간</th>
              <th aria-label="펼치기" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const open = Boolean(expanded[row.testCaseId]);
              return (
                <>
                  <tr
                    key={row.testCaseId}
                    className="cursor-pointer"
                    onClick={() => onToggle(row.testCaseId)}
                  >
                    <td>
                      <VerdictBadge verdict={row.verdict} />
                    </td>
                    <td className="mono text-[12px] text-[#9fb0c4]">{row.testCaseId}</td>
                    <td className="whitespace-nowrap text-[12px] text-[#9fb0c4]">{TYPE_LABEL[row.type]}</td>
                    <td className="max-w-[360px]">
                      <span className="line-clamp-1 text-[12.5px]">{row.question}</span>
                    </td>
                    <td className="tnum text-right text-[12.5px] text-[#cbd5e1]">
                      {row.type === "guardrail" ? "-" : row.citationF1.toFixed(2)}
                    </td>
                    <td className="tnum text-right text-[12.5px] text-[#9fb0c4]">{row.latencyMs}ms</td>
                    <td className="text-right text-[11.5px] text-[#7dd3fc]">{open ? "접기" : "펼치기"}</td>
                  </tr>
                  {open ? (
                    <tr key={`${row.testCaseId}-detail`}>
                      <td colSpan={7} className="p-0">
                        <Detail row={row} />
                      </td>
                    </tr>
                  ) : null}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
