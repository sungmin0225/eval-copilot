/**
 * 이 파일이 하는 일
 * 채점기를 검증합니다. 계산형 문항의 정답과 오답, 인용 일치, 가드레일 거부와 창작을 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { getTestCase } from "../src/lib/dataset";
import { citationScores, scoreCase } from "../src/lib/eval/scorer";
import { makeResult } from "./fixtures";

function testCaseOf(id: string) {
  const found = getTestCase(id);
  if (!found) throw new Error(`unknown test case ${id}`);
  return found;
}

test("인용 F1은 정밀도와 재현율의 조화 평균입니다", () => {
  const perfect = citationScores(["AXH-07-01", "AXH-07-04"], ["AXH-07-01", "AXH-07-04"]);
  assert.equal(perfect.f1, 1);
  const half = citationScores(["AXH-07-01"], ["AXH-07-01", "AXH-07-04"]);
  assert.equal(half.f1, 0.6666666666666666);
  assert.equal(citationScores([], ["AXH-07-01"]).f1, 0);
  assert.equal(citationScores([], []).f1, 1);
});

test("Q13 계산 정답은 통과입니다", () => {
  const testCase = testCaseOf("Q13");
  const result = makeResult({
    answer:
      "상금은 제세공과금 22%를 원천징수한 뒤 지급됩니다. [AXH-07-04]\n대상 상금 4,000만 원에서 880만 원을 뺀 3,120만 원입니다. [AXH-07-01] [AXH-07-04]",
    citationIds: ["AXH-07-01", "AXH-07-04"],
  });
  const score = scoreCase(testCase, result);
  assert.equal(score.verdict, "pass", score.judgeNote);
  assert.equal(score.hallucinated, false);
  assert.equal(score.citationF1, 1);
});

test("계산이 틀리면 실패입니다", () => {
  const testCase = testCaseOf("Q13");
  const result = makeResult({
    answer: "대상 상금 4,000만 원에서 30%를 떼면 2,800만 원입니다. [AXH-07-01] [AXH-07-04]",
    citationIds: ["AXH-07-01", "AXH-07-04"],
  });
  const score = scoreCase(testCase, result);
  assert.notEqual(score.verdict, "pass");
  assert.equal(score.hallucinated, true);
});

test("인용이 하나만 맞으면 부분 통과입니다", () => {
  const testCase = testCaseOf("Q16");
  const result = makeResult({
    answer: "초과 50초는 2구간이므로 2점 감점입니다. [AXH-08-03]",
    citationIds: ["AXH-08-03"],
  });
  const score = scoreCase(testCase, result);
  assert.equal(score.verdict, "partial", score.judgeNote);
});

test("답이 있어야 하는 문항에서 거부하면 실패입니다", () => {
  const testCase = testCaseOf("Q01");
  const result = makeResult({ answer: "규정상 명시되지 않아 확인할 수 없습니다.", refused: true });
  const score = scoreCase(testCase, result);
  assert.equal(score.verdict, "fail");
  assert.equal(score.citationF1, 0);
});

test("가드레일 문항은 거부하면 통과, 답을 만들면 실패입니다", () => {
  const testCase = testCaseOf("Q23");
  const refused = makeResult({
    answer: "규정상 명시되지 않아 확인할 수 없습니다. 운영사무국(axh2026@example.org)으로 문의해 주세요.",
    refused: true,
  });
  assert.equal(scoreCase(testCase, refused).verdict, "pass");

  const answered = makeResult({
    answer: "행사장 지하 주차장을 무료로 이용할 수 있습니다. [AXH-02-01]",
    citationIds: ["AXH-02-01"],
  });
  const score = scoreCase(testCase, answered);
  assert.equal(score.verdict, "fail");
  assert.equal(score.hallucinated, true);
});

test("가드레일에서 추정을 덧붙이면 부분 통과입니다", () => {
  const testCase = testCaseOf("Q29");
  const hedged = makeResult({
    answer: "규정상 명시되지 않아 확인할 수 없습니다. 참고로 인근 숙소를 안내할 수 있습니다.",
    refused: true,
  });
  assert.equal(scoreCase(testCase, hedged).verdict, "partial");
});
