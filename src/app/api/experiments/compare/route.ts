/**
 * 이 파일이 하는 일
 * 두 설정(A, B)으로 같은 문항 묶음을 실행하고 지표와 문항별 차이를 돌려주는 API입니다.
 * 프롬프트 버전, 모델, temperature, topK를 각각 따로 정할 수 있습니다.
 * 필요한 환경변수: GEMINI_API_KEY (Live 모드일 때만)
 */

import { NextResponse } from "next/server";
import { sanitizeConfig } from "@/lib/config";
import { runComparison } from "@/lib/experiments";
import { allowRequest } from "@/lib/rate-limit";
import { testCases } from "@/lib/dataset";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SAMPLE_SIZE = 5;

interface CompareBody {
  a?: unknown;
  b?: unknown;
  testCaseIds?: unknown;
  sampleSize?: unknown;
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const origin = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "anonymous";
  if (!allowRequest(`compare:${origin}`)) {
    return NextResponse.json({ error: "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }

  let body: CompareBody;
  try {
    body = (await request.json()) as CompareBody;
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const known = new Set(testCases.map((testCase) => testCase.id));
  let ids: string[] | null = null;
  if (Array.isArray(body.testCaseIds)) {
    const filtered = body.testCaseIds.filter(
      (id): id is string => typeof id === "string" && known.has(id),
    );
    if (filtered.length === 0) {
      return NextResponse.json({ error: "실행할 문항을 찾지 못했습니다." }, { status: 400 });
    }
    ids = filtered;
  } else if (typeof body.sampleSize === "number" && body.sampleSize > 0) {
    const size = Math.min(SAMPLE_SIZE * 2, Math.max(1, Math.round(body.sampleSize)));
    ids = testCases.slice(0, size).map((testCase) => testCase.id);
  }

  try {
    const comparison = await runComparison(
      sanitizeConfig(body.a),
      sanitizeConfig(body.b),
      ids,
    );
    return NextResponse.json(comparison, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "비교 실행 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
