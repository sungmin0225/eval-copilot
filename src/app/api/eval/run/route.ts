/**
 * 이 파일이 하는 일
 * 선택한 문항을 일괄 실행하고 채점 결과를 돌려주는 API입니다.
 * 화면은 5문항씩 6번 호출해 진행 상황을 보여 주고, 실행 이력은 브라우저에만 남깁니다.
 * 필요한 환경변수: GEMINI_API_KEY (Live 모드일 때만)
 */

import { NextResponse } from "next/server";
import { LIMITS, sanitizeConfig } from "@/lib/config";
import { runEval } from "@/lib/eval/runner";
import { testCases } from "@/lib/dataset";
import { allowRequest } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface RunBody {
  testCaseIds?: unknown;
  config?: unknown;
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const origin = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "anonymous";
  if (!allowRequest(`eval:${origin}`)) {
    return NextResponse.json({ error: "요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }

  let body: RunBody;
  try {
    body = (await request.json()) as RunBody;
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const known = new Set(testCases.map((testCase) => testCase.id));
  const ids = Array.isArray(body.testCaseIds)
    ? body.testCaseIds.filter((id): id is string => typeof id === "string" && known.has(id))
    : null;

  if (ids && ids.length === 0) {
    return NextResponse.json({ error: "실행할 문항을 찾지 못했습니다." }, { status: 400 });
  }
  if (ids && ids.length > LIMITS.maxTestCasesPerRequest) {
    return NextResponse.json(
      { error: `한 번에 ${LIMITS.maxTestCasesPerRequest}문항까지 실행할 수 있습니다.` },
      { status: 400 },
    );
  }

  try {
    const run = await runEval(sanitizeConfig(body.config), ids);
    return NextResponse.json(run, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "일괄 평가 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
