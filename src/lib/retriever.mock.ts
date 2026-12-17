/**
 * 이 파일이 하는 일
 * API 키 없이도 동작하는 어휘 기반 검색기입니다.
 * 형태소 분석기 없이 조사와 어미를 떼고, IDF 가중치와 동의어 확장, 수치 일치 보정으로 점수를 냅니다.
 * 점수는 0과 1 사이이며, 같은 질문에는 항상 같은 결과가 나옵니다.
 * 필요한 환경변수: 없음
 */

import { paragraphs } from "./dataset";
import { numbersOf, normalize, tokenize } from "./normalize";
import type { RetrievedDoc } from "./types";

interface IndexedDoc {
  id: string;
  text: string;
  normalized: string;
  termFrequency: Map<string, number>;
  vectorNorm: number;
  hasDate: boolean;
  hasMoney: boolean;
  hasCount: boolean;
  hasPlace: boolean;
}

const SYNONYMS: Record<string, string[]> = {
  금액: ["상금", "만원", "배분"],
  얼마: ["상금", "만원"],
  세금: ["제세공과금", "원천징수", "세후"],
  세후: ["제세공과금", "원천징수"],
  실수령: ["원천징수", "지급"],
  떼고: ["원천징수", "제세공과금"],
  실제: ["세후", "지급"],
  상금: ["시상", "상금", "배분"],
  상: ["시상", "상금"],
  대상: ["대상", "시상"],
  우수상: ["우수상", "상금"],
  최우수상: ["최우수상", "상금", "수상"],
  받아: ["지급", "받"],
  분량: ["쪽"],
  제한: ["쪽", "이내", "초과"],
  특별상: ["특별상", "ai", "시상"],
  구성: ["구성", "명으로"],
  사업계획서: ["사업계획서", "쪽"],
  인원: ["팀은", "구성", "대표자"],
  팀원: ["팀원", "팀은", "대표자"],
  팀: ["팀은", "팀원"],
  마감: ["마감", "접수"],
  신청: ["신청", "접수"],
  접수: ["접수", "신청"],
  서류: ["서류", "제출"],
  쪽: ["쪽", "사업계획서"],
  결과: ["결과", "통보"],
  통보: ["통보", "이메일"],
  발표: ["발표", "질의응답"],
  자료: ["발표자료", "pdf"],
  지식재산권: ["지식재산권", "귀속", "소스코드", "홍보"],
  저작권: ["지식재산권", "귀속", "소스코드"],
  결과물: ["결과물", "지식재산권", "소스코드"],
  데이터셋: ["데이터셋", "삭제"],
  데이터: ["데이터셋", "삭제"],
  이의: ["이의", "신청"],
  문의: ["문의", "운영사무국"],
  연락: ["문의", "운영사무국"],
  최종: ["최종", "합산"],
  점수: ["점수", "합산", "배점"],
  감점: ["감점", "초과"],
  실격: ["실격", "중복"],
  중복: ["중복", "실격"],
  취소: ["취소", "불이익", "제한"],
  불이익: ["불이익", "제한"],
  설립: ["설립", "법인"],
  법인: ["법인", "설립"],
  교체: ["교체", "변경"],
  변경: ["변경", "교체"],
  대표자: ["대표자", "변경"],
  장소: ["장소", "개최"],
  개최: ["개최", "장소"],
  등록: ["등록", "현장등록", "소속"],
  소속: ["소속", "등록"],
  도착: ["도착", "등록", "현장"],
  첫날: ["1일차", "등록"],
  과반수: ["과반수", "등록"],
  제출: ["제출", "마감"],
  삭제: ["삭제", "확인서"],
  상금액: ["상금", "배분"],
  수상: ["수상", "시상"],
  심사: ["심사", "배점"],
  배점: ["배점", "심사"],
  자격: ["자격", "참가"],
  참가: ["참가", "자격"],
};

const corpusParagraphs = paragraphs.map((paragraph) => paragraph.text);

/** 규정집 전체 어휘. 규정에 없는 소재인지 판단할 때 씁니다. */
export const corpusVocabulary = new Set<string>(paragraphs.flatMap((paragraph) => tokenize(paragraph.text)));

export const corpusText = corpusParagraphs.join(" ");

function buildIndex(): IndexedDoc[] {
  const raw = paragraphs.map((paragraph) => ({
    id: paragraph.id,
    text: paragraph.text,
    normalized: normalize(paragraph.text),
    termFrequency: countTerms(tokenize(paragraph.text)),
  }));

  const documentFrequency = new Map<string, number>();
  for (const doc of raw) {
    for (const term of doc.termFrequency.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }

  const total = raw.length;
  return raw.map((doc) => {
    let norm = 0;
    for (const term of doc.termFrequency.keys()) {
      const idf = idfOf(term, documentFrequency, total);
      norm += idf * idf;
    }
    return { ...doc, vectorNorm: Math.sqrt(norm) || 1, hasDate: /\d{1,2}월\s*\d{1,2}일|\d{1,2}:\d{2}/.test(doc.text), hasMoney: /만 원|%/.test(doc.text), hasCount: /\d+\s*명/.test(doc.text), hasPlace: /개최|센터|홀|장소/.test(doc.text) };
  });
}

function countTerms(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const token of tokens) {
    map.set(token, (map.get(token) ?? 0) + 1);
  }
  return map;
}

