/**
 * 이 파일이 하는 일
 * 모든 화면 위에 고정되는 머리글입니다. 서비스 이름, 실행 모드 배지, 세 화면 이동 탭을 보여 줍니다.
 * 실행 모드는 서버 환경변수에 Gemini 키가 있는지로 정해집니다.
 * 필요한 환경변수: GEMINI_API_KEY (있는지 여부만 사용)
 */

import Link from "next/link";
import { hasGeminiKey } from "@/lib/config";
import { datasetStats } from "@/lib/dataset";
import { NavPills } from "./nav-pills";

export function SiteHeader() {
  const live = hasGeminiKey();
  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(148,163,184,0.14)] bg-[rgba(8,11,16,0.82)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3 md:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-[#38bdf8] to-[#0ea5e9] text-[15px] font-black text-[#04121c]">
            A
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-tight text-[#f1f5f9]">
              AX 규정 코파일럿
            </span>
            <span className="block text-[11px] text-[#7c8ba1]">
              규정 {datasetStats.paragraphs}개 항, 평가 {datasetStats.testCases}문항
            </span>
          </span>
        </Link>

        <span
          className={`badge ${live ? "badge-sky" : "badge-partial"}`}
          title={live ? "Gemini 서버 키가 설정되어 실모델로 답합니다" : "서버 키가 없어 내장 Mock으로 동작합니다"}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-[#38bdf8]" : "bg-[#f59e0b]"}`} />
          {live ? "GEMINI LIVE" : "MOCK MODE"}
        </span>

        <div className="ml-auto flex items-center gap-3">
          <NavPills />
        </div>
      </div>
    </header>
  );
}
