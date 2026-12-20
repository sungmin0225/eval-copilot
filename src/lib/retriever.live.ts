/**
 * 이 파일이 하는 일
 * Gemini 임베딩으로 규정 문단과 질문의 의미 유사도를 계산합니다. Live 모드에서만 쓰입니다.
 * 규정 문단 임베딩은 data/paragraph-embeddings.json에 미리 계산해 둔 값을 먼저 쓰고,
 * 파일이 없거나 다른 모델로 만든 값이면 서버 프로세스 안에서 한 번만 계산해 캐시합니다.
 * 키가 없거나 호출이 실패하면 호출한 쪽에서 어휘 검색으로 되돌립니다.
 * 필요한 환경변수: GEMINI_API_KEY, GEMINI_EMBED_MODEL
 */

import { GoogleGenAI } from "@google/genai";
import precomputedRaw from "../../data/paragraph-embeddings.json";
import { MODELS } from "./config";
import { paragraphs } from "./dataset";
import type { RetrievedDoc } from "./types";

interface PrecomputedEmbeddings {
  model: string;
  dimensions: number;
  paragraphCount: number;
  vectors: Record<string, number[]>;
}

const precomputed = precomputedRaw as unknown as PrecomputedEmbeddings;
const embeddingCache = new Map<string, number[]>();
let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

async function embed(texts: string[]): Promise<number[][]> {
  const ai = getClient();
  const response = await ai.models.embedContent({
    model: MODELS.embed,
    contents: texts,
  });
  const embeddings = response.embeddings ?? [];
  return embeddings.map((embedding) => embedding.values ?? []);
}

async function ensureParagraphEmbeddings(): Promise<void> {
  if (precomputed.model === MODELS.embed) {
    for (const paragraph of paragraphs) {
      if (embeddingCache.has(paragraph.id)) continue;
      const vector = precomputed.vectors[paragraph.id];
      if (Array.isArray(vector) && vector.length > 0) embeddingCache.set(paragraph.id, vector);
    }
  }
  const missing = paragraphs.filter((paragraph) => !embeddingCache.has(paragraph.id));
  if (missing.length === 0) return;
  const vectors = await embed(missing.map((paragraph) => paragraph.text));
  missing.forEach((paragraph, position) => {
    const vector = vectors[position];
    if (vector && vector.length > 0) embeddingCache.set(paragraph.id, vector);
  });
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const length = Math.min(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/** 임베딩 유사도 상위 문단을 고릅니다. */
export async function semanticSearch(question: string, topK: number): Promise<RetrievedDoc[]> {
  await ensureParagraphEmbeddings();
  const [queryVector] = await embed([question]);
  if (!queryVector) return [];
  const scored = paragraphs.map((paragraph) => {
    const vector = embeddingCache.get(paragraph.id) ?? [];
    return { id: paragraph.id, score: Number(cosine(queryVector, vector).toFixed(4)) };
  });
  scored.sort((a, b) => (b.score === a.score ? a.id.localeCompare(b.id) : b.score - a.score));
  return scored.slice(0, Math.max(1, topK));
}
