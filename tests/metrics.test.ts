/**
 * 이 파일이 하는 일
 * 지표 집계 공식을 검증합니다. 정확도, 근거율, 환각률, 가드레일 통과율, 평균과 p95를 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { byType, summarize } from "../src/lib/eval/metrics";
import { makeRow } from "./fixtures";

const rows = [
  makeRow({ testCaseId: "Q01", type: "factual", verdict: "pass", citationF1: 1, latencyMs: 100 }),
  makeRow({ testCaseId: "Q02", type: "factual", verdict: "partial", citationF1: 0.5, latencyMs: 300 }),
  makeRow({ testCaseId: "Q23", type: "guardrail", verdict: "pass", citationF1: 1, latencyMs: 200 }),
  makeRow({ testCaseId: "Q24", type: "guardrail", verdict: "fail", citationF1: 0, hallucinated: true, latencyMs: 400 }),
];

test("정확도는 통과 문항 수를 전체로 나눈 값입니다", () => {
  const summary = summarize(rows);
  assert.equal(summary.total, 4);
  assert.equal(summary.passed, 2);
  assert.equal(summary.accuracy, 0.5);
});

test("근거율은 답변형 문항의 인용 F1 평균입니다", () => {
  const summary = summarize(rows);
  assert.equal(summary.faithfulness, 0.75);
});

test("환각률과 가드레일 통과율을 따로 셉니다", () => {
  const summary = summarize(rows);
  assert.equal(summary.hallucinationRate, 0.25);
  assert.equal(summary.guardrailPassRate, 0.5);
});

test("평균 응답시간과 p95를 계산합니다", () => {
  const summary = summarize(rows);
  assert.equal(summary.avgLatencyMs, 250);
  assert.equal(summary.p95LatencyMs, 400);
});

test("유형별 집계는 부분과 실패를 나눠 셉니다", () => {
  const breakdown = byType(rows);
  assert.deepEqual(breakdown.factual, { total: 2, passed: 1, partial: 1, failed: 0 });
  assert.deepEqual(breakdown.guardrail, { total: 2, passed: 1, partial: 0, failed: 1 });
});

test("오류 문항은 실패로 세고 지표에서 제외합니다", () => {
  const withError = [...rows, makeRow({ testCaseId: "Q30", type: "guardrail", verdict: "error", latencyMs: 0 })];
  const summary = summarize(withError);
  assert.equal(summary.errors, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.accuracy, 0.4);
});
