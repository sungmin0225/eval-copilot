"use client";

/**
 * 이 파일이 하는 일
 * 화면 세 곳을 오가는 알약 탭입니다. 지금 보고 있는 화면을 강조합니다.
 * 필요한 환경변수: 없음
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "코파일럿" },
  { href: "/eval", label: "Eval" },
  { href: "/lab", label: "A/B 실험실" },
];

export function NavPills() {
  const pathname = usePathname();
  return (
    <nav aria-label="화면 이동" className="flex items-center gap-1.5">
      {TABS.map((tab) => {
        const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`pill ${active ? "pill-active" : ""}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
