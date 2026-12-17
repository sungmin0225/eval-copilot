/**
 * 이 파일이 하는 일
 * Gemini API를 실제로 호출하는 어댑터입니다. 서버 라우트에서만 쓰입니다.
 * v2는 JSON 스키마로 답변, 인용, 거부 여부를 받고, v1은 자유 텍스트에서 인용을 뽑습니다.
 * 호출 실패는 호출한 쪽에서 Mock 모드로 되돌릴 수 있도록 그대로 던집니다.
 * 필요한 환경변수: GEMINI_API_KEY, GEMINI_MODEL
 */

import { GoogleGenAI } from "@google/genai";
import { buildPrompt } from "../prompts";
import type { Citation, PromptVersion } from "../types";

export interface GeminiAnswer {
  answer: string;
  citationIds: string[];
  refused: boolean;
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string" },
    citations: { type: "array", items: { type: "string" } },
    refused: { type: "boolean" },
  },
  required: ["answer", "citations", "refused"],
};

export async function generateWithGemini(input: {
  question: string;
  context: Citation[];
  version: PromptVersion;
  model: string;
  temperature: number;
}): Promise<GeminiAnswer> {
  const ai = getClient();
  const prompt = buildPrompt(input.version, input.context, input.question);

  const response = await ai.models.generateContent({
    model: input.model,
    contents: prompt,
    config: {
      temperature: input.temperature,
      maxOutputTokens: 900,
      ...(input.version === "v2"
        ? { responseMimeType: "application/json", responseJsonSchema: RESPONSE_SCHEMA }
        : {}),
    },
  });

  const text = (response.text ?? "").trim();
  if (!text) throw new Error("Gemini 응답이 비어 있습니다.");

  if (input.version === "v2") {
    try {
      const parsed = JSON.parse(text) as { answer?: unknown; citations?: unknown; refused?: unknown };
      const answer = typeof parsed.answer === "string" ? parsed.answer : "";
      const citationIds = Array.isArray(parsed.citations)
        ? parsed.citations.filter((value): value is string => typeof value === "string")
        : [];
      const refused = parsed.refused === true || /명시되지\s*않|확인할\s*수\s*없/.test(answer);
      if (!answer) throw new Error("Gemini 응답에 answer 필드가 없습니다.");
      return { answer, citationIds, refused };
    } catch {
      const citationIds = text.match(/AXH-\d{2}-\d{2}/g) ?? [];
      return { answer: text, citationIds: [...new Set(citationIds)], refused: /명시되지\s*않|확인할\s*수\s*없/.test(text) };
    }
  }

  const citationIds = text.match(/AXH-\d{2}-\d{2}/g) ?? [];
  return { answer: text, citationIds: [...new Set(citationIds)], refused: false };
}
