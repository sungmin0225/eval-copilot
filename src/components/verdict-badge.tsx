/**
 * 이 파일이 하는 일
 * 판정 배지를 그립니다. 통과, 부분, 실패, 오류를 색과 텍스트로 함께 보여 줍니다.
 * 필요한 환경변수: 없음
 */

import { VERDICT_CLASS, VERDICT_LABEL } from "@/lib/labels";
import type { Verdict } from "@/lib/types";

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`badge ${VERDICT_CLASS[verdict]}`}>{VERDICT_LABEL[verdict]}</span>;
}
