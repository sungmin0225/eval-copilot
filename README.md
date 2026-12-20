# Eval Copilot

행사 운영 규정집을 근거로 **인용이 붙은 답변**을 만들고, 규정에 없는 질문은 **답을 거부**하며,
그 품질을 **30문항 일괄 평가**와 **A/B 실험**으로 수치화하는 웹앱입니다.

기존 행사 운영 도구 모음(event-ops-platform)의 마지막 반복 업무인 "규정 문의 응대"를 맡는 다섯 번째 모듈로 기획했고,
독립 배포가 가능하도록 별도 저장소로 만들었습니다.

- 규정 문서: `AXH-REG-2026` 가상 규정집, 12조 51항
- 평가셋: `axh-eval-2026-v1`, 30문항(사실 12, 복합 추론 10, 가드레일 8)
- 스택: Next.js 16(App Router), React 19, TypeScript, Tailwind CSS 4, `@google/genai`

> 저장소의 모든 규정, 일정, 상금, 기관명, 이메일은 가상 데이터입니다. 실제 고객사 정보나 개인정보는 쓰지 않습니다.

## 화면

| 경로 | 화면 | 하는 일 |
| --- | --- | --- |
| `/` | 근거 기반 FAQ 코파일럿 | 규정 검색, 인용이 붙은 답변, 인용 칩 클릭 시 원문 하이라이트, 규정에 없는 질문 거부 |
| `/eval` | Eval 대시보드 | 30문항 일괄 실행, KPI 4종, 유형별 통과율, 문항별 상세 아코디언, CSV 내보내기, 실행 이력 |
| `/lab` | 프롬프트 및 모델 A/B 실험실 | 프롬프트 v1과 v2, temperature, topK 비교, 지표별 승자, 문항별 diff |

### 1. 근거 기반 코파일럿

- 질문을 넣으면 규정 51개 항에서 근거를 찾아 **인용 ID가 붙은 답변**을 만듭니다.
- 답변 안의 `[AXH-07-04]` 칩을 누르면 오른쪽 규정 원문 패널이 해당 문단으로 스크롤하고 강조합니다.
- 규정에 없는 질문(주차, 점심, 셔틀, 수료증, 와이파이, 숙소, 멘토링, 일반인 입장)은
  `규정상 확인 불가` 응답과 함께 운영사무국 문의처만 안내합니다. 참고 조항은 접힌 상태로만 노출합니다.
- 예시 질문 칩으로 사실 확인, 복합 계산, 규정에 없는 질문 세 가지 상태를 바로 볼 수 있습니다.

### 2. Eval 대시보드

- 30문항을 5문항씩 6번 나눠 실행하며 진행 상황을 보여 줍니다.
- KPI 4종: 정확도, 근거율(citation F1 평균), 환각률, 평균 응답시간(p95 함께 표시)
- 목표치는 정확도 85% 이상, 근거율 90% 이상, 환각률 5% 이하, 평균 응답시간 4000ms 이하이고
  카드마다 달성 여부를 색과 문구로 함께 표시합니다.
- 유형별(사실 확인, 복합 추론, 가드레일) 통과율 막대, 판정과 유형 필터, 문항별 상세(기대 답안, 루브릭,
  핵심 사실 체크, 실제 응답, 인용 대조, 환각 플래그)를 제공합니다.
- 실행 이력은 브라우저 저장소에 최근 5건만 남기고, 이전 실행 대비 변화와 CSV, JSON 내보내기를 지원합니다.

### 3. A/B 실험실

- A(기준선)와 B(가설)의 프롬프트 버전, 모델, temperature, topK를 각각 정해 같은 30문항을 두 번 실행합니다.
- 지표별 승자와 변화량, 문항별 판정과 인용 F1, 응답시간 변화를 나란히 보여 주고 "판정이 바뀐 문항만" 필터를 제공합니다.
- 실험 이력은 최근 5건을 브라우저에 남깁니다.

## 듀얼 엔진: Mock과 Live

| 구분 | 조건 | 검색 | 생성 | 특징 |
| --- | --- | --- | --- | --- |
| Mock | `GEMINI_API_KEY` 없음 | 조사와 어미를 뗀 어휘 검색(TF-IDF와 BM25 혼합 점수) | 규칙 기반 합성기(인용 발췌, 계산, 거부) | 키 없이 결정적으로 동작. 응답 시간은 합성 값 |
| Live | `GEMINI_API_KEY` 있음 | `gemini-embedding-001` 임베딩 코사인 유사도 | `gemini-3.5-flash-lite` JSON 스키마 출력 | 실패하면 Mock으로 자동 폴백하고 경고를 남김 |

- 화면 상단 배지가 현재 모드를 항상 표시합니다(`MOCK MODE` 또는 `GEMINI LIVE`).
- API 키는 서버 환경 변수에서만 읽습니다. 브라우저로 내보내지 않고, 응답이나 오류 메시지에도 포함하지 않습니다.
- Mock 모드의 수치는 실제 모델 품질이 아니라 파이프라인과 평가 기준선입니다.

