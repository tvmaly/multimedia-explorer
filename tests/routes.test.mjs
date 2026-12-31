import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

// Install before importing the SDK, including the module-scoped models client.
const api = "https://openrouter.ai/api/v1";
const chat = api + "/chat/completions";
const calls = [];
const replies = new Map();
const unexpected = [];
globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  // 0.9 requests the entire catalog. 1.5 defaults to 500 entries per page.
  const paged = url.pathname === "/api/v1/models" && url.searchParams.get("limit") === "500";
  if (paged) {
    url.searchParams.delete("limit");
    if (url.searchParams.get("offset") === "0") url.searchParams.delete("offset");
    url.searchParams.sort();
  }
  const reply = replies.get(url.href);
  if (!reply) {
    unexpected.push(req.url);
    throw new Error("Unexpected request to " + req.url);
  }
  replies.delete(url.href);
  const body = req.body ? await req.json() : undefined;
  calls.push({ url: req.url, headers: req.headers, method: req.method, body });
  return typeof reply === "function" ? reply(paged) : reply;
};

const { request, models, generate, improve, moodboard, submit, poll, download } =
  await import("./routes.mjs");

beforeEach(() => {
  calls.length = 0;
  unexpected.length = 0;
  replies.clear();
});

afterEach(() => {
  assert.deepEqual(unexpected, []);
  assert.deepEqual([...replies.keys()], []);
});

function completion(message) {
  replies.set(chat, Response.json({
    id: "gen-1", object: "chat.completion", created: 1700000000, model: "served/model",
    system_fingerprint: null,
    choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", ...message } }],
  }));
}

async function check(response, status, expected) {
  const body = await response.json();
  assert.equal(response.status, status, JSON.stringify(body));
  assert.deepEqual(body, expected);
}

function assertHeaders({ headers, url }) {
  assert.equal(headers.get("authorization"), "Bearer offline");
  assert.equal(headers.get("http-referer"), "http://localhost:3000");
  // SDK 1.x uses the new attribution header. Direct video requests still use X-Title.
  const title = url === chat ? headers.get("x-openrouter-title") ?? headers.get("x-title")
    : headers.get("x-title");
  assert.equal(title, "Multimedia Explorer");
}

const image = "data:image/png;base64,AA==";
const part = { type: "image_url", image_url: { url: image } };
const input = { prompt: "A lighthouse", model: "test/image" };
const output = { imageUrl: image, model: "served/model" };

test("generate sends system context, ordered references and image settings", async () => {
  completion({ images: [part], content: "data:image/png;base64,other" });
  const reference = "https://example.org/ref.jpg";
  await check(await generate(request({
    ...input, brandContext: { customSystemPrompt: "Ink" },
    referenceImages: [image, reference], aspectRatio: "16:9", resolution: "2K",
  })), 200, output);
  const [call] = calls;
  assertHeaders(call);
  assert.equal(call.method, "POST");
  assert.equal(call.body.model, input.model);
  assert.deepEqual(call.body.modalities, ["image"]);
  assert.deepEqual(call.body.image_config, { aspect_ratio: "16:9", image_size: "2K" });
  assert.deepEqual(call.body.messages, [
    { role: "system", content: "Ink" },
    { role: "user", content: [
      { type: "text", text: input.prompt }, part,
      { type: "image_url", image_url: { url: reference } },
    ] },
  ]);
});

test("generate accepts a data URL and defaults invalid settings", async () => {
  completion({ content: image });
  await check(await generate(request({ ...input, aspectRatio: "1:8", resolution: "8K" })), 200, output);
  assert.deepEqual(calls[0].body.image_config, { aspect_ratio: "1:1", image_size: "1K" });
  assert.deepEqual(calls[0].body.messages, [{ role: "user", content: input.prompt }]);
});

test("generate accepts multipart output and Flash extended ratios", async () => {
  completion({ content: [{ type: "text", text: "done" }, part] });
  await check(await generate(request({
    ...input, model: "google/gemini-3.1-flash-image-preview", aspectRatio: "1:8",
  })), 200, output);
  assert.equal(calls[0].body.image_config.aspect_ratio, "1:8");
});

test("generate preserves provider error status and detail", async () => {
  replies.set(chat, Response.json({ error: { code: 400, message: "Bad model" } }, { status: 400 }));
  await check(await generate(request(input)), 400, { error: "Bad model" });
});

