/**
 * 이 파일이 하는 일
 * 일괄 실행기와 A/B 비교를 검증합니다. 문항 선택, 동시 실행, 지표 승자 판정을 확인합니다.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CONFIG } from "../src/lib/config";
import { runEval, selectCases } from "../src/lib/eval/runner";
import { compareRuns } from "../src/lib/experiments";

test("문항 ID를 주면 그 문항만 실행합니다", async () => {
  const run = await runEval({ ...DEFAULT_CONFIG, promptVersion: "v2" }, ["Q01", "Q23"]);
  assert.equal(run.rows.length, 2);
  assert.deepEqual(run.rows.map((row) => row.testCaseId), ["Q01", "Q23"]);
  assert.equal(run.summary.total, 2);
});

test("문항을 주지 않으면 30문항을 실행합니다", () => {
  assert.equal(selectCases(null).length, 30);
});

test("같은 실행은 같은 판정을 냅니다", async () => {
  const first = await runEval({ ...DEFAULT_CONFIG, promptVersion: "v2" }, ["Q13", "Q16", "Q17"]);
  const second = await runEval({ ...DEFAULT_CONFIG, promptVersion: "v2" }, ["Q13", "Q16", "Q17"]);
  assert.deepEqual(
    first.rows.map((row) => [row.testCaseId, row.verdict]),
    second.rows.map((row) => [row.testCaseId, row.verdict]),
  );
  assert.equal(first.summary.accuracy, 1);
});

test("v2는 v1보다 정확도가 높고 환각률이 낮습니다", async () => {
  const a = await runEval({ ...DEFAULT_CONFIG, promptVersion: "v1" });
  const b = await runEval({ ...DEFAULT_CONFIG, promptVersion: "v2" });
  const comparison = compareRuns(a, b);

  const accuracy = comparison.metrics.find((metric) => metric.key === "accuracy");
  const hallucination = comparison.metrics.find((metric) => metric.key === "hallucinationRate");
  const guardrail = comparison.metrics.find((metric) => metric.key === "guardrailPassRate");

  assert.ok(accuracy && accuracy.b > accuracy.a, "정확도는 B가 높아야 합니다");
  assert.ok(hallucination && hallucination.b < hallucination.a, "환각률은 B가 낮아야 합니다");
  assert.equal(guardrail?.b, 1);
  assert.ok(comparison.changedCount > 0);
  assert.equal(comparison.diffs.length, 30);
});
