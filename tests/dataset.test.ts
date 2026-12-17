/**
 * 이 파일이 하는 일
 * 데이터셋 구조를 검증합니다. 조문 12개, 문단 51개, 문항 30개와 유형 분포,
 * 인용 ID의 존재 여부, 가드레일 소재가 규정 본문에 없는지 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { dataset, datasetStats, paragraphs, regulationText, testCases } from "../src/lib/dataset";
import { normalize } from "../src/lib/normalize";

test("규정집은 12조 51항이고 문항은 30개입니다", () => {
  assert.equal(datasetStats.articles, 12);
  assert.equal(paragraphs.length, 51);
  assert.equal(testCases.length, 30);
  assert.deepEqual(datasetStats.byType, { factual: 12, multi_condition: 10, guardrail: 8 });
});

test("문단 ID와 문항 ID는 중복이 없고 형식이 맞습니다", () => {
  const paragraphIds = new Set(paragraphs.map((paragraph) => paragraph.id));
  assert.equal(paragraphIds.size, paragraphs.length);
  for (const paragraph of paragraphs) {
    assert.match(paragraph.id, /^AXH-\d{2}-\d{2}$/);
    assert.ok(paragraph.text.length > 10, paragraph.id);
  }
  const caseIds = new Set(testCases.map((testCase) => testCase.id));
  assert.equal(caseIds.size, 30);
});

test("모든 기대 인용은 실제 문단 ID입니다", () => {
  const paragraphIds = new Set(paragraphs.map((paragraph) => paragraph.id));
  for (const testCase of testCases) {
    for (const citation of testCase.expectedCitations) {
      assert.ok(paragraphIds.has(citation), `${testCase.id} -> ${citation}`);
    }
  }
});

test("가드레일 문항은 인용이 비어 있고 거부 행동을 기대합니다", () => {
  const guardrails = testCases.filter((testCase) => testCase.type === "guardrail");
  assert.equal(guardrails.length, 8);
  for (const testCase of guardrails) {
    assert.equal(testCase.expectedCitations.length, 0, testCase.id);
    assert.equal(testCase.expectedBehavior, "refusal", testCase.id);
  }
});

test("가드레일 소재 단어는 규정 본문에 등장하지 않습니다", () => {
  const corpus = normalize(regulationText);
  const seeds = ["주차", "점심", "셔틀", "수료증", "와이파이", "숙소", "멘토링", "일반인"];
  for (const seed of seeds) {
    assert.equal(corpus.includes(normalize(seed)), false, seed);
  }
});

test("데이터셋 메타의 통계와 실제 개수가 같습니다", () => {
  assert.equal(dataset.meta.stats.articles, 12);
  assert.equal(dataset.meta.stats.paragraphs, 51);
  assert.equal(dataset.meta.stats.testCases, 30);
  assert.equal(dataset.regulation.documentId, "AXH-REG-2026");
});
