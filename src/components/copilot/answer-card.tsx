"use client";

/**
 * 이 파일이 하는 일
 * 답변 카드입니다. 답변 상태 배지, 본문, 인용 칩, 응답 시간과 모드를 함께 보여 줍니다.
 * 본문에 박힌 [AXH-XX-XX] 인용을 눌러 옆의 규정 원문으로 이동할 수 있게 만듭니다.
 * 규정에 없는 질문에는 방패 안내와 참고 조항 접힘을 붙입니다.
 * 필요한 환경변수: 없음
 */

import { Fragment } from "react";
import type { AskResult, Citation } from "@/lib/types";

const CITATION_SPLIT = /(\[AXH-\d{2}-\d{2}\])/g;

export function AnswerText({
  text,
  onCitation,
}: {
  text: string;
  onCitation: (id: string) => void;
}) {
  const parts = text.split(CITATION_SPLIT);
  return (
    <p className="whitespace-pre-line text-[14.5px] leading-[1.85] text-[#e2e8f0]">
      {parts.map((part, index) => {
        const match = part.match(/^\[(AXH-\d{2}-\d{2})\]$/);
        if (!match) return <Fragment key={index}>{part}</Fragment>;
        return (
          <button
            key={index}
            type="button"
            onClick={() => onCitation(match[1])}
            className="chip mx-0.5 align-[2px]"
            aria-label={`${match[1]} 규정 원문 보기`}
          >
            {match[1]}
          </button>
        );
      })}
    </p>
  );
}

function CitationChip({ citation, onCitation }: { citation: Citation; onCitation: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onCitation(citation.id)}
      className="chip"
      title={`${citation.articleNumber} ${citation.label} 원문 보기`}
    >
      {citation.id}
      <span className="font-sans font-medium text-[#8ed8f8]">
        {citation.articleTitle} {citation.label}
      </span>
    </button>
  );
}

function stateLabel(result: AskResult): { label: string; className: string } {
  if (result.refused) return { label: "규정상 확인 불가", className: "badge-partial" };
  if (!result.grounded) return { label: "인용 검증 경고", className: "badge-fail" };
  return { label: "근거 답변", className: "badge-sky" };
}

export function AnswerCard({
  result,
  onCitation,
  nearMissParagraph,
}: {
  result: AskResult;
  onCitation: (id: string) => void;
  nearMissParagraph: Citation | null;
}) {
  const state = stateLabel(result);
  return (
    <section aria-live="polite" className="card fade-in overflow-hidden">
      <header className="flex flex-wrap items-center gap-2 border-b border-[rgba(148,163,184,0.14)] px-5 py-3">
        <span className={`badge ${state.className}`}>{state.label}</span>
        <span className="badge badge-muted">인용 {result.citations.length}</span>
        <span className="badge badge-muted tnum">{result.latencyMs}ms</span>
        <span className="badge badge-muted">{result.promptVersion.toUpperCase()}</span>
        <span className={`badge ${result.mode === "live" ? "badge-sky" : "badge-partial"}`}>
          {result.mode === "live" ? "LIVE" : "MOCK"}
        </span>
        <span className="ml-auto text-[11.5px] text-[#7c8ba1]">문의 {result.id}</span>
      </header>

      <div className="px-5 py-4">
        {result.refused ? (
          <div className="rounded-xl border border-[rgba(245,158,11,0.28)] bg-[rgba(120,53,15,0.14)] p-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.12)] text-[#fbbf24]">
                <ShieldIcon />
              </span>
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[#fcd34d]">규정상 확인 불가</p>
                <p className="mt-1 whitespace-pre-line text-[14px] leading-[1.8] text-[#e8edf4]">
                  {result.answer}
                </p>
                <p className="mt-2 text-[12px] text-[#b8c4d4]">
                  규정에 정하지 않은 사항은 운영위원회 결정에 따르며, 문의는 운영사무국 안내
                  조항을 확인해 주세요.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" className="chip" onClick={() => onCitation("AXH-12-01")}>
                    AXH-12-01 문의 안내
                  </button>
                  <button type="button" className="chip" onClick={() => onCitation("AXH-12-02")}>
                    AXH-12-02 규정 밖 사항
                  </button>
                </div>
              </div>
            </div>

            {nearMissParagraph ? (
              <details className="mt-3 rounded-lg border border-[rgba(148,163,184,0.18)] bg-[rgba(9,13,20,0.5)] px-3 py-1 sm:py-2">
                <summary className="flex min-h-[44px] cursor-pointer items-center text-[12px] font-semibold text-[#cbd5e1] sm:min-h-0 sm:py-1">
                  참고 조항 접기 펼치기 (정답 근거가 아닙니다)
                </summary>
                <div className="mt-2 text-[12.5px] leading-relaxed text-[#a9b6c7]">
                  <span className="mono text-[#7dd3fc]">{nearMissParagraph.id}</span>{" "}
                  {nearMissParagraph.articleNumber} {nearMissParagraph.label}:{" "}
                  {nearMissParagraph.text}
                </div>
              </details>
            ) : null}
          </div>
        ) : (
          <AnswerText text={result.answer} onCitation={onCitation} />
        )}

        {result.citations.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {result.citations.map((citation) => (
              <CitationChip key={citation.id} citation={citation} onCitation={onCitation} />
            ))}
          </div>
        ) : null}

        {result.warnings.length > 0 ? (
          <ul className="mt-3 space-y-1 rounded-lg border border-[rgba(245,158,11,0.22)] bg-[rgba(120,53,15,0.1)] px-3 py-2">
            {result.warnings.map((warning) => (
              <li key={warning} className="text-[11.5px] leading-relaxed text-[#e6c07a]">
                {warning}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <footer className="border-t border-[rgba(148,163,184,0.12)] px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#7c8ba1]">
          <span className="section-label">검색 상위</span>
          {result.retrieved.slice(0, 4).map((doc) => (
            <span key={doc.id} className="mono text-[#9fb0c4]">
              {doc.id} <span className="tnum text-[#64748b]">{doc.score.toFixed(3)}</span>
            </span>
          ))}
          {result.simulatedLatency ? (
            <span className="ml-auto text-[#64748b]">Mock 모드의 응답 시간은 합성 값입니다</span>
          ) : null}
        </div>
      </footer>
    </section>
  );
}

function ShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3l7 3v5.5c0 4.4-2.9 8.2-7 9.5-4.1-1.3-7-5.1-7-9.5V6l7-3z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M9.2 12.2l2 2 3.6-3.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
