import assert from "node:assert/strict";
import test from "node:test";
import { generate, improve, models, moodboard, request } from "./routes.mjs";

const enabled = process.env.RUN_OPENROUTER_LIVE === "1";
const key = process.env.OPENROUTER_TEST_KEY?.trim();
const textModel = process.env.OPENROUTER_TEXT_MODEL?.trim();
const imageModel = process.env.OPENROUTER_IMAGE_MODEL?.trim();

async function read(response, operation) {
  // Keep credentials, provider responses and generated data out of test logs.
  assert.equal(response.status, 200, operation + " returned HTTP " + response.status);
  return response.json();
}

test("live OpenRouter discovery, prompt, moodboard and image", {
  skip: enabled ? false : "Set RUN_OPENROUTER_LIVE=1 to enable paid calls",
  timeout: 180000,
}, async () => {
  assert.ok(key && textModel && imageModel,
    "Set OPENROUTER_TEST_KEY, OPENROUTER_TEXT_MODEL and OPENROUTER_IMAGE_MODEL before running");
  const catalog = await read(await models(), "discovery");
  assert.ok(catalog.text.some(entry => entry.id === textModel), "Text model missing from catalog");
  assert.ok(catalog.image.some(entry => entry.id === imageModel), "Image model missing from catalog");
  assert.ok(catalog.video.length > 0, "Video model list empty");

  const prompt = "A blue ceramic cup on a white table";
  const text = { model: textModel, prompt };
  const improved = await read(await improve(request(text, key)), "improve");
  assert.ok(typeof improved.prompt === "string" && improved.prompt.trim().length > 0);

  const brand = await read(await moodboard(request(text, key)), "moodboard");
  assert.ok(Array.isArray(brand.colors) && brand.colors.length > 0);
  assert.ok(typeof brand.stylePrompt === "string" && brand.stylePrompt.trim().length > 0);

  const generated = await read(await generate(request({
    model: imageModel, prompt, aspectRatio: "1:1", resolution: "1K",
  }, key)), "generate");
  assert.ok(typeof generated.model === "string" && generated.model.length > 0);
  assert.ok(typeof generated.imageUrl === "string" &&
    /^(data:image\/[^;]+;base64,|https:\/\/).+/.test(generated.imageUrl), "Missing image URL");
});
