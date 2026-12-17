/**
 * 이 파일이 하는 일
 * 질문 하나를 넣으면 검색 질의어와 문단별 점수 구성을 찍어 보는 디버그 도구입니다.
 * 검색 튜닝 중에만 쓰며 화면과 배포에는 영향이 없습니다.
 * 필요한 환경변수: 없음
 */

import { tokenize } from "../src/lib/normalize";
import { lexicalScores } from "../src/lib/retriever.mock";

const question = process.argv.slice(2).join(" ") || "5명 팀이 우수상을 받아 세후 금액을 똑같이 나누면 1인당 얼마씩 받게 되나요?";

console.log("질문:", question);
console.log("토큰:", tokenize(question).join(" / "));
console.log("상위 8개:", lexicalScores(question).slice(0, 8).map((doc) => `${doc.id}:${doc.score.toFixed(3)}`).join(" "));
