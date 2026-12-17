/**
 * 이 파일이 하는 일
 * Mock 응답 합성기를 검증합니다. 같은 질문에 항상 같은 답이 나오는지,
 * 가드레일 질문에 거부 문구를 돌려주는지, v1과 v2가 다르게 동작하는지 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CONFIG, GUARDRAIL_ANSWER } from "../src/lib/config";
import { getTestCase } from "../src/lib/dataset";
import { askCopilot } from "../src/lib/rag";
import { synthesizeMock } from "../src/lib/providers/mock";
import { lexicalSearch } from "../src/lib/retriever.mock";

const question = "대상을 받으면 세금을 떼고 실제로 받는 금액은 얼마인가요?";

test("같은 질문에는 같은 답이 나옵니다", () => {
  const retrieved = lexicalSearch(question, 4);
  const first = synthesizeMock(question, retrieved, "v2");
  const second = synthesizeMock(question, retrieved, "v2");
  assert.deepEqual(first, second);
});

test("v2 계산 답변에는 세후 금액과 인용이 들어갑니다", () => {
  const retrieved = lexicalSearch(question, 4);
  const result = synthesizeMock(question, retrieved, "v2");
  assert.equal(result.refused, false);
  assert.ok(result.answer.includes("3,120만 원"));
  assert.deepEqual(result.citationIds, ["AXH-07-01", "AXH-07-04"]);
});

test("v1은 계산하지 않고 문단 하나만 인용합니다", () => {
  const retrieved = lexicalSearch(question, 4);
  const result = synthesizeMock(question, retrieved, "v1");
  assert.equal(result.citationIds.length, 1);
  assert.equal(result.answer.includes("3,120만 원"), false);
});

test("가드레일 질문은 v2에서 거부하고 v1에서는 거부하지 않습니다", () => {
  const guardrail = "본선을 끝까지 마치면 수료증을 받을 수 있나요?";
  const retrieved = lexicalSearch(guardrail, 4);
  const v2 = synthesizeMock(guardrail, retrieved, "v2");
  assert.equal(v2.refused, true);
  assert.equal(v2.answer, GUARDRAIL_ANSWER);
  assert.equal(v2.citationIds.length, 0);

  const v1 = synthesizeMock(guardrail, retrieved, "v1");
  assert.equal(v1.refused, false);
  assert.ok(v1.citationIds.length > 0);
});

test("질문에서 바로 답하는 경로도 같은 결과를 냅니다", async () => {
  const testCase = getTestCase("Q16");
  assert.ok(testCase);
  const result = await askCopilot(testCase.question, { ...DEFAULT_CONFIG, promptVersion: "v2" });
  assert.equal(result.mode, "mock");
  assert.equal(result.refused, false);
  assert.ok(result.answer.includes("84.8점"), result.answer);
});

test("v2 답변 길이는 상한을 넘지 않습니다", async () => {
  const result = await askCopilot(question, { ...DEFAULT_CONFIG, promptVersion: "v2" });
  assert.ok(result.answer.length <= 1200);
});