function idfOf(term: string, df: Map<string, number>, total: number): number {
  const frequency = df.get(term) ?? 0;
  return Math.log((total + 1) / (frequency + 1)) + 1;
}

const index = buildIndex();

const documentFrequency = (() => {
  const map = new Map<string, number>();
  for (const doc of index) {
    for (const term of doc.termFrequency.keys()) {
      map.set(term, (map.get(term) ?? 0) + 1);
    }
  }
  return map;
})();

interface QueryTerm {
  term: string;
  weight: number;
  exact: boolean;
}

const MEANINGFUL_SHORT = new Set(["명", "점", "분", "초", "원", "팀", "월", "일", "년"]);

function buildQuery(question: string): QueryTerm[] {
  const terms = new Map<string, QueryTerm>();
  for (const token of tokenize(question)) {
    if (token.length < 2 && !MEANINGFUL_SHORT.has(token)) continue;
    if (!terms.has(token)) terms.set(token, { term: token, weight: 1, exact: true });
    for (const synonym of SYNONYMS[token] ?? []) {
      const normalizedSynonym = normalize(synonym);
      if (!terms.has(normalizedSynonym)) {
        terms.set(normalizedSynonym, { term: normalizedSynonym, weight: 0.85, exact: false });
      }
    }
  }
  return [...terms.values()];
}

function partialMatch(doc: IndexedDoc, term: string): boolean {
  if (term.length < 2) return false;
  for (const docTerm of doc.termFrequency.keys()) {
    if (docTerm === term) continue;
    if (docTerm.length >= 2 && (docTerm.includes(term) || term.includes(docTerm))) return true;
  }
  return false;
}

const K1 = 1.2;
const B = 0.6;
const averageLength = index.reduce((total, doc) => total + doc.termFrequency.size, 0) / index.length;

interface QueryHints {
  date: boolean;
  money: boolean;
  count: boolean;
  place: boolean;
}

function hintsOf(question: string): QueryHints {
  return {
    date: /언제|일시|날짜|기한|마감|며칠/.test(question),
    money: /얼마|금액|상금|비용|세금/.test(question),
    count: /몇\s*명|인원|몇\s*개|몇\s*팀/.test(question),
    place: /어디|장소|어디서/.test(question),
  };
}

function scoreDoc(doc: IndexedDoc, queryTerms: QueryTerm[], questionNumbers: string[], hints: QueryHints): number {
  let matched = 0;
  let mass = 0;
  let exactHits = 0;
  const lengthFactor = K1 * (1 - B + (B * doc.termFrequency.size) / averageLength);

  for (const queryTerm of queryTerms) {
    const idf = idfOf(queryTerm.term, documentFrequency, index.length);
    const weighted = queryTerm.weight * idf;
    mass += weighted;
    const tf = doc.termFrequency.get(queryTerm.term) ?? 0;
    if (tf > 0) {
      matched += weighted * ((tf * (K1 + 1)) / (tf + lengthFactor));
      if (queryTerm.exact) exactHits += 1;
    } else if (partialMatch(doc, queryTerm.term)) {
      matched += weighted * 0.35;
    }
  }

  const coverage = mass === 0 ? 0 : matched / mass;
  const keywordBonus = Math.min(0.06, exactHits * 0.01);
  const numberBonus = Math.min(0.08, questionNumbers.filter((value) => doc.normalized.includes(value)).length * 0.02);
  let hintBonus = 0;
  if (hints.date && doc.hasDate) hintBonus += 0.02;
  if (hints.money && doc.hasMoney) hintBonus += 0.015;
  if (hints.count && doc.hasCount) hintBonus += 0.015;
  if (hints.place && doc.hasPlace) hintBonus += 0.01;
  if (hints.count && /최대\s*\d+\s*명|최소\s*\d+\s*명/.test(doc.text)) hintBonus += 0.03;
  return Math.min(1, coverage + keywordBonus + numberBonus + hintBonus);
}

/** 질문과 규정 문단의 어휘 유사도로 상위 문단을 고릅니다. */
export function lexicalSearch(question: string, topK: number): RetrievedDoc[] {
  const queryTerms = buildQuery(question);
  const questionNumbers = numbersOf(question);
  const hints = hintsOf(question);
  const scored = index.map((doc) => ({
    id: doc.id,
    score: Number(scoreDoc(doc, queryTerms, questionNumbers, hints).toFixed(4)),
  }));
  scored.sort((a, b) => (b.score === a.score ? a.id.localeCompare(b.id) : b.score - a.score));
  return scored.slice(0, Math.max(1, topK));
}

/** 임계값 판정과 참고 조항 표시를 위해 전체 점수를 돌려줍니다. */
export function lexicalScores(question: string): RetrievedDoc[] {
  return lexicalSearch(question, index.length);
}