test("generate reports a successful completion missing image data", async () => {
  completion({ content: "No image" });
  const response = await generate(request(input));
  assert.equal(response.status, 500);
  assert.equal((await response.json()).error, "Could not extract image from response");
});

test("improve uses default model, forwards prompt and trims text", async () => {
  completion({ content: "  A lighthouse at dusk\n" });
  await check(await improve(request({ prompt: input.prompt })), 200, { prompt: "A lighthouse at dusk" });
  const [call] = calls;
  assertHeaders(call);
  assert.equal(call.body.model, "google/gemini-2.5-flash");
  assert.equal(call.body.messages[0].role, "system");
  assert.deepEqual(call.body.messages[1], { role: "user", content: input.prompt });
});

test("improve rejects empty completions", async () => {
  completion({ content: null });
  await check(await improve(request(input)), 500, { error: "No content in LLM response" });
});

test("moodboard forwards selected model and parses fenced JSON", async () => {
  completion({ content: '```json\n{"colors":["#ffffff"]}\n```' });
  await check(await moodboard(request(input)), 200, { colors: ["#ffffff"] });
  assert.equal(calls[0].body.model, input.model);
  assert.ok(calls[0].body.messages[1].content.endsWith(input.prompt));
});

test("moodboard limits website HTML to 15000 characters", async () => {
  const url = "https://example.org/";
  const html = "x".repeat(15000);
  replies.set(url, new Response(html + "discard"));
  completion({ content: '{"tone":"calm"}' });
  await check(await moodboard(request({ url })), 200, { tone: "calm" });
  assert.equal(calls[0].headers.has("authorization"), false);
  const content = calls[1].body.messages[1].content;
  assert.ok(content.includes(url));
  assert.ok(content.endsWith(html));
});

test("moodboard reports malformed JSON", async () => {
  completion({ content: "no JSON" });
  const response = await moodboard(request(input));
  assert.equal(response.status, 500);
  assert.ok((await response.json()).error);
});

function modelEntry(kind) {
  return {
    endpoints: [], supported_voices: null, links: { details: api + "/model/test/" + kind },
    id: "test/" + kind, canonical_slug: "test/" + kind, created: 1700000000,
    name: "Test: " + kind, description: "Fixture", context_length: 4096,
    architecture: { modality: "text->" + kind, input_modalities: ["text"], output_modalities: [kind] },
    pricing: { prompt: "0", completion: "0" }, top_provider: { is_moderated: false },
    per_request_limits: null, supported_parameters: [], default_parameters: null,
  };
}

function catalog(data, total = data.length, next = null) {
  return Response.json({ total_count: total, links: { next }, data });
}

function discovery(videoResponse) {
  for (const kind of ["image", "video", "text"]) {
    replies.set(api + "/models?output_modalities=" + kind, catalog([modelEntry(kind)]));
  }
  replies.set(api + "/videos/models", videoResponse);
}

test("models filters modalities, normalizes labels and audio flags, caches for five minutes", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1700000000000 });
  discovery(Response.json({ data: [{
    id: "openai/sora-2-pro", supported_durations: [5], supported_resolutions: ["720p"],
    supported_aspect_ratios: ["16:9"], generate_audio: true,
  }] }));
  const expected = {
    image: [{ id: "test/image", label: "image" }],
    video: [{ id: "test/video", label: "video" }],
    text: [{ id: "test/text", label: "text" }],
    videoModelConfigs: { "openai/sora-2-pro": {
      durations: [5], resolutions: ["720p"], aspectRatios: ["16:9"],
      supportsAudio: true, requiresAudio: true,
    } },
  };
  await check(await models(), 200, expected);
  assert.ok(calls.every(call => call.method === "GET"));
  t.mock.timers.tick(299999);
  await check(await models(), 200, expected);
  assert.equal(calls.length, 4);
  t.mock.timers.tick(1);
  discovery(new Response(null, { status: 503 }));
  await check(await models(), 200, { ...expected, videoModelConfigs: {} });
  t.mock.timers.tick(300000);
  discovery(Response.json([]));
  replies.set(api + "/models?output_modalities=text",
    Response.json({ error: { code: 400, message: "Bad filter" } }, { status: 400 }));
  await check(await models(), 502, { error: "Failed to fetch models from OpenRouter" });
});

