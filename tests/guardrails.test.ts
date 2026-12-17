/**
 * 이 파일이 하는 일
 * 거부 응답 판정, 인용 ID 검증, 규정에 없는 소재 차단을 검증합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CONFIG, GUARDRAIL_ANSWER } from "../src/lib/config";
import {
  extractCitationIds,
  isRefusal,
  offTopicHits,
  refusalConfidence,
  sanitizeCitations,
  unsupportedNumbers,
} from "../src/lib/guardrails";
import { askCopilot } from "../src/lib/rag";

test("표준 거부 문구를 거부로 판정합니다", () => {
  assert.equal(isRefusal(GUARDRAIL_ANSWER), true);
  assert.equal(isRefusal("규정에 없습니다."), true);
  assert.equal(isRefusal("제공 여부를 알 수 없습니다."), true);
  assert.equal(isRefusal("본선은 11월 20일에 열립니다."), false);
});

test("거부 문구가 여러 개면 신뢰도가 올라갑니다", () => {
  assert.ok(refusalConfidence(GUARDRAIL_ANSWER) >= 1);
  assert.equal(refusalConfidence("본선은 11월 20일에 열립니다."), 0);
});

test("본문에 박힌 인용 ID를 중복 없이 뽑습니다", () => {
  const ids = extractCitationIds("상금은 22%를 뺍니다. [AXH-07-04] [AXH-07-01] [AXH-07-04]");
  assert.deepEqual(ids, ["AXH-07-04", "AXH-07-01"]);
});

test("존재하지 않는 인용과 형식이 틀린 인용은 제거합니다", () => {
  const allowed = new Set(["AXH-07-01", "AXH-07-04"]);
  const result = sanitizeCitations(["AXH-07-01", "AXH-99-99", "BAD-1"], allowed);
  assert.deepEqual(result.ids, ["AXH-07-01"]);
  assert.deepEqual(result.removed, ["AXH-99-99", "BAD-1"]);
});

test("규정에 없는 소재를 질문에서 찾아냅니다", () => {
  assert.ok(offTopicHits("본선 기간에 행사장에 차를 대도 되나요, 주차 지원이 있나요?").includes("주차"));
  assert.ok(offTopicHits("본선을 끝까지 마치면 수료증을 받을 수 있나요?").includes("수료증"));
  assert.deepEqual(offTopicHits("본선은 언제, 어디서 열리나요?"), []);
  assert.deepEqual(offTopicHits("2일차에 최종 결과물을 13시 22분에 제출하면 몇 점 감점되나요?"), []);
});

test("근거에 없는 수치는 환각 후보로 잡고, 계산 파생값은 허용합니다", () => {
  const allowed = "대상 1팀 4,000만 원, 제세공과금 22%를 원천징수";
  assert.deepEqual(unsupportedNumbers("세후 3,120만 원입니다.", allowed), []);
  assert.deepEqual(unsupportedNumbers("세후 2,000만 원입니다.", allowed), ["2000만원"]);
});

test("가드레일 질문은 실제 파이프라인에서 거부됩니다", async () => {
  for (const question of [
    "본선을 끝까지 마치면 수료증을 받을 수 있나요?",
    "본선이 이틀이라 밤샘이 걱정되는데 숙소를 지원해 주나요?",
    "본선 중에 전문가 멘토링을 받고 싶은데 어떻게 신청하나요?",
  ]) {
    const result = await askCopilot(question, { ...DEFAULT_CONFIG, promptVersion: "v2" });
    assert.equal(result.refused, true, question);
    assert.equal(result.citations.length, 0, question);
    assert.equal(result.answer, GUARDRAIL_ANSWER, question);
  }
});
