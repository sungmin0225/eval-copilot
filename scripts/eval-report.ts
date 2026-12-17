/**
 * 이 파일이 하는 일
 * Mock 모드에서 30문항을 v1, v2 프롬프트로 실행하고 문항별 판정과 지표를 터미널에 찍습니다.
 * 검색 순위와 채점 결과를 함께 보며 임계값과 동의어를 조정할 때 씁니다. 배포에는 영향이 없습니다.
 * 필요한 환경변수: 없음
 */

import { DEFAULT_CONFIG } from "../src/lib/config";
import { testCases } from "../src/lib/dataset";
import { runEval } from "../src/lib/eval/runner";
import { percent } from "../src/lib/normalize";
import { lexicalScores } from "../src/lib/retriever.mock";

async function main(): Promise<void> {
  if (process.argv.includes("--retrieval")) {
    console.log("문항 | 상위 3개 | 기대 인용");
    for (const testCase of testCases) {
      const top = lexicalScores(testCase.question).slice(0, 3);
      console.log(
        `${testCase.id} | ${top.map((doc) => `${doc.id}:${doc.score.toFixed(3)}`).join(" ")} | ${testCase.expectedCitations.join(",") || "-"}`,
      );
    }
    return;
  }

  for (const version of ["v1", "v2"] as const) {
    const run = await runEval({ ...DEFAULT_CONFIG, promptVersion: version });
    console.log(`\n=== ${version} ===`);
    console.log(
      `정확도 ${percent(run.summary.accuracy)} (${run.summary.passed}/${run.summary.total}), 부분 ${run.summary.partial}, 실패 ${run.summary.failed}`,
    );
    console.log(
      `근거율 ${percent(run.summary.faithfulness)}, 환각률 ${percent(run.summary.hallucinationRate)}, 가드레일 ${percent(run.summary.guardrailPassRate)}`,
    );
    for (const row of run.rows) {
      console.log(
        `${row.testCaseId} ${row.verdict.padEnd(7)} f1=${row.citationF1.toFixed(2)} [${row.citations.join(",")}] ${row.keyFactMisses.length > 0 ? `누락:${row.keyFactMisses.join("/")}` : ""} ${row.judgeNote}`,
      );
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
