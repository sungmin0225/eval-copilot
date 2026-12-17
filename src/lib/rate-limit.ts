/**
 * 이 파일이 하는 일
 * 같은 출처에서 분당 요청 수를 제한합니다. 서버 메모리에만 남기며 저장하지 않습니다.
 * 서버리스 환경에서는 인스턴스마다 따로 세어질 수 있어 최소한의 방어선으로만 씁니다.
 * 필요한 환경변수: 없음
 */

import { LIMITS } from "./config";

const buckets = new Map<string, number[]>();

export function allowRequest(key: string, now: number = Date.now()): boolean {
  const windowStart = now - 60_000;
  const recent = (buckets.get(key) ?? []).filter((stamp) => stamp > windowStart);
  if (recent.length >= LIMITS.requestsPerMinute) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 500) {
    for (const [bucketKey, stamps] of buckets) {
      if (stamps.every((stamp) => stamp <= windowStart)) buckets.delete(bucketKey);
    }
  }
  return true;
}
