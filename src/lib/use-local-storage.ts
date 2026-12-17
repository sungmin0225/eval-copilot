"use client";

/**
 * 이 파일이 하는 일
 * 브라우저 저장소에 남는 상태를 화면 상태로 씁니다. 실행 이력과 최근 질문처럼
 * 새로 고침 뒤에도 남아야 하는 값을 다룹니다. 서버 렌더링에서는 초기값을 쓰고,
 * 브라우저에서 처음 읽은 값으로 이어 붙여 화면이 어긋나지 않게 합니다.
 * 필요한 환경변수: 없음
 */

import { useCallback, useSyncExternalStore } from "react";

const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  if (cache.has(key)) return cache.get(key) as T;
  try {
    const raw = window.localStorage.getItem(key);
    const value = raw ? (JSON.parse(raw) as T) : fallback;
    cache.set(key, value);
    return value;
  } catch {
    cache.set(key, fallback);
    return fallback;
  }
}

export function useLocalStorageState<T>(key: string, fallback: T) {
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const getSnapshot = useCallback(() => read<T>(key, fallback), [fallback, key]);
  const getServerSnapshot = useCallback(() => fallback, [fallback]);
  const value = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setValue = useCallback(
    (next: T) => {
      cache.set(key, next);
      try {
        window.localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // 저장 공간이 없으면 메모리 값만 유지합니다.
      }
      for (const listener of listeners) listener();
    },
    [key],
  );

  return [value, setValue] as const;
}
