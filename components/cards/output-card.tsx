"use client";

import {
  ASPECT_RATIOS,
  EXTENDED_ASPECT_RATIOS,
  RESOLUTIONS,
  type VideoModelConfig,
} from "@/lib/types";

import { durationLabel } from "@/lib/video-settings";

const GEMINI_FLASH_MODEL = "google/gemini-3.1-flash-image-preview";

export function OutputCardHeader({
  aspectRatio,
  resolution,
  isVideoModel,
  duration,
  generateAudio,
}: {
  aspectRatio: string;
  resolution: string;
  isVideoModel?: boolean;
  duration?: number;
  generateAudio?: boolean;
}) {
  return (
    <div>
      <div className="text-sm font-medium tracking-wide">Output Settings</div>
      <div className="text-xs text-muted mt-1 tracking-wide">
        {aspectRatio || "Default ratio"} / {resolution || "Default resolution"}
        {isVideoModel && ` / ${durationLabel(duration)} / Audio ${generateAudio === undefined ? "unavailable" : generateAudio ? "on" : "off"}`}
      </div>
    </div>
  );
}

export function OutputCardBody({
  aspectRatio,
  onAspectRatioChange,
  resolution,
  onResolutionChange,
  model,
  isVideoModel,
  videoConfig,
  duration,
  onDurationChange,
  generateAudio,
  onGenerateAudioChange,
}: {
  aspectRatio: string;
  onAspectRatioChange: (ratio: string) => void;
  resolution: string;
  onResolutionChange: (res: string) => void;
  model: string;
  isVideoModel?: boolean;
  videoConfig?: VideoModelConfig | null;
  duration?: number;
  onDurationChange?: (d: number) => void;
  generateAudio?: boolean;
  onGenerateAudioChange?: (v: boolean) => void;
}) {

  const seconds = videoConfig?.durations.filter(d => d > 0) ?? [];
  const min = seconds[0];
  const max = seconds.at(-1);
  const showExtended = !isVideoModel && model === GEMINI_FLASH_MODEL;
  const ratios = videoConfig
    ? videoConfig.aspectRatios
    : showExtended
      ? [...ASPECT_RATIOS, ...EXTENDED_ASPECT_RATIOS]
      : ASPECT_RATIOS;
  const resolutions = videoConfig ? videoConfig.resolutions : RESOLUTIONS;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-6">
        <div className="flex-1">
          <label className="block text-[10px] font-medium text-muted uppercase tracking-[0.15em] mb-2">
            Aspect Ratio
          </label>
          <div className="flex gap-2 flex-wrap">
            {!ratios.length && "Provider default"}
            {ratios.map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onAspectRatioChange(ratio)}
                className={`px-3 py-1.5 text-xs tracking-wide rounded-lg border transition-all cursor-pointer ${
                  aspectRatio === ratio
                    ? "bg-accent text-white border-accent shadow-[0_0_10px_rgba(59,130,246,0.3)]"
                    : "bg-surface border-border text-muted hover:text-foreground hover:border-accent/30 hover:shadow-[0_0_6px_rgba(59,130,246,0.08)]"
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-medium text-muted uppercase tracking-[0.15em] mb-2">
            Resolution
          </label>
          <div className="flex flex-wrap gap-2">
            {!resolutions.length && "Provider default"}
            {resolutions.map((res) => (
              <button
                key={res}
                type="button"
                onClick={() => onResolutionChange(res)}
                className={`px-3 py-1.5 text-xs tracking-wide rounded-lg border transition-all cursor-pointer ${
                  resolution === res
                    ? "bg-accent text-white border-accent shadow-[0_0_10px_rgba(59,130,246,0.3)]"
                    : "bg-surface border-border text-muted hover:text-foreground hover:border-accent/30 hover:shadow-[0_0_6px_rgba(59,130,246,0.08)]"
                }`}
              >
                {res}
              </button>
            ))}
          </div>
        </div>
      </div>

      {videoConfig && (
        <div className="flex flex-wrap gap-6 items-end">
          <div>
            <label className="block text-[10px] font-medium text-muted uppercase tracking-[0.15em] mb-2">
              Duration {min && ` · Min ${min}s / Max ${max}s`}
            </label>
            <div className="flex flex-wrap gap-2">
              {videoConfig.durations.length > 6 ? (
                <select aria-label="Duration" className="p-2 bg-surface rounded-lg text-sm border border-border"
                  value={duration} onChange={e => onDurationChange?.(Number(e.target.value))}>
                  {videoConfig.durations.map(d => <option key={d} value={d}>{durationLabel(d)}</option>)}
                </select>
              ) : videoConfig.durations.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDurationChange?.(d)}
                  className={`px-3 py-1.5 text-xs tracking-wide rounded-lg border transition-all cursor-pointer ${
                    duration === d
                      ? "bg-accent text-white border-accent shadow-[0_0_10px_rgba(59,130,246,0.3)]"
                      : "bg-surface border-border text-muted hover:text-foreground hover:border-accent/30 hover:shadow-[0_0_6px_rgba(59,130,246,0.08)]"
                  }`}
                >
                  {durationLabel(d)}
                </button>
              ))}
            </div>
          </div>

          {videoConfig.supportsAudio && (
            <label
              className={`flex items-center gap-2.5 pb-0.5 ${videoConfig.requiresAudio ? "cursor-default" : "cursor-pointer"}`}
              title={videoConfig.requiresAudio ? "This model always generates audio" : undefined}
            >
              <input
                type="checkbox"
                checked={videoConfig.requiresAudio || (generateAudio ?? false)}
                onChange={(e) => !videoConfig.requiresAudio && onGenerateAudioChange?.(e.target.checked)}
                disabled={videoConfig.requiresAudio}
                className={`w-4 h-4 rounded border-border bg-surface accent-accent ${videoConfig.requiresAudio ? "cursor-default opacity-50" : "cursor-pointer"}`}
              />
              <span className={`text-xs tracking-wide ${videoConfig.requiresAudio ? "text-muted/70" : "text-muted"}`}>Generate Audio{videoConfig.requiresAudio && " (required)"}</span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
