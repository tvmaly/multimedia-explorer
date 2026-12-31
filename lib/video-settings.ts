import { DEFAULT_VIDEO_CONFIG, REQUIRES_AUDIO_MODELS, type VideoModelConfig } from "@/lib/types";

export const defaults = { duration: 5, generateAudio: true, aspectRatio: "16:9", resolution: "720p" };
export type Choices = Partial<typeof defaults>;
export type Overrides = Record<string, Choices>;
export type Preferences = { global: Choices; models: Overrides };
export const emptyPreferences: Preferences = { global: {}, models: {} };
export const preferencesKey = "video_preferences";

export function readChoices(value: unknown): Choices {
  if (!value || typeof value !== "object") return {};
  const { duration, generateAudio, aspectRatio, resolution } = value as Choices;
  return {
    ...(duration && Number.isInteger(duration) && (duration > 0 || duration === -1) && { duration }),
    ...(typeof generateAudio === "boolean" && { generateAudio }),
    ...(typeof aspectRatio === "string" && aspectRatio && { aspectRatio }),
    ...(typeof resolution === "string" && resolution && { resolution }),
  };
}

export function readOverrides(value: unknown): Overrides {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(Object.entries(value).map(([id, choices]) => [id, readChoices(choices)]));
}

export function loadPreferences(storage: Storage): Preferences {
  try {
    const saved = JSON.parse(storage.getItem(preferencesKey) ?? "{}");
    return { global: readChoices(saved.global), models: readOverrides(saved.models) };
  } catch {
    return emptyPreferences;
  }
}

export function savePreferences(storage: Storage, preferences: Preferences) {
  if (Object.keys(preferences.global).length || Object.keys(preferences.models).length) {
    storage.setItem(preferencesKey, JSON.stringify(preferences));
  } else {
    storage.removeItem(preferencesKey);
  }
}

export function configFor(id: string, configs: Record<string, VideoModelConfig>) {
  return configs[id] ?? (REQUIRES_AUDIO_MODELS.has(id)
    ? { ...DEFAULT_VIDEO_CONFIG, supportsAudio: true, requiresAudio: true }
    : DEFAULT_VIDEO_CONFIG);
}

export function durationLabel(d?: number) {
  return d === -1 ? "Auto" : d ? d + "s" : "Provider default";
}

export function resolveVideo(config: VideoModelConfig, preferences: Preferences, id: string, draft: Overrides) {
  const wanted = { ...defaults, ...preferences.global, ...preferences.models[id], ...draft[id] };
  const seconds = config.durations.filter(d => d > 0);
  const target = wanted.duration === -1 ? defaults.duration : wanted.duration;
  const duration = config.durations.includes(wanted.duration) ? wanted.duration
    : seconds.length ? seconds.reduce((best, d) => {
      const diff = Math.abs(d - target) - Math.abs(best - target);
      return diff < 0 || (diff === 0 && d < best) ? d : best;
    }) : config.durations.at(0);
  const fit = (values: string[], value: string, fallback: string) =>
    values.includes(value) ? value : values.includes(fallback) ? fallback : values[0] ?? "";
  return {
    wanted, duration,
    aspectRatio: fit(config.aspectRatios, wanted.aspectRatio, defaults.aspectRatio),
    resolution: fit(config.resolutions, wanted.resolution, defaults.resolution),
    generateAudio: config.supportsAudio ? config.requiresAudio || wanted.generateAudio : undefined,
  };
}

export function videoAdjustments(label: string, video: ReturnType<typeof resolveVideo>, config: VideoModelConfig) {
  const { wanted, duration, aspectRatio, resolution } = video;
  const min = config.durations.find(d => d > 0);
  const notes = [];
  if (!duration) {
    notes.push("No durations listed. The provider chooses the length.");
  } else if (duration !== wanted.duration) {
    notes.push(wanted.duration > 0 && min && wanted.duration < min
      ? `${label} requires a minimum of ${min} seconds.`
      : `${label} does not support ${durationLabel(wanted.duration)}. Using ${durationLabel(duration)}.`);
  }
  if (aspectRatio && aspectRatio !== wanted.aspectRatio) notes.push(`Using ${aspectRatio} because ${wanted.aspectRatio} is unavailable.`);
  if (resolution && resolution !== wanted.resolution) notes.push(`Using ${resolution} because ${wanted.resolution} is unavailable.`);
  if (!wanted.generateAudio && config.requiresAudio) notes.push(`${label} requires audio.`);
  return notes.join(" ");
}