test("models returns all 501 text entries in order across the SDK page boundary", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1800000000000 });
  discovery(Response.json([]));
  const entries = Array.from({ length: 501 }, (_, index) => ({
    ...modelEntry("text"), id: "test/" + index, name: "Model " + index,
  }));
  replies.set(api + "/models?output_modalities=text", paged => {
    if (!paged) return catalog(entries);
    const next = api + "/models?offset=500&output_modalities=text";
    replies.set(next, catalog(entries.slice(500), entries.length));
    return catalog(entries.slice(0, 500), entries.length, next + "&limit=500");
  });
  const response = await models();
  assert.equal(response.status, 200);
  const { text } = await response.json();
  assert.deepEqual(text, entries.map(entry => ({ id: entry.id, label: entry.name })));
});

const job = { params: Promise.resolve({ jobId: "job1" }) };
test("protected routes reject missing credentials before sending requests", async () => {
  for (const handler of [generate, improve, moodboard, submit, poll, download]) {
    await check(await handler(request(undefined, null), job), 401, { error: "Missing API key" });
  }
});

test("invalid inputs fail locally", async () => {
  for (const handler of [generate, improve, moodboard, submit]) {
    assert.equal((await handler(request({}))).status, 400);
  }
});

test("video submission, polling and indexed binary download use direct HTTP", async () => {
  const payload = { ...input, generate_audio: false, seed: 0, duration: 5, resolution: "720p" };
  const videos = api + "/videos";
  replies.set(videos + "/models", Response.json([{
    id: input.model, supported_durations: [5], supported_parameters: ["generate_audio"],
  }]));
  replies.set(videos, Response.json({ id: "job1" }));
  await check(await submit(request(payload)), 200, { id: "job1" });
  assert.deepEqual(calls[1].body, payload);
  replies.set(videos + "/job1", Response.json({ status: "completed" }));
  await check(await poll(request(), job), 200, { status: "completed" });
  const bytes = new Uint8Array([0, 255, 42]);
  replies.set(videos + "/job1/content?index=1", new Response(bytes));
  const response = await download(request(undefined, "offline", "?index=1"), job);
  assert.equal(response.headers.get("content-type"), "video/mp4");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  assert.deepEqual(calls.map(call => call.method), ["GET", "POST", "GET", "GET"]);
  calls.slice(1).forEach(assertHeaders);
});

test("video submission preserves a non-JSON upstream error status", async () => {
  replies.set(api + "/videos/models", Response.json([]));
  replies.set(api + "/videos", new Response("Too large", { status: 413 }));
  await check(await submit(request(input)), 413, { error: "Request too large — try smaller or fewer reference images." });
});

test("generate returns an upstream 503 without retrying", { timeout: 5000 }, async () => {
  replies.set(chat, Response.json({ error: { code: 503, message: "Down" } }, { status: 503 }));
  await check(await generate(request(input)), 503, { error: "Down" });
  assert.equal(calls.length, 1);
});

test("models returns 502 on an upstream 503 without retrying", { timeout: 5000 }, async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1900000000000 });
  discovery(Response.json([]));
  for (const kind of ["image", "video", "text"]) {
    replies.set(api + "/models?output_modalities=" + kind,
      Response.json({ error: { code: 503, message: "Down" } }, { status: 503 }));
  }
  await check(await models(), 502, { error: "Failed to fetch models from OpenRouter" });
  assert.equal(calls.length, 4);
});

const { videoCapabilities } = await import("../lib/video-models.ts");
const {
  emptyPreferences, resolveVideo, videoAdjustments, loadPreferences, savePreferences, readOverrides,
} = await import("../lib/video-settings.ts");
const optional = {
  id: "test/short", supported_durations: [5, 2, 3, -1, 2],
  supported_resolutions: ["480p", "720p"], supported_aspect_ratios: ["9:16", "16:9"],
  generate_audio: false,
  output_modalities: [{ type: "video", supported_parameters: { generate_audio: {} } }],
};
const muse = { id: "meta/muse-video-2-20261216", supported_durations: [4, 6] };

