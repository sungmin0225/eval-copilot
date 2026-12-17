/**
 * 이 파일이 하는 일
 * 한국어 텍스트와 숫자를 채점 가능한 형태로 정규화합니다.
 * "3,120만 원"과 "3120만원"을 같은 값으로 보고, 요일 표기나 조사를 떼어 냅니다.
 * 핵심 사실(keyFacts)이 답변이나 인용 문단 안에서 확인되는지 판정하는 함수도 여기에 있습니다.
 * 필요한 환경변수: 없음
 */

import { conceptVariants } from "./eval/lexicon";

const WEEKDAY = /\((?:월|화|수|목|금|토|일)\)/g;
const DECORATION = /[,\u00B7\u2022\u2027\u30FB]/g;

/** 비교용으로 공백과 구두점, 요일 표기를 걷어 낸 문자열을 만듭니다. */
export function normalize(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(WEEKDAY, "")
    .replace(DECORATION, "")
    .replace(/[\s\u00A0\u3000]+/g, "")
    .replace(/[「」『』"'“”‘’`[\]{}<>()]/g, "");
}

/** 어절 끝에 붙은 조사를 떼어 냅니다. 세 글자 이상일 때만 동작합니다. */
const PARTICLES = [
  "으로서부터",
  "해야",
  "하며",
  "하고",
  "하는",
  "하면",
  "하여",
  "해서",
  "한다",
  "된다",
  "되면",
  "인지",
  "인가",
  "려는데",
  "는데",
  "면",
  "한",
  "할",
  "된",
  "될",
  "든",
  "으로서",
  "으로부터",
  "에서부터",
  "이라고는",
  "이라서",
  "이라면",
  "이므로",
  "에서도",
  "에게서",
  "으로는",
  "까지는",
  "부터는",
  "이라고",
  "이라는",
  "에서는",
  "에게는",
  "했습니다",
  "합니다",
  "됩니다",
  "입니다",
  "였다",
  "이다",
  "에서",
  "에게",
  "으로",
  "까지",
  "부터",
  "보다",
  "처럼",
  "만큼",
  "라고",
  "이나",
  "라도",
  "지만",
  "한테",
  "께서",
  "에는",
  "에도",
  "이랑",
  "으로",
  "이며",
  "은",
  "는",
  "이",
  "가",
  "을",
  "를",
  "의",
  "에",
  "도",
  "만",
  "과",
  "와",
  "로",
  "며",
  "나",
];

const PROTECTED = new Set(["법인", "개인", "원인", "요인", "상인", "주인", "이의", "상금", "비용"]);

export function stripParticles(token: string): string {
  if (PROTECTED.has(token)) return token;
  let current = token;
  for (let pass = 0; pass < 2; pass += 1) {
    let trimmed = false;
    for (const suffix of PARTICLES) {
      const minLength = suffix.length >= 2 ? suffix.length + 1 : 3;
      if (current.length >= minLength && current.endsWith(suffix)) {
        current = current.slice(0, -suffix.length);
        trimmed = true;
        break;
      }
    }
    if (!trimmed || current.length < 1) break;
  }
  return current;
}

const STOPWORDS = new Set([
  "의",
  "및",
  "후",
  "때",
  "것",
  "수",
  "등",
  "그",
  "이",
  "저",
  "위",
  "중",
  "대한",
  "관련",
  "경우",
  "때문에",
  "어떻게",
  "얼마",
  "언제",
  "어디",
  "누구",
  "무엇",
  "인가요",
  "있나요",
  "하나요",
  "되나요",
  "받나요",
  "주나요",
  "가나요",
  "알려주나요",
  "있을까요",
  "있",
  "없",
  "하",
  "되",
  "받",
  "주",
  "보",
  "넘기",
  "나가",
  "바꾸",
  "알",
  "모르",
  "같",
  "싶",
  "어떻",
]);

/** 검색과 채점에 쓰는 어절 목록을 만듭니다. */
export function tokenize(text: string): string[] {
  const cleaned = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(WEEKDAY, "")
    .replace(DECORATION, " ")
    .replace(/[^\p{L}\p{N}\s%:.]/gu, " ");

  const tokens: string[] = [];
  for (const piece of cleaned.split(/\s+/)) {
    if (!piece) continue;
    for (const part of piece.split(/[:.]/)) {
      if (!part) continue;
      const stripped = stripParticles(part);
      if (!stripped) continue;
      if (STOPWORDS.has(stripped)) continue;
      if (stripped.length < 1) continue;
      tokens.push(stripped);
    }
  }
  return tokens;
}

const UNIT_PATTERN =
  "만\\s*원|천\\s*원|억\\s*원|원|%|점|명|분|초|시간|일|월|년|시|쪽|장|팀|개|회|구간|세|호|주";

/** 답변에 등장한 수치를 "값+단위" 형태로 뽑습니다. 단위가 없는 숫자와 인용 ID는 제외합니다. */
export function numbersOf(text: string): string[] {
  const cleaned = text.replace(/\[?AXH-\d{2}-\d{2}\]?/g, " ");
  const found = new Set<string>();

  // "109만 2천 원"처럼 만과 천이 붙은 금액을 먼저 한 덩어리로 읽습니다.
  const compound = /(\d[\d,]*)\s*만\s*(\d+)\s*천\s*원/g;
  const withoutCompound = cleaned.replace(compound, (_match, man: string, cheon: string) => {
    found.add(`${man.replace(/,/g, "")}만${cheon}천원`);
    return " ";
  });

  const timePattern = /\d{1,2}:\d{2}/g;
  for (const match of withoutCompound.match(timePattern) ?? []) found.add(match);

  const numberPattern = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})`, "g");
  let current = numberPattern.exec(withoutCompound);
  while (current !== null) {
    const value = current[1].replace(/,/g, "");
    const unit = current[2].replace(/\s+/g, "");
    found.add(`${value}${unit}`);
    current = numberPattern.exec(withoutCompound);
  }
  return [...found];
}

function numericCore(token: string): string | null {
  const match = token.match(/^\d[\d,]*(?:\.\d+)?/);
  return match ? match[0].replace(/,/g, "") : null;
}

/**
 * 핵심 사실 하나가 주어진 근거 글에서 확인되는지 봅니다.
 * 1) 정규화 문자열에 그대로 들어 있으면 충족
 * 2) 수치가 포함된 사실은 모든 수치가 확인되어야 충족
 * 3) 나머지 어절은 동의어 사전과 함께 절반 이상 겹치면 충족
 */
export function keyFactMatch(keyFact: string, haystack: string): boolean {
  const hay = normalize(haystack);
  const target = normalize(keyFact);
  if (!target) return true;
  if (hay.includes(target)) return true;

  const tokens = keyFact
    .split(/\s+/)
    .map((piece) => stripParticles(normalize(piece)))
    .filter((piece) => piece.length > 0 && !STOPWORDS.has(piece));

  let totalWeight = 0;
  let hitWeight = 0;
  let numericTotal = 0;
  let numericHit = 0;

  for (const token of tokens) {
    const numeric = numericCore(token);
    const weight = numeric ? 2 : 1;
    totalWeight += weight;
    const variants = conceptVariants(token);
    const matched =
      hay.includes(token) ||
      (numeric ? hay.includes(numeric) : false) ||
      variants.some((variant) => hay.includes(variant));
    if (matched) hitWeight += weight;
    if (numeric) {
      numericTotal += 1;
      if (matched) numericHit += 1;
    }
  }

  if (totalWeight === 0) return hay.includes(target);
  if (numericTotal > 0 && numericHit < numericTotal) return false;
  return hitWeight / totalWeight >= 0.5;
}

/** 0.8666 -> "86.7%" */
export function percent(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "-";
  return `${(value * 100).toFixed(digits)}%`;
}

/** 문자열에서 처음 나오는 숫자를 읽습니다. */
export function firstNumber(text: string): number | null {
  const match = text.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}
