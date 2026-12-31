import { REQUIRES_AUDIO_MODELS, type VideoModelConfig } from "@/lib/types";

type ParametersList = string[] | Record<string, unknown>;
interface VideoMetadata {
  id: string;
  pricing_skus?: Record<string, string>;
  supported_durations?: number[];
  supported_resolutions?: string[];
  supported_aspect_ratios?: string[];
  generate_audio?: boolean;
  supported_parameters?: ParametersList;
  output_modalities?: { type: string; supported_parameters?: ParametersList }[];
}

export function videoCapabilities(m: VideoMetadata): VideoModelConfig {
  const params = m.output_modalities?.find(output => output.type === "video")?.supported_parameters
    ?? m.supported_parameters;
  const toggle = Array.isArray(params)
    ? params.includes("generate_audio")
    : !!params && Object.hasOwn(params, "generate_audio");
  const required = REQUIRES_AUDIO_MODELS.has(m.id) || (m.generate_audio === true && !toggle);
  return {
    ...(m.pricing_skus && { pricingSkus: m.pricing_skus }),
    durations: [...new Set(m.supported_durations ?? [])]
      .filter(d => d === -1 || (Number.isInteger(d) && d > 0)).sort((a, b) => a - b),
    resolutions: m.supported_resolutions ?? [],
    aspectRatios: m.supported_aspect_ratios ?? [],
    supportsAudio: required || toggle,
    ...(required && { requiresAudio: true }),
  };
}

export async function fetchVideoModelConfigs(): Promise<Record<string, VideoModelConfig>> {
  const res = await fetch("https://openrouter.ai/api/v1/videos/models");
  if (!res.ok) throw new Error("Video model metadata unavailable");
  const json = await res.json();
  const models: VideoMetadata[] = Array.isArray(json) ? json : json.data ?? [];
  return Object.fromEntries(models.map(m => [m.id, videoCapabilities(m)]));
}
