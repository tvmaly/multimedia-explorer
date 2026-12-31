import { OpenRouter } from "@openrouter/sdk";
import { fetchVideoModelConfigs } from "@/lib/video-models";
import { type VideoModelConfig } from "@/lib/types";

type ModelEntry = { id: string; label: string };
type CacheData = {
  image: ModelEntry[];
  video: ModelEntry[];
  text: ModelEntry[];
  videoModelConfigs: Record<string, VideoModelConfig>;
};

let cache: { data: CacheData; ts: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const client = new OpenRouter({
  httpReferer: "http://localhost:3000",
  appTitle: "Multimedia Explorer",
  retryConfig: { strategy: "none" },
});

function stripProviderPrefix(name: string): string {
  const colonIdx = name.indexOf(": ");
  return colonIdx !== -1 ? name.slice(colonIdx + 2) : name;
}

async function fetchByModality(modality: string): Promise<ModelEntry[]> {
  const pages = await client.models.list({ outputModalities: modality });
  const entries: ModelEntry[] = [];
  for await (const page of pages) {
    for (const model of page.result.data) {
      entries.push({ id: model.id, label: stripProviderPrefix(model.name) });
    }
  }
  return entries;
}

export async function GET() {
  if (cache && Date.now() - cache.ts < CACHE_TTL) {
    return Response.json(cache.data);
  }

  try {
    const [image, video, text, videoModelConfigs] = await Promise.all([
      fetchByModality("image"),
      fetchByModality("video"),
      fetchByModality("text"),
      fetchVideoModelConfigs().catch(() => ({})),
    ]);

    const result: CacheData = { image, video, text, videoModelConfigs };
    cache = { data: result, ts: Date.now() };

    return Response.json(result);
  } catch {
    return Response.json({ error: "Failed to fetch models from OpenRouter" }, { status: 502 });
  }
}