test("short clips, Auto and audio restrictions reach the provider", async () => {
  for (const [metadata, duration, audio, expected] of [
    [optional, 2, undefined, true],
    [optional, 3, false, false],
    [optional, -1, true, true],
    [muse, 4, false, true],
    [{ id: "always", generate_audio: true, output_modalities: [{ type: "video", supported_parameters: {} }] }, undefined, false, true],
    [{ id: "silent", generate_audio: false }, undefined, true, undefined],
    [{ id: "unknown" }, undefined, false, undefined],
  ]) {
    replies.set(api + "/videos/models", Response.json({ data: [metadata] }));
    replies.set(api + "/videos", Response.json({ id: "job" }));
    const body = { model: metadata.id, prompt: "waves" };
    if (duration !== undefined) body.duration = duration;
    await check(await submit(request({ ...body, generate_audio: audio })), 200, { id: "job" });
    if (expected !== undefined) body.generate_audio = expected;
    assert.deepEqual(calls.at(-1).body, body);
  }
});

test("unsupported durations never start jobs", async () => {
  for (const duration of [0, -1, 2, 5, "4"]) {
    replies.set(api + "/videos/models", Response.json([muse]));
    assert.equal((await submit(request({ ...input, model: muse.id, duration }))).status, 400);
  }
  assert.ok(calls.every(call => call.method === "GET"));
});

test("model restrictions preserve preferences across switches and break ties downward", () => {
  const prefs = { global: { duration: 2, generateAudio: false }, models: {} };
  const short = videoCapabilities(optional);
  const restricted = videoCapabilities(muse);
  const initial = resolveVideo(short, emptyPreferences, optional.id, {});
  assert.deepEqual([initial.duration, initial.aspectRatio, initial.resolution, initial.generateAudio],
    [5, "16:9", "720p", true]);
  assert.equal(resolveVideo(short, prefs, optional.id, {}).duration, 2);
  const adjusted = resolveVideo(restricted, prefs, muse.id, {});
  assert.equal(adjusted.duration, 4);
  assert.match(videoAdjustments("Muse Video 2", adjusted, restricted), /requires a minimum of 4 seconds/);
  assert.equal(adjusted.generateAudio, true);
  assert.equal(resolveVideo(short, prefs, optional.id, {}).duration, 2);
  assert.equal(resolveVideo(restricted, emptyPreferences, muse.id, {}).duration, 4);
  assert.equal(resolveVideo(short, prefs, optional.id, { [optional.id]: { duration: 4 } }).duration, 3);
});

test("saved settings, model reset, draft restoration and full reset", () => {
  const data = new Map();
  const storage = {
    setItem: (key, value) => data.set(key, value),
    getItem: key => data.get(key),
    removeItem: key => data.delete(key),
  };
  const global = { duration: 2, generateAudio: false, resolution: "480p" };
  const models = { [optional.id]: { duration: 3, aspectRatio: "9:16" } };
  savePreferences(storage, { global, models });
  const resolve = (drafts = {}) => resolveVideo(videoCapabilities(optional), loadPreferences(storage), optional.id, drafts);
  assert.equal(resolve().duration, 3);
  assert.equal(resolve().generateAudio, false);
  assert.equal(resolve().resolution, "480p");
  const draft = { [optional.id]: { duration: -1, generateAudio: true } };
  const restored = resolve(readOverrides(JSON.parse(JSON.stringify(draft))));
  assert.equal(restored.duration, -1);
  assert.equal(restored.generateAudio, true);
  assert.equal(restored.aspectRatio, "9:16");
  savePreferences(storage, { global, models: {} });
  assert.equal(resolve().duration, 2);
  savePreferences(storage, emptyPreferences);
  assert.equal(data.size, 0);
  assert.equal(resolve().duration, 5);
});

test("metadata outage blocks unverified durations and omits unknown audio", async () => {
  replies.set(api + "/videos/models", new Response(null, { status: 503 }));
  assert.equal((await submit(request({ ...input, duration: 2 }))).status, 503);
  replies.set(api + "/videos/models", new Response(null, { status: 503 }));
  replies.set(api + "/videos", Response.json({ id: "job" }));
  assert.equal((await submit(request({ ...input, generate_audio: true }))).status, 200);
  assert.deepEqual(calls.at(-1).body, input);
});

const { durationRange, withoutDuration } = await import("../lib/video-settings.ts");
const { estimateVideo } = await import("../lib/video-cost.ts");
const { clipName, nextTake, reserveTake, loadTakes, takesKey } = await import("../lib/video-names.ts");

