/**
 * 이 파일이 하는 일
 * 가상 규정집과 30문항 평가 데이터셋(JSON)을 읽어 앱이 쓰는 형태로 펼칩니다.
 * 규정의 각 항(문단) 하나가 검색 단위이자 인용 단위입니다.
 * 필요한 환경변수: 없음
 */

import rawDataset from "../../data/eval-test-dataset.json";
import type { Dataset, ParagraphDoc, TestCase, TestType } from "./types";

const typedDataset = rawDataset as unknown as Dataset;

export const dataset = typedDataset;
export const testCases: TestCase[] = typedDataset.testCases;

export const paragraphs: ParagraphDoc[] = typedDataset.regulation.sections.flatMap((section) =>
  section.paragraphs.map((paragraph) => ({
    id: paragraph.id,
    label: paragraph.label,
    text: paragraph.text,
    articleId: section.articleId,
    articleNumber: section.articleNumber,
    articleTitle: section.title,
  })),
);

const paragraphMap = new Map<string, ParagraphDoc>(paragraphs.map((paragraph) => [paragraph.id, paragraph]));

export function getParagraph(id: string): ParagraphDoc | undefined {
  return paragraphMap.get(id);
}

export function getTestCase(id: string): TestCase | undefined {
  return testCases.find((testCase) => testCase.id === id);
}

export const regulationText = paragraphs.map((paragraph) => paragraph.text).join(" ");

export function articleGroups(): { articleNumber: string; articleTitle: string; paragraphs: ParagraphDoc[] }[] {
  const groups: { articleNumber: string; articleTitle: string; paragraphs: ParagraphDoc[] }[] = [];
  for (const paragraph of paragraphs) {
    const last = groups[groups.length - 1];
    if (last && last.articleNumber === paragraph.articleNumber) {
      last.paragraphs.push(paragraph);
    } else {
      groups.push({
        articleNumber: paragraph.articleNumber,
        articleTitle: paragraph.articleTitle,
        paragraphs: [paragraph],
      });
    }
  }
  return groups;
}

export const datasetStats = {
  articles: typedDataset.regulation.sections.length,
  paragraphs: paragraphs.length,
  testCases: testCases.length,
  byType: testCases.reduce(
    (acc, testCase) => {
      acc[testCase.type] = (acc[testCase.type] ?? 0) + 1;
      return acc;
    },
    { factual: 0, multi_condition: 0, guardrail: 0 } as Record<TestType, number>,
  ),
};

export const regulationInfo = {
  documentId: typedDataset.regulation.documentId,
  title: typedDataset.regulation.title,
  effectiveDate: typedDataset.regulation.effectiveDate,
  organization: "가온AX진흥원 (가상)",
};

export const TYPE_LABEL: Record<TestType, string> = {
  factual: "사실 확인",
  multi_condition: "복합 추론",
  guardrail: "가드레일",
};

export const DIFFICULTY_LABEL: Record<string, string> = {
  easy: "쉬움",
  medium: "보통",
  hard: "어려움",
};
