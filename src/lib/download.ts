/**
 * 이 파일이 하는 일
 * 브라우저에서 문자열을 파일로 내려받게 합니다. 표 결과를 CSV나 JSON으로 저장할 때 씁니다.
 * 필요한 환경변수: 없음
 */

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