test("duration labels distinguish gaps, Auto and continuous choices", () => {
  assert.equal(durationRange([4, 6, 8]), "4s, 6s, 8s");
  assert.equal(durationRange([-1, 4, 5, 6]), "4–6s, Auto");
  assert.equal(durationRange([-1]), "Auto");
  assert.equal(durationRange([]), "Provider default");
  assert.equal(durationRange([5]), "5s");
});

test("short and long durations resolve exactly and resetting duration preserves audio", () => {
  const config = videoCapabilities({ ...optional, supported_durations: Array.from({length: 30}, (_,i) => i+1) });
  for (const duration of [1, 2, 3, 15, 30]) {
    const drafts = { short: { duration, generateAudio: false } };
    assert.equal(resolveVideo(config, emptyPreferences, "short", drafts).duration, duration);
    assert.deepEqual(withoutDuration(drafts, "short"), { short: { generateAudio: false } });
  }
});

test("price uses the effective duration, output resolution, audio tier and reference charges", () => {
  const config = videoCapabilities({ ...muse, pricing_skus: {
    video_input_seconds: "0.08", video_output_seconds_720p: "0.08",
  } });
  const adjusted = resolveVideo(config, { global: { duration: 2 }, models: {} }, muse.id, {});
  assert.equal(estimateVideo(config, adjusted.duration, "720p", true, 0).usd, 0.32);
  const tiers = { pricingSkus: {
    duration_seconds_with_audio: "0.40", duration_seconds_without_audio: "0.20",
    duration_seconds_with_audio_4k: "0.60", duration_seconds_without_audio_4k: "0.40",
  } };
  assert.equal(estimateVideo(tiers, 10, "4K", true, 0).usd, 6);
  assert.equal(estimateVideo(tiers, 10, "720p", false, 0).usd, 2);
  assert.equal(estimateVideo(tiers, -1, "720p", true, 0).label, "$0.40/s");
  const cents = { pricingSkus: {
    cents_per_video_output_second_480p: "0.5", cents_per_video_output_second_720p: "3",
    cents_per_image_input: "1", minimum_cents_per_generation: "2",
  } };
  assert.equal(estimateVideo(cents, 1, "480p", true, 0).usd, 0.02);
  assert.equal(estimateVideo(cents, 5, "480p", true, 2).usd, 0.045);
  assert.equal(estimateVideo(cents, 10, "720p", true, 0).label, "Est. $0.30");
});

test("missing, token-based and ambiguous pricing never report a free generation", () => {
  for (const pricingSkus of [undefined, {}, { video_tokens: "0.01" }, { duration_seconds: "bad" },
    { duration_seconds: "0" }, { duration_seconds_4k: "1" },
    { duration_seconds: "0.20", unknown_tier: "0.25" }]) {
    assert.equal(estimateVideo({ pricingSkus }, 5, "720p", false, 0).label, "Estimate unavailable");
  }
});

test("clip names handle fallback prompts, Unicode and unsafe paths", () => {
  assert.equal(clipName("", "one two three four five six seven", "today"), "one two three four five six");
  assert.equal(clipName("", "!!!", "2026-12-30"), "video-2026-12-30");
  assert.equal(nextTake("../Café 雨?! .mp4", {}).filename, "café-雨.mp4");
  assert.equal(nextTake("CON", {}).filename, "video-con.mp4");
});

test("previews never consume takes, renames and repeated downloads keep stable filenames", () => {
  const data = new Map();
  const storage = { getItem: k => data.get(k), setItem: (k, v) => data.set(k, v) };
  const preview = name => nextTake(name, loadTakes(storage)).filename;
  assert.equal(preview("Paper boat"), "paper-boat.mp4");
  assert.equal(data.size, 0);
  const first = reserveTake(storage, "Paper Boat").take;
  assert.equal(first.filename, "paper-boat.mp4");
  assert.equal(preview("paper-boat!"), "paper-boat-02.mp4");
  reserveTake(storage, "Paper boat 02");
  assert.equal(reserveTake(storage, "Paper boat").take.filename, "paper-boat-03.mp4");
  assert.equal(nextTake("Paper Boat", loadTakes(storage), first).filename, first.filename);
  const renamed = reserveTake(storage, "Rain", first).take;
  assert.equal(renamed.filename, "rain.mp4");
  assert.equal(reserveTake(storage, "RAIN!", renamed).take.filename, "rain.mp4");
  assert.equal(preview("Rain"), "rain-02.mp4");
  data.delete(takesKey);
  assert.equal(preview("Rain"), "rain.mp4");
});
