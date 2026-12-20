/**
 * 이 파일이 하는 일
 * 존재하지 않는 주소로 들어왔을 때 보여 주는 404 화면입니다. 다크 테마를 유지하고
 * 코파일럿과 Eval 대시보드로 돌아갈 수 있는 링크를 제공합니다.
 * 필요한 환경변수: 없음
 */

import Link from "next/link";

export default function NotFound() {
  return (
    <section className="card mx-auto max-w-[560px] p-6 text-center sm:p-8">
      <p className="section-label">404</p>
      <h1 className="mt-2 text-[22px] font-bold tracking-tight text-[#f1f5f9]">페이지를 찾을 수 없어요</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-[#9fb0c4]">
        주소가 바뀌었거나 존재하지 않는 페이지입니다. 아래에서 원하는 화면으로 이동해 주세요.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Link href="/" className="btn btn-primary">
          코파일럿으로 돌아가기
        </Link>
        <Link href="/eval" className="btn btn-ghost">
          Eval 대시보드 보기
        </Link>
      </div>
    </section>
  );
}