## Mock 모드 실측 기준선

같은 30문항을 프롬프트 v1과 v2로 실행한 결과입니다(규칙 채점, Mock 모드).

| 지표 | v1 간결 지시 | v2 근거 강제 | 목표 |
| --- | --- | --- | --- |
| 정확도 | 50.0% (15/30, 부분 5, 실패 10) | **90.0%** (27/30, 부분 3, 실패 0) | 85% 이상 |
| 근거율(인용 F1 평균) | 78.0% | 86.4% | 90% 이상 |
| 환각률 | 26.7% | **0.0%** | 5% 이하 |
| 가드레일 통과율 | 0.0% (0/8) | **100%** (8/8) | 100% |
| 평균 응답시간 | 196ms | 226ms | 4000ms 이하 |
| p95 응답시간 | 253ms | 429ms | - |

- v2는 거부 규칙과 계산 규칙을 프롬프트에 명시한 설정입니다. 가드레일 8문항을 모두 거부로 처리했고
  계산형 4문항(상금 세후, 1인당 분배, 최종 점수, 제출 지연 감점)을 규정 수치로 계산했습니다.
- v1은 근거 문단 하나만 인용하고 거부 규칙이 없어, 규정에 없는 질문에도 비슷한 조항을 근거로 답합니다.
  그래서 가드레일 통과율 0%, 환각률 26.7%가 기준선으로 남습니다.
- 근거율이 목표(90%)에 못 미치는 이유는 어휘 검색이 문항 하나에 여러 조항이 필요한 경우
  (예: 지식재산권 귀속과 홍보 활용, 중복 소속 실격과 상금 반환) 두 번째 조항을 충분히 끌어오지 못하기 때문입니다.
  Live 모드의 임베딩 검색으로 보완할 지점입니다.

## 시작하기

```bash
npm install
cp .env.example .env.local   # 키를 넣지 않으면 Mock 모드로 동작합니다
npm run dev                  # http://localhost:3000
```

| 명령 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run lint` | ESLint |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 단위 테스트 51개(node:test) |
| `npm run eval:report` | 30문항을 v1, v2로 실행해 문항별 판정을 터미널에 출력 |
| `node scripts/build-embeddings.mjs` | 규정 문단 임베딩을 미리 계산해 `data/paragraph-embeddings.json`에 저장 |
| `node .test-build/scripts/eval-report.js --retrieval` | 질문별 검색 순위 확인 |

### 환경 변수

| 이름 | 필수 | 기본값 | 설명 |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | 아니오 | 없음 | 비어 있으면 Mock 모드. 값이 있으면 Live 모드 |
| `GEMINI_MODEL` | 아니오 | `gemini-3.5-flash-lite` | 생성 모델 |
| `GEMINI_MODEL_LITE` | 아니오 | `gemini-3.1-flash-lite` | A/B 비교용 경량 모델 |
| `GEMINI_EMBED_MODEL` | 아니오 | `gemini-embedding-001` | 검색 임베딩 모델 |

모델 ID는 시점에 따라 바뀔 수 있어 `src/lib/config.ts` 한 곳에서 관리합니다.
A/B 실험실의 모델 선택지도 같은 값(`MODEL_OPTIONS`)을 서버에서 넘겨받아 씁니다.

### 규정 문단 임베딩 미리 계산

무료 티어 임베딩 쿼터(분당 100건)를 아끼려고, 규정 문단 51개의 임베딩을 `data/paragraph-embeddings.json`에 미리 계산해 둡니다.
Live 검색은 이 파일을 먼저 읽고, 질문 1건만 임베딩하므로 콜드 스타트당 임베딩 요청이 51건에서 1건으로 줄어듭니다.
문단이나 `GEMINI_EMBED_MODEL`을 바꾸면 아래 명령으로 다시 만드세요(모델 이름이 파일과 다르면 서버가 그때그때 계산합니다).

```bash
node scripts/build-embeddings.mjs
```

## API

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/api/copilot/ask` | 질문 하나를 받아 근거 답변 또는 거부 응답을 돌려줍니다 |
| POST | `/api/eval/run` | 선택한 문항(기본 30문항)을 실행하고 KPI와 행별 결과를 돌려줍니다 |
| POST | `/api/experiments/compare` | 두 설정으로 같은 문항을 실행해 지표별 승자와 문항별 diff를 돌려줍니다 |
| GET | `/api/dataset` | 규정집과 평가셋을 열람합니다 |

요청 예시는 다음과 같습니다.

```bash
curl -X POST http://localhost:3000/api/copilot/ask \
  -H 'Content-Type: application/json' \
  -d '{"question":"대상을 받으면 세금을 떼고 실제로 받는 금액은 얼마인가요?","config":{"promptVersion":"v2"}}'
```

## 평가 방법론

