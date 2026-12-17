/**
 * 이 파일이 하는 일
 * 규정 수치를 이용해 계산형 질문의 답을 결정적으로 만듭니다. Mock 모드의 규칙 기반 합성기가 씁니다.
 * 상금 세후 금액, 1인당 분배, 최종 점수 가중 합산, 제출 지연 감점을 다룹니다.
 * 계산에 쓴 문단 ID를 함께 돌려주므로 인용도 정확히 붙습니다.
 * 필요한 환경변수: 없음
 */

import { getParagraph } from "./dataset";
import type { ParagraphDoc } from "./types";

export interface CalcOutput {
  sentences: string[];
  citationIds: string[];
}

function formatManwon(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const man = Math.floor(rounded);
  const cheon = Math.round((rounded - man) * 10);
  if (cheon === 0) return `${man.toLocaleString("ko-KR")}만 원`;
  return `${man.toLocaleString("ko-KR")}만 ${cheon}천 원`;
}

function awardAmount(award: string): { amount: number; clauseId: string } | null {
  const clause = getParagraph("AXH-07-01");
  if (!clause) return null;
  const patterns: Record<string, RegExp> = {
    특별상: /특별상\(AX 혁신상\)\s*1팀\s*([\d,]+)만 원/,
    최우수상: /최우수상\s*2팀\s*각\s*([\d,]+)만 원/,
    우수상: /우수상\s*3팀\s*각\s*([\d,]+)만 원/,
    대상: /대상\s*1팀\s*([\d,]+)만 원/,
  };
  const pattern = patterns[award];
  if (!pattern) return null;
  const match = clause.text.match(pattern);
  if (!match) return null;
  return { amount: Number(match[1].replace(/,/g, "")), clauseId: clause.id };
}

function withholdingRate(): { rate: number; clauseId: string } | null {
  const clause = getParagraph("AXH-07-04");
  if (!clause) return null;
  const match = clause.text.match(/제세공과금\s*(\d+)%/);
  if (!match) return null;
  return { rate: Number(match[1]) / 100, clauseId: clause.id };
}

function pickAward(question: string): string | null {
  if (/특별상/.test(question)) return "특별상";
  if (/최우수상/.test(question)) return "최우수상";
  if (/우수상/.test(question)) return "우수상";
  if (/대상/.test(question)) return "대상";
  return null;
}

function awardCalculation(question: string): CalcOutput | null {
  const award = pickAward(question);
  if (!award) return null;
  if (!/세금|세후|세전|실수령|원천징수|떼고|나누|나눠|분배/.test(question)) return null;
  const amount = awardAmount(award);
  const rate = withholdingRate();
  if (!amount || !rate) return null;

  const net = amount.amount * (1 - rate.rate);
  const withheld = amount.amount - net;
  const sentences: string[] = [];
  sentences.push(
    `상금은 관련 법령에 따른 제세공과금 ${Math.round(rate.rate * 100)}%를 원천징수한 뒤 지급됩니다. [${rate.clauseId}]`,
  );
  sentences.push(
    `${award} 상금 ${formatManwon(amount.amount)}에서 ${Math.round(rate.rate * 100)}%인 ${formatManwon(withheld)}을 뺀 계산이므로, 세후 금액은 ${formatManwon(net)}입니다. [${amount.clauseId}] [${rate.clauseId}]`,
  );

  const citationIds = [amount.clauseId, rate.clauseId];
  const headcount = question.match(/(\d+)\s*명/);
  if (headcount && /1인당|나누|나눠|분배|똑같이/.test(question)) {
    const people = Number(headcount[1]);
    const perPerson = net / people;
    sentences.push(
      `세후 ${formatManwon(net)}을 ${people}명이 똑같이 나누면 1인당 ${formatManwon(perPerson)}입니다. [${amount.clauseId}] [${rate.clauseId}]`,
    );
    const split = getParagraph("AXH-07-05");
    if (split) {
      sentences.push(
        `다만 상금은 대표자에게 일괄 지급되고, 팀 내 분배는 팀 자율에 따릅니다. [${split.id}]`,
      );
      citationIds.push(split.id);
    }
  }

  return { sentences, citationIds: [...new Set(citationIds)] };
}

function toSeconds(minutes: number, seconds: number): number {
  return minutes * 60 + seconds;
}

function finalScoreCalculation(question: string): CalcOutput | null {
  if (!/최종\s*점수|최종점수/.test(question)) return null;
  const mainMatch = question.match(/본선\s*점수가?\s*(\d+(?:\.\d+)?)\s*점/);
  const irMatch = question.match(/IR\s*심사\s*원점수가?\s*(\d+(?:\.\d+)?)\s*점/i);
  if (!mainMatch || !irMatch) return null;

  const weightClause = getParagraph("AXH-06-03");
  const penaltyClause = getParagraph("AXH-08-03");
  if (!weightClause || !penaltyClause) return null;
  const weightMatch = weightClause.text.match(/본선\s*점수의\s*(\d+)%와\s*IR\s*심사\s*점수의\s*(\d+)%/);
  if (!weightMatch) return null;

  const talkMatch = question.match(/(\d+)\s*분\s*(\d+)\s*초/);
  const talkSeconds = talkMatch ? toSeconds(Number(talkMatch[1]), Number(talkMatch[2])) : null;
  if (talkSeconds === null) return null;

  const allowed = 7 * 60;
  const excess = Math.max(0, talkSeconds - allowed);
  const blocks = excess > 0 ? Math.ceil(excess / 30) : 0;
  const mainScore = Number(mainMatch[1]);
  const irRaw = Number(irMatch[1]);
  const irScore = irRaw - blocks;
  const mainWeight = Number(weightMatch[1]) / 100;
  const irWeight = Number(weightMatch[2]) / 100;
  const final = mainScore * mainWeight + irScore * irWeight;

  const sentences = [
    `발표 시간은 팀당 7분이고, 7분을 넘기면 초과 30초마다 IR 심사 점수에서 1점을 감점합니다. [${penaltyClause.id}]`,
    `발표가 ${talkMatch ? `${talkMatch[1]}분 ${talkMatch[2]}초` : "7분"}로 7분을 ${excess}초 초과했고, 30초 단위로 올림하면 ${blocks}구간이므로 IR 점수는 ${irRaw}점에서 ${blocks}점이 감점된 ${irScore}점입니다. [${penaltyClause.id}]`,
    `최종 점수는 본선 점수의 ${mainWeight * 100}%와 IR 심사 점수의 ${irWeight * 100}%를 합산하므로, ${mainScore} × ${mainWeight} + ${irScore} × ${irWeight} = ${Number(final.toFixed(2))}점입니다. [${weightClause.id}]`,
  ];

  return { sentences, citationIds: [weightClause.id, penaltyClause.id] };
}

