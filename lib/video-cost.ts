import type { VideoModelConfig } from "@/lib/types";

export interface Estimate {
  label: string;
  detail: string;
  usd?: number;
}

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 6,
});
const unavailable = { label: "Estimate unavailable", detail: "No reliable price for these settings." };

// Only price known billing schemes. New tiers or token charges need their own rules.
export function estimateVideo(config: VideoModelConfig, duration: number | undefined,
  resolution: string, audio: boolean | undefined, images: number): Estimate {
  if (!config.pricingSkus || !duration) return unavailable;
  const rates = new Map<string, number>();
  const imageKeys = ["cents_per_image_input", "reference_images", "reference_input_images"];
  const minimum = "minimum_cents_per_generation";
  const output = /^(duration_seconds|video_output_seconds|cents_per_video_output_second|cents_per_second_output)(?:_(with_audio|without_audio))?(?:_(\d+[pk]))?$/;
  let best = -1;
  let rate = 0;
  let ambiguous = false;
  for (const [key, raw] of Object.entries(config.pricingSkus)) {
    // The form accepts images but no video inputs.
    if (/^(video_input_seconds|input_video_seconds|cents_per_second_video_continuation)(_|$)/.test(key)) continue;
    const price = Number(raw) / (key.includes("cents") ? 100 : 1);
    if (typeof raw !== "string" || !raw.trim() || !Number.isFinite(price) || price < 0) return unavailable;
    if (imageKeys.includes(key) || key === minimum) {
      rates.set(key, price);
      continue;
    }
    const match = output.exec(key);
    if (!match) return unavailable;
    const [, , sound, size] = match;
    if (size && !resolution) return unavailable;
    if (size && size !== resolution.toLowerCase()) continue;
    if (sound && audio === undefined) return unavailable;
    if (sound && sound !== (audio ? "with_audio" : "without_audio")) continue;
    const specificity = Number(!!size) + Number(!!sound);
    if (specificity > best) {
      best = specificity;
      rate = price;
      ambiguous = false;
    } else if (specificity === best) ambiguous = true;
  }
  if (!rate || ambiguous) return unavailable;
  const extras = imageKeys.filter(key => rates.has(key));
  if (images && extras.length > 1) return unavailable;
  const imageRate = rates.get(extras[0]) ?? 0;
  const floor = rates.get(minimum) ?? 0;
  const perSecond = dollars.format(rate) + "/s";
  const detail = [
    duration > 0 ? `${duration}s × ${perSecond}` : perSecond,
    images && imageRate ? `${images} images × ${dollars.format(imageRate)}` : "",
    floor ? `Minimum ${dollars.format(floor)}` : "",
    "Final charge may vary.",
  ].filter(Boolean).join(" · ");
  if (duration === -1) return { label: perSecond, detail };
  const usd = Number(Math.max(rate * duration + images * imageRate, floor).toFixed(8));
  return usd > 0 && Number.isFinite(usd) ? { label: "Est. " + dollars.format(usd), detail, usd } : unavailable;
}
