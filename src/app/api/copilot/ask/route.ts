/**
 * 이 파일이 하는 일
 * 질문 하나를 받아 근거 기반 답변을 돌려주는 API입니다.
 * 빈 질문과 300자 초과를 막고, 출처별 분당 요청 수를 제한합니다.
 * Gemini 키는 서버에서만 읽으며 응답에 포함하지 않습니다.
 * 필요한 환경변수: GEMINI_API_KEY (Live 모드일 때만)
 */

import { NextResponse } from "next/server";
import { LIMITS, sanitizeConfig } from "@/lib/config";
import { allowRequest } from "@/lib/rate-limit";
import { askCopilot } from "@/lib/rag";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AskBody {
  question?: unknown;
  config?: unknown;
}

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  const origin = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "anonymous";
  if (!allowRequest(origin)) {
    return NextResponse.json(
      { error: "요청이 너무 잦습니다. 분당 10회까지 가능합니다. 잠시 후 다시 시도해 주세요." },
      { status: 429 },
    );
  }

  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question) {
    return NextResponse.json({ error: "질문을 입력해 주세요." }, { status: 400 });
  }
  if (question.length > LIMITS.maxQuestionLength) {
    return NextResponse.json(
      { error: `질문은 ${LIMITS.maxQuestionLength}자까지 가능합니다.` },
      { status: 400 },
    );
  }

  try {
    const result = await askCopilot(question, sanitizeConfig(body.config));
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "답변 생성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
