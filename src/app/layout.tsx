/**
 * 이 파일이 하는 일
 * 모든 화면의 공통 틀입니다. 글꼴, 메타데이터, 검색 차단 설정, 상단 헤더를 담습니다.
 * 필요한 환경변수: 없음
 */

import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "AX 규정 코파일럿 | 근거 기반 AI 코파일럿과 Eval 대시보드",
  description:
    "가상 행사 규정집을 근거로 인용이 붙은 답변을 만들고, 규정에 없는 질문은 거부하며, 30문항 평가와 A/B 실험으로 품질을 수치화합니다.",
  keywords: ["RAG", "가드레일", "LLM 평가", "프롬프트 A/B", "근거 기반 답변", "Next.js"],
  authors: [{ name: "sungmin0225" }],
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-screen font-sans antialiased">
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          precedence="default"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1280px] px-5 pb-20 pt-6 md:px-8">{children}</main>
        <footer className="mx-auto w-full max-w-[1280px] px-5 pb-10 md:px-8">
          <div className="border-t border-[rgba(148,163,184,0.14)] pt-5 text-[12px] leading-relaxed text-[#7c8ba1]">
            <p>
              모든 규정, 일정, 상금, 기관명은 가상 데이터입니다. 실제 고객사 정보나 개인정보는 사용하지
              않습니다.
            </p>
            <p className="mt-1">
              규정 문서 AXH-REG-2026, 평가셋 axh-eval-2026-v1, 문의 axh2026@example.org
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
