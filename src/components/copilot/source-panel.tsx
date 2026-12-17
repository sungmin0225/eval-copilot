"use client";

/**
 * 이 파일이 하는 일
 * 규정 원문 패널입니다. 조문별로 문단을 보여 주고, 답변이 인용한 문단을 강조합니다.
 * 인용 칩을 누르면 해당 문단으로 스크롤하고 잠깐 반짝입니다.
 * 필요한 환경변수: 없음
 */

import type { ParagraphDoc } from "@/lib/types";

export interface ArticleGroup {
  articleNumber: string;
  articleTitle: string;
  paragraphs: ParagraphDoc[];
}

export function SourcePanel({
  articles,
  citedIds,
  flashId,
  flashToken,
  documentTitle,
  effectiveDate,
}: {
  articles: ArticleGroup[];
  citedIds: string[];
  flashId: string | null;
  flashToken: number;
  documentTitle: string;
  effectiveDate: string;
}) {
  const cited = new Set(citedIds);
  return (
    <aside className="card flex h-full flex-col overflow-hidden">
      <header className="border-b border-[rgba(148,163,184,0.14)] px-4 py-3">
        <p className="section-label">근거 문서</p>
        <p className="mt-1 text-[13px] font-semibold leading-snug text-[#e5e7eb]">{documentTitle}</p>
        <p className="mt-0.5 text-[11.5px] text-[#7c8ba1]">
          시행일 {effectiveDate}, 문단 {articles.reduce((total, group) => total + group.paragraphs.length, 0)}개
          {cited.size > 0 ? `, 인용 ${cited.size}개 강조` : ""}
        </p>
      </header>
      <div className="max-h-[calc(100vh-232px)] min-h-[320px] overflow-y-auto px-2 py-2">
        {articles.map((group) => (
          <section key={group.articleNumber} className="mb-3">
            <h3 className="sticky top-0 z-10 bg-[#111827] px-2 py-1.5 text-[11.5px] font-bold text-[#8fa0b5]">
              {group.articleNumber} {group.articleTitle}
            </h3>
            {group.paragraphs.map((paragraph) => {
              const isCited = cited.has(paragraph.id);
              const isFlash = flashId === paragraph.id;
              return (
                <div
                  key={`${paragraph.id}-${isFlash ? flashToken : 0}`}
                  id={`source-${paragraph.id}`}
                  className={`source-item ${isCited ? "source-item-cited" : ""} ${isFlash ? "source-flash" : ""}`}
                >
                  <div className="flex items-baseline gap-2">
                    <span className={`mono text-[11px] ${isCited ? "text-[#7dd3fc]" : "text-[#64748b]"}`}>
                      {paragraph.id}
                    </span>
                    <span className="text-[11px] text-[#64748b]">{paragraph.label}</span>
                    {isCited ? <span className="badge badge-sky ml-auto">인용</span> : null}
                  </div>
                  <p
                    className={`mt-1 text-[12.5px] leading-[1.75] ${
                      isCited ? "text-[#e2e8f0]" : "text-[#9fb0c4]"
                    }`}
                  >
                    {paragraph.text}
                  </p>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </aside>
  );
}
