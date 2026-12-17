/**
 * 이 파일이 하는 일
 * 어휘 검색기가 기대 문단을 상위로 올리는지 확인합니다. 사실 확인 문항과 가드레일 문항을 함께 봅니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { lexicalScores, lexicalSearch } from "../src/lib/retriever.mock";

test("본선 일시 질문은 제2조 제1항을 찾습니다", () => {
  const [top] = lexicalSearch("해커톤 본선은 언제, 어디서 열리나요?", 3);
  assert.equal(top.id, "AXH-02-01");
});

test("데이터셋 삭제 질문은 제10조 제1항을 찾습니다", () => {
  const [top] = lexicalSearch("제공받은 가상 기업 데이터셋은 언제까지 삭제해야 하나요?", 3);
  assert.equal(top.id, "AXH-10-01");
});

test("상금 세후 질문은 제7조 문단을 찾습니다", () => {
  const top = lexicalSearch("대상을 받으면 세금을 떼고 실제로 받는 금액은 얼마인가요?", 3).map((doc) => doc.id);
  assert.ok(top.includes("AXH-07-01"));
  assert.ok(top.includes("AXH-07-04"));
});

test("같은 질문에는 항상 같은 순위가 나옵니다", () => {
  const first = lexicalScores("심사 결과에 이의가 있으면 언제까지 신청할 수 있나요?");
  const second = lexicalScores("심사 결과에 이의가 있으면 언제까지 신청할 수 있나요?");
  assert.deepEqual(first, second);
  assert.equal(first[0].id, "AXH-11-05");
});

test("규정에 없는 소재를 묻는 질문은 점수가 낮습니다", () => {
  const offTopic = lexicalSearch("행사장 현장 와이파이 속도가 충분한가요?", 1)[0];
  const onTopic = lexicalSearch("IR 데모데이 발표 시간은 팀당 얼마나 주어지나요?", 1)[0];
  assert.ok(offTopic.score < onTopic.score, `${offTopic.score} < ${onTopic.score}`);
});
