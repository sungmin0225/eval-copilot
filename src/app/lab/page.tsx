/**
 * 이 파일이 하는 일
 * 화면 ③ A/B 실험실 페이지입니다. 서버 키 유무만 확인해 클라이언트에 넘깁니다.
 * 필요한 환경변수: GEMINI_API_KEY (있는지 여부만 사용)
 */

import { LabClient } from "@/components/lab/lab-client";
import { MODEL_OPTIONS, hasGeminiKey } from "@/lib/config";

export default function LabPage() {
  return <LabClient liveAvailable={hasGeminiKey()} modelOptions={MODEL_OPTIONS} />;
}
