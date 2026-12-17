/**
 * 이 파일이 하는 일
 * 규정집과 평가 문항을 열람하는 API입니다. 화면에서 데이터 구조를 확인할 때 씁니다.
 * 가상 데이터만 담겨 있으며 개인정보는 없습니다.
 * 필요한 환경변수: 없음
 */

import { NextResponse } from "next/server";
import { dataset, datasetStats } from "@/lib/dataset";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(
    {
      meta: dataset.meta,
      stats: datasetStats,
      evaluation: dataset.evaluation,
      regulation: dataset.regulation,
      testCases: dataset.testCases,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
