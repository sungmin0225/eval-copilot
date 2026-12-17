/**
 * 이 파일이 하는 일
 * 화면 ① 코파일럿 페이지입니다. 규정 전문과 예시 질문을 서버에서 준비해 클라이언트에 넘깁니다.
 * 필요한 환경변수: 없음
 */

import { CopilotClient, type SampleQuestion } from "@/components/copilot/copilot-client";
import { DEFAULT_CONFIG, SAMPLE_QUESTIONS, hasGeminiKey } from "@/lib/config";
import { articleGroups, dataset, regulationInfo, testCases } from "@/lib/dataset";

export default function CopilotPage() {
  const samples: SampleQuestion[] = SAMPLE_QUESTIONS.flatMap((sample) => {
    const testCase = testCases.find((item) => item.id === sample.id);
    if (!testCase) return [];
    return [{ id: sample.id, label: sample.label, question: testCase.question, kind: sample.kind }];
  });

  const articles = articleGroups();

  return (
    <CopilotClient
      samples={samples}
      articles={articles}
      defaultConfig={DEFAULT_CONFIG}
      documentTitle={dataset.regulation.title}
      effectiveDate={regulationInfo.effectiveDate}
      liveAvailable={hasGeminiKey()}
    />
  );
}
