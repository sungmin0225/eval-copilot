"use client";

/**
 * 이 파일이 하는 일
 * A/B 실험실의 설정 카드 하나를 그립니다. 프롬프트 버전, 모델, temperature, topK를 고릅니다.
 * Mock 모드에서는 모델과 temperature 차이가 반영되지 않는다는 안내를 함께 보여 줍니다.
 * 필요한 환경변수: 없음
 */

import type { AskConfig, PromptVersion } from "@/lib/types";

const MODEL_OPTIONS = [
  { value: "gemini-2.5-flash", label: "gemini-2.5-flash" },
  { value: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
];

export function ConfigCard({
  title,
  tone,
  config,
  onChange,
  disabled,
}: {
  title: string;
  tone: "a" | "b";
  config: AskConfig;
  onChange: (next: AskConfig) => void;
  disabled: boolean;
}) {
  const accent = tone === "a" ? "#94a3b8" : "#38bdf8";
  return (
    <section className="card p-4">
      <div className="flex items-center gap-2">
        <span
          className="flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-black"
          style={{ backgroundColor: `${accent}22`, color: accent, border: `1px solid ${accent}55` }}
        >
          {tone.toUpperCase()}
        </span>
        <p className="text-[13px] font-semibold text-[#e5e7eb]">{title}</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1 text-[11.5px] text-[#8fa0b5]">
          프롬프트
          <select
            className="field w-full"
            value={config.promptVersion}
            disabled={disabled}
            onChange={(event) => onChange({ ...config, promptVersion: event.target.value as PromptVersion })}
          >
            <option value="v1">v1 간결 지시</option>
            <option value="v2">v2 근거 강제</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] text-[#8fa0b5]">
          모델
          <select
            className="field w-full"
            value={config.model}
            disabled={disabled}
            onChange={(event) => onChange({ ...config, model: event.target.value })}
          >
            {MODEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] text-[#8fa0b5]">
          temperature
          <select
            className="field w-full"
            value={String(config.temperature)}
            disabled={disabled}
            onChange={(event) => onChange({ ...config, temperature: Number(event.target.value) })}
          >
            <option value="0">0.0</option>
            <option value="0.2">0.2</option>
            <option value="0.7">0.7</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] text-[#8fa0b5]">
          topK
          <select
            className="field w-full"
            value={String(config.topK)}
            disabled={disabled}
            onChange={(event) => onChange({ ...config, topK: Number(event.target.value) })}
          >
            <option value="2">2</option>
            <option value="4">4</option>
            <option value="6">6</option>
            <option value="8">8</option>
          </select>
        </label>
      </div>
    </section>
  );
}
