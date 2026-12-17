/**
 * 이 파일이 하는 일
 * 화면 ② Eval 대시보드 페이지입니다. 문항 목록과 기본 설정을 서버에서 준비해 넘깁니다.
 * 필요한 환경변수: 없음
 */

import { EvalClient } from "@/components/eval/eval-client";
import { DEFAULT_CONFIG, hasGeminiKey } from "@/lib/config";
import { datasetStats, testCases } from "@/lib/dataset";

export default function EvalPage() {
  return (
    <EvalClient
      defaultConfig={{ ...DEFAULT_CONFIG, promptVersion: "v2" }}
      testCaseIds={testCases.map((testCase) => testCase.id)}
      byTypeTotals={datasetStats.byType}
      liveAvailable={hasGeminiKey()}
    />
  );
}
