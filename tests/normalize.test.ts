/**
 * 이 파일이 하는 일
 * 숫자와 단위, 핵심 사실 정규화를 검증합니다. "3,120만 원"과 "3120만원"을 같은 값으로 보는지,
 * 요일 표기가 붙은 날짜가 같은 사실로 인정되는지 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { keyFactMatch, normalize, numbersOf, stripParticles } from "../src/lib/normalize";

test("쉼표와 공백을 걷어 내면 같은 문자열이 됩니다", () => {
  assert.equal(normalize("3,120만 원"), "3120만원");
  assert.equal(normalize("3,120만 원"), normalize("3120만원"));
});

test("요일 표기는 비교에서 제외합니다", () => {
  assert.equal(normalize("2026년 11월 20일(금) 09:00"), "2026년11월20일09:00");
});

test("조사와 어미를 떼어 냅니다", () => {
  assert.equal(stripParticles("팀원이"), "팀원");
  assert.equal(stripParticles("마감은"), "마감");
  assert.equal(stripParticles("구성해야"), "구성");
  assert.equal(stripParticles("결과에"), "결과");
  assert.equal(stripParticles("법인"), "법인");
});

test("핵심 사실은 표현이 달라도 같은 값이면 충족입니다", () => {
  assert.equal(keyFactMatch("실수령 3,120만 원", "세후 금액은 3120만원입니다."), true);
  assert.equal(keyFactMatch("11월 21일 18:00", "2026년 11월 21일(토) 18:00까지 개최한다."), true);
  assert.equal(keyFactMatch("대표자 변경 불가", "대표자는 변경할 수 없습니다."), true);
  assert.equal(keyFactMatch("11쪽부터 심사 미반영", "11쪽부터는 심사에 반영하지 않는다."), true);
});

test("수치가 다르면 충족이 아닙니다", () => {
  assert.equal(keyFactMatch("4,000만 원", "세후 금액은 3,120만 원입니다."), false);
  assert.equal(keyFactMatch("11월 9일 17:00", "결과는 11월 12일 17:00에 통보한다."), false);
});

test("수치 추출은 단위가 붙은 값과 시각만 남깁니다", () => {
  const values = numbersOf("대상 4,000만 원에서 22%를 떼고 3,120만 원, 13:00, 1인당 109만 2천 원");
  assert.ok(values.includes("4000만원"));
  assert.ok(values.includes("22%"));
  assert.ok(values.includes("3120만원"));
  assert.ok(values.includes("13:00"));
  assert.ok(values.includes("109만2천원"));
  assert.equal(values.includes("1"), false);
});
