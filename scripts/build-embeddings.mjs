#!/usr/bin/env node
/**
 * 이 파일이 하는 일
 * 규정 문단 51개의 임베딩을 미리 계산해 data/paragraph-embeddings.json에 저장합니다.
 * 무료 티어 임베딩 쿼터(분당 100건)를 아끼려고, 서버리스 콜드 스타트마다 51문단을 다시 임베딩하지 않고
 * Live 검색이 이 파일을 먼저 읽게 합니다. 문단이나 임베딩 모델이 바뀌면 다시 실행하세요.
 * 실행: node scripts/build-embeddings.mjs
 * 환경변수: GEMINI_API_KEY, GEMINI_EMBED_MODEL (없으면 .env.local에서 읽습니다)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnvLocal() {
  const envPath = path.join(root, ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index < 1) continue;
    const name = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim().replace(/^["']|["']$/g, "");
    if (!(name in process.env)) process.env[name] = value;
  }
}

function round(values) {
  return values.map((value) => Number(value.toFixed(4)));
}

async function main() {
  loadDotEnvLocal();
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";
  if (!apiKey) throw new Error("GEMINI_API_KEY가 없습니다. .env.local 또는 환경변수에 넣어 주세요.");

  const dataset = JSON.parse(fs.readFileSync(path.join(root, "data", "eval-test-dataset.json"), "utf8"));
  const paragraphs = dataset.regulation.sections.flatMap((section) =>
    section.paragraphs.map((paragraph) => ({ id: paragraph.id, text: paragraph.text })),
  );

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        requests: paragraphs.map((paragraph) => ({
          model: `models/${model}`,
          content: { parts: [{ text: paragraph.text }] },
        })),
      }),
    },
  );
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(`임베딩 호출 실패 (${response.status}): ${payload?.error?.message ?? JSON.stringify(payload).slice(0, 300)}`);
  }
  const embeddings = payload.embeddings ?? [];
  if (embeddings.length !== paragraphs.length) {
    throw new Error(`임베딩 개수가 문단 수와 다릅니다 (${embeddings.length} / ${paragraphs.length})`);
  }

  const vectors = {};
  let dimensions = 0;
  paragraphs.forEach((paragraph, index) => {
    const values = embeddings[index].values ?? [];
    if (!dimensions) dimensions = values.length;
    vectors[paragraph.id] = round(values);
  });

  const output = {
    model,
    dimensions,
    generatedAt: new Date().toISOString(),
    paragraphCount: paragraphs.length,
    vectors,
  };
  const target = path.join(root, "data", "paragraph-embeddings.json");
  fs.writeFileSync(target, `${JSON.stringify(output)}\n`);
  const sizeKb = Math.round(fs.statSync(target).size / 1024);
  console.log(`저장 완료: ${path.relative(root, target)} (${paragraphs.length}문단, ${dimensions}차원, ${sizeKb}KB, 모델 ${model})`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
