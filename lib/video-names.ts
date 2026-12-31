import type { HistoryEntry } from "@/lib/types";

export const takesKey = "video_takes";
export type Takes = Record<string, number>;

export function loadTakes(storage: Storage): Takes {
  try {
    const data: Takes = JSON.parse(storage.getItem(takesKey) ?? "{}");
    return Object.fromEntries(Object.entries(data).filter(([, n]) => typeof n === "number" && Number.isSafeInteger(n) && n > 0));
  } catch {
    return {};
  }
}

function slug(name: string) {
  const clean = name.normalize("NFKC").toLowerCase().replace(/\.mp4$/i, "")
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, "-");
  const base = [...clean].slice(0, 56).join("").replace(/^-+|-+$/g, "");
  return /^(con|prn|aux|nul|com\d|lpt\d)$/.test(base) ? "video-" + base : base;
}

export function clipName(name: string, prompt: string, date: string) {
  const title = name.trim() || prompt.trim().split(/\s+/).slice(0, 6).join(" ");
  return slug(title) ? title : "video-" + date;
}

export function nextTake(videoName: string, takes: Takes, current?: HistoryEntry) {
  const base = slug(videoName);
  if (current?.filename && current.takeNumber && current.videoName && slug(current.videoName) === base) {
    return { videoName, filename: current.filename, takeNumber: current.takeNumber };
  }
  let takeNumber = Object.hasOwn(takes, base) ? takes[base] + 1 : 1;
  function filename(n: number) {
    return base + (n === 1 ? "" : "-" + String(n).padStart(2, "0")) + ".mp4";
  }
  // A manually entered name like "boat-02" can collide with take 2 of "boat".
  while (Object.hasOwn(takes, filename(takeNumber).slice(0, -4))) takeNumber++;
  return { videoName, takeNumber, filename: filename(takeNumber) };
}

export function reserveTake(storage: Storage, name: string, current?: HistoryEntry) {
  const takes = loadTakes(storage);
  const take = nextTake(name, takes, current);
  if (take.filename !== current?.filename) {
    takes[slug(name)] = take.takeNumber;
    if (take.takeNumber > 1) takes[take.filename.slice(0, -4)] = 1;
    storage.setItem(takesKey, JSON.stringify(takes));
  }
  return { take, takes };
}