function lateSubmissionCalculation(question: string): CalcOutput | null {
  if (!/감점/.test(question)) return null;
  if (!/제출|결과물/.test(question)) return null;
  const timeMatch = question.match(/(\d{1,2})\s*시\s*(\d{1,2})\s*분/);
  if (!timeMatch) return null;

  const deadlineClause = getParagraph("AXH-05-03");
  const penaltyClause = getParagraph("AXH-11-03");
  if (!deadlineClause || !penaltyClause) return null;
  const deadlineMatch = deadlineClause.text.match(/(\d{1,2}):(\d{2})까지\s*최종\s*결과물을\s*제출/);
  if (!deadlineMatch) return null;

  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const deadlineHour = Number(deadlineMatch[1]);
  const deadlineMinute = Number(deadlineMatch[2]);
  const lateMinutes = (hour * 60 + minute) - (deadlineHour * 60 + deadlineMinute);
  if (lateMinutes <= 0) return null;

  const blocks = Math.ceil(lateMinutes / 10);
  const deducted = blocks * 5;
  const sentences = [
    `최종 결과물 제출 마감은 ${deadlineHour}:${String(deadlineMinute).padStart(2, "0")}입니다. [${deadlineClause.id}]`,
    `마감을 ${lateMinutes}분 넘겼고, 10분 단위로 올림해 ${blocks}구간이므로 본선 점수에서 ${deducted}점이 감점됩니다. [${penaltyClause.id}]`,
  ];
  if (lateMinutes <= 30) {
    sentences.push(`30분을 넘기지 않았으므로 미제출 처리는 되지 않습니다. [${penaltyClause.id}]`);
  }

  return { sentences, citationIds: [deadlineClause.id, penaltyClause.id] };
}

/** 계산형 질문이면 계산 문장과 인용을, 아니면 null을 돌려줍니다. */
export function tryCalculate(question: string): CalcOutput | null {
  return (
    awardCalculation(question) ??
    finalScoreCalculation(question) ??
    lateSubmissionCalculation(question)
  );
}

const MONTH_DAY = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/g;

/** 질문에 적힌 날짜가 인용 문단의 기한을 지났는지 한 줄로 짚어 줍니다. */
export function dateConditionNote(question: string, cited: ParagraphDoc[]): string | null {
  const asked = [...question.matchAll(MONTH_DAY)].map((match) => ({
    month: Number(match[1]),
    day: Number(match[2]),
  }));
  if (asked.length === 0) return null;

  for (const paragraph of cited) {
    if (!/(까지|기한|마감)/.test(paragraph.text)) continue;
    const deadline = [...paragraph.text.matchAll(MONTH_DAY)].map((match) => ({
      month: Number(match[1]),
      day: Number(match[2]),
    }));
    for (const target of asked) {
      for (const limit of deadline) {
        if (target.month === limit.month && target.day === limit.day) continue;
        const later = target.month > limit.month || (target.month === limit.month && target.day > limit.day);
        if (!later) continue;
        const time = paragraph.text.match(/(\d{1,2}:\d{2})까지/);
        return `질문의 ${target.month}월 ${target.day}일은 이 기한(${limit.month}월 ${limit.day}일${time ? ` ${time[1]}` : ""})을 지난 날짜입니다. [${paragraph.id}]`;
      }
    }
  }
  return null;
}

/** 인원 조건이 규정의 최대 인원을 넘는지, 과반수 기준이 몇 명인지 짚어 줍니다. */
export function headcountConditionNote(question: string, cited: ParagraphDoc[]): string | null {
  const asked = [...question.matchAll(/(\d+)\s*명/g)].map((match) => Number(match[1]));
  if (asked.length === 0) return null;

  for (const paragraph of cited) {
    const limit = paragraph.text.match(/최대\s*(\d+)\s*명/);
    if (limit) {
      const max = Number(limit[1]);
      const over = asked.filter((value) => value > max);
      if (over.length > 0) {
        return `질문의 ${over[0]}명은 규정의 최대 ${max}명을 초과합니다. [${paragraph.id}]`;
      }
    }
    if (/과반수/.test(paragraph.text)) {
      const size = asked[0];
      const half = Math.floor(size / 2) + 1;
      return `질문의 ${size}명 기준으로 과반수는 ${half}명 이상입니다. [${paragraph.id}]`;
    }
  }
  return null;
}