1. **청크와 인용 단위를 같게**: 규정 각 항 1개가 검색 단위이자 인용 ID입니다(`AXH-조-항`).
2. **검색 전 판정**: 어휘 점수가 임계값보다 낮으면 모델을 부르지 않고 거부합니다.
3. **프롬프트 규칙**: v2는 근거 제한, 거부 형식, 계산 과정, 규정 밖 소재 금지, 인젝션 방어를 명시합니다.
4. **사후 검증**: 존재하지 않는 인용 제거, 거부 응답의 인용 제거, 규정에 없는 소재 강제 거부,
   인용에 없는 수치 탐지(계산 파생값은 허용).
5. **결정적 채점**: 핵심 사실 충족률(수치 일치, 동의어 사전, 어절 겹침)과 인용 F1로 판정합니다.
   부분 통과는 정확도에 포함하지 않습니다.
6. **지표**: 정확도, 근거율(답변형 문항의 citation F1 평균), 환각률, 가드레일 통과율, 평균과 p95 응답시간.

## 구조

```
src/app
  page.tsx                 화면 ① 코파일럿
  eval/page.tsx            화면 ② Eval 대시보드
  lab/page.tsx             화면 ③ A/B 실험실
  robots.ts                전체 크롤링 차단
  api/copilot/ask          단일 질문 API
  api/eval/run             일괄 평가 API
  api/experiments/compare  A/B 비교 API
  api/dataset              규정과 평가셋 열람
src/components             코파일럿, Eval, A/B 화면 컴포넌트
src/lib
  rag.ts                   검색, 근거 판정, 생성, 인용 검증 오케스트레이션
  retriever.mock.ts        어휘 검색
  retriever.live.ts        임베딩 검색
  providers/mock.ts        규칙 기반 합성기
  providers/gemini.ts      Gemini 어댑터
  calc.ts                  상금 세후, 1인당 분배, 최종 점수, 지연 감점 계산
  guardrails.ts            거부 판정, 인용 검증, 규정 밖 소재 차단
  eval/scorer.ts           문항 채점
  eval/metrics.ts          KPI 집계
  eval/runner.ts           일괄 실행
  experiments.ts           A/B 비교 집계
data/eval-test-dataset.json  규정집과 30문항
tests/                       단위 테스트
```

## 보안과 운영 규칙

- 보안 헤더: `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `X-Content-Type-Options: nosniff`,
  `X-Robots-Tag: noindex, nofollow`, `Permissions-Policy`로 카메라와 마이크, 위치 차단
- `robots.txt` 전체 차단, 메타데이터 `robots: { index: false, follow: false }`
- 질문은 300자까지, 빈 질문과 공백만 있는 질문은 400 오류
- 출처별 분당 10회 요청 제한(서버 메모리 기반)
- 모델 응답은 JSON 스키마로만 파싱하고 답변 길이를 1200자로 자릅니다
- 인용 ID는 `^AXH-\d{2}-\d{2}$` 형식만 데이터셋 문단과 매칭합니다
- 질문과 실행 기록은 브라우저 저장소에만 남고 서버에는 저장하지 않습니다

## 알려진 한계

- Mock 모드는 실제 모델 품질이 아니라 파이프라인 기준선입니다. temperature와 모델 차이는 Live에서만 반영됩니다.
- 어휘 검색은 한 질문에 여러 조항이 필요한 문항에서 두 번째 조항을 놓칠 수 있습니다. 그래서 근거율이 목표에 못 미칩니다.
- 규정 밖 소재 차단은 사건별 시드 목록(주차, 식사, 셔틀, 숙소, 수료증, 현장 시설, 멘토링, 일반인)과
  검색 임계값을 함께 씁니다. 목록에 없는 새 소재는 Live 모드의 임베딩 임계값과 프롬프트 규칙에 의존합니다.
- LLM 판정 보조는 넣지 않았습니다. 채점은 규칙 기반이며 `judgeNote`에 사유만 남깁니다.
- 실행 이력은 브라우저에만 있어 기기를 바꾸면 사라집니다.

## 배포(Vercel)

1. Vercel에서 이 저장소를 Import 합니다. 프레임워크는 Next.js로 자동 인식되고 빌드 명령은 `next build`입니다.
2. Project Settings의 Environment Variables에 `GEMINI_API_KEY`를 넣으면 Live 모드로 동작합니다.
   넣지 않으면 Mock 모드로 그대로 동작합니다.
3. 배포 후 `/`, `/eval`, `/lab` 세 화면과 `/api/copilot/ask`를 확인합니다.

```bash
# Vercel CLI를 쓰는 경우
vercel link
vercel env add GEMINI_API_KEY production
vercel --prod
```

무료 티어 한도에 닿으면 문항이 `오류`로 표시되고 요약에 미실행 문항 수가 남습니다.
무료 티어 API 키는 시점에 따라 `gemini-2.5-flash`나 `text-embedding-004`를 거부하고 `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-embedding-001`만 허용할 수 있습니다.
Vercel 환경 변수에 `GEMINI_MODEL`, `GEMINI_MODEL_LITE`, `GEMINI_EMBED_MODEL`을 함께 넣어 주세요.
