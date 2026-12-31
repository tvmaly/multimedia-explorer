# Multimedia Explorer

Generate AI videos and images on your own computer, using dozens of models, and pay only for what you generate.

> This is a fork of [OpenRouterTeam/multimedia-explorer](https://github.com/OpenRouterTeam/multimedia-explorer). See [what's different in this fork](#whats-different-in-this-fork).

## What it is

A small web app that you run locally. You pick a video or image model, type a prompt, and get a result you can download. The models run on [OpenRouter](https://openrouter.ai), which gives you access to many providers through one account, so you don't need a powerful computer or a separate signup for each model.

## Who it is for

Anyone who wants to try low-cost AI video models **without an expensive, locked-in subscription**. You add credits to an OpenRouter account and pay as you go. You can compare models, make a few clips and stop whenever you like.

For example, a 5-second clip at 480p with Grok Imagine Video 1.5 Lite costs about **$0.10** (listed at $0.02 per second in December 2026). Prices vary a lot between models and can change, so check [OpenRouter's model list](https://openrouter.ai/models?output_modalities=video) before you generate.

## Getting started

### What you need

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org) 20.9 or newer (includes npm)
- An [OpenRouter account](https://openrouter.ai) with a small amount of [credit](https://openrouter.ai/settings/credits)

### 1. Install and run

```bash
git clone https://github.com/tvmaly/multimedia-explorer.git
cd multimedia-explorer
npm install
npm run dev
```

Leave that terminal open and go to [http://localhost:3000](http://localhost:3000). To stop the app later, press `Ctrl+C` in the terminal.

### 2. Sign in

Close the welcome window, click **Sign in with OpenRouter** and approve access. You'll be sent back to the app. There is no API key to copy.

### 3. Generate your first video

1. Under **Choose a model**, click **Video**, then pick **Grok Imagine Video 1.5 Lite** from the list.
2. Open **Output Settings** and choose **16:9**, **480p** and **5s**. Shorter clips and lower resolutions cost less.
3. Type a prompt, such as:

   > A paper boat drifting down a rainy city street at night, neon reflections, slow cinematic tracking shot

4. Click **Generate Video**. This is the step that spends credits.
5. Keep the tab open while it works. The video plays on the page when it's ready.
6. Click **Download** to save the MP4. Do this for any clip you want to keep, because the app doesn't store video files and OpenRouter's copy can expire.

Next, try the same prompt with another model, or add a starting picture under **Input Images**. Some models in the list only edit, upscale or animate existing media, so check a model's OpenRouter page if a text prompt alone doesn't work.

### Video duration and defaults

In **Settings**, choose a global **Preferred duration**, aspect ratio, resolution and audio preference. The initial defaults are 5 seconds, 16:9, 720p and audio on. Under **Model overrides**, select a model and change any field or choose **Inherit** to follow the global value. Changes save automatically in this browser. Reset one model or all video defaults from Settings. **Delete Data** also clears these preferences.

- For a two-second clip, set the global duration to **2s**, return to **Generate** and select a video model that lists **2s** in **Output Settings**. Try “A raindrop splashes into a puddle.”
- For a three-second clip, choose **3s** in **Output Settings** on a compatible model. Try “A paper airplane glides across the desk.” Quick changes apply to that model in this draft and take priority over saved settings. Choose **Clear draft settings for this model** to use your saved preferences again.

Check the duration before generating. The app keeps your model and uses the closest supported duration, choosing the shorter one on ties. A 2s preference becomes 4s on [Muse Video 2](https://openrouter.ai/meta/muse-video-2-20261216) and returns to 2s when you switch back to a compatible model. **Auto** lets the provider choose the duration. Models with mandatory audio keep it on.

The model selector lists each model’s supported lengths. A range like **1–15s** includes every whole second. A list like **4s, 6s, 8s** allows only those choices. For longer lists, type a number of seconds in **Output Settings**, use the presets, or press **−** and **+** to move between supported lengths. **Use preferred duration** resets just the duration and keeps your other draft changes.

### Estimated cost

Look beside **Duration** or in the collapsed **Output Settings** summary for the estimated price in USD. Hover over the price for the calculation. For example, at $0.03 per second a 10-second clip costs about $0.30 before any input charges. The estimate uses the actual duration selected for submission, resolution, audio setting, applicable reference image fees and published minimum charges.

**Auto** can show a per-second rate. **Estimate unavailable** means the app cannot reliably calculate the price, for example when billing depends on video tokens. You can still generate. [OpenRouter’s billing details](https://openrouter.ai/docs/api_reference/videos#billing) explain why final charges may differ.

### Naming and downloading takes

Enter **Video name** above the prompt to preview the next download. “Paper Boat” gives you `paper-boat.mp4`, then `paper-boat-02.mp4` and `paper-boat-03.mp4` for subsequent successful takes. Leave it blank to use the first six prompt words or a date if needed. Failed jobs do not consume numbers.

Choose **Rename** on a result or reopen a video from history to change its name. Each download of that take uses the saved name. Files already on disk stay untouched, and your browser may append a suffix if a file already exists. Take counters stay in this browser even after a clip leaves the 50-entry history. **Delete Data** clears them.

### If something goes wrong

| Problem | What to do |
|---|---|
| "Insufficient credits" or similar | [Add credits](https://openrouter.ai/settings/credits) to your OpenRouter account. |
| The model list is empty | Check your internet connection, then reload the page. |
| The terminal shows a port other than 3000 | Another program is using port 3000. Stop it and run `npm run dev` again, so sign-in can return to the expected address. |
| A model rejects your request | Try different output settings, or a model that supports text-to-video. |

### Optional: use an API key instead of signing in

Copy `.env.example` to `.env.local`, uncomment the line and add your [OpenRouter key](https://openrouter.ai/settings/keys):

```
NEXT_PUBLIC_OPENROUTER_API_KEY=sk-or-v1-...
```

Restart the app afterwards. This is for local use only: the key is included in the code sent to the browser, so never deploy the app publicly with it set.

## What else it does

- **Image generation.** Switch to **Image** and use the same prompt box. Click **Add as Input** on a result to use it as a starting point for a video.
- **Improve Prompt.** Has a text model rewrite your prompt with more detail. This uses a small amount of credit.
- **Set a Mood/Brand.** Enter a website URL or describe a style, and a text model extracts colors, personality and tone. The mood applies to image generation only.
- **Up-to-date models.** The model lists come from OpenRouter while the app runs, so new models appear without a code change.
- **History.** Your last 50 generations appear as dots on the left. Click one to restore its prompt and settings.

Your sign-in key, settings and history are stored in your browser. Prompts and input images are sent to OpenRouter and the model's provider when you generate.

## What's different in this fork

Compared with [the original project](https://github.com/OpenRouterTeam/multimedia-explorer):

- **Newer OpenRouter SDK.** Upgraded `@openrouter/sdk` from 0.9 to 1.5.283 and updated the code for its new API.
- **Errors show up right away.** The new SDK retries server errors for up to an hour by default. This fork turns that off for all SDK calls, so you don't wait on a hidden retry loop.
- **Complete model lists.** Model discovery uses the SDK's built-in filter and loads every page of results.
- **Automated tests.** Added offline tests for the API routes and an optional live test.
- **npm instead of Bun.** `package-lock.json` replaces `bun.lock`.
- **Newer Next.js.** Upgraded from 16.1.6 to 16.5.3.
- **New README.** Focused on getting your first video made.

## Running the tests

The tests need **Node.js 26** (tested on 26.0.0), which is newer than the app itself requires. Run `npm install` first.

### Offline tests

These are free, need no API key and make no network requests:

```bash
npm test
```

### Live test

The live test calls the real OpenRouter API and **spends credits**. It loads the model lists, then makes one prompt improvement, one moodboard and one image. It does not generate a video.

1. Create a [new API key](https://openrouter.ai/settings/keys) just for testing, and give it a low credit limit.
2. In a macOS or Linux terminal (or Git Bash or WSL on Windows), run this line, paste the key and press Enter. Nothing appears as you paste.

   ```bash
   read -rs OPENROUTER_TEST_KEY
   ```

3. Choose one text model and one image model, then run the test:

   ```bash
   export OPENROUTER_TEST_KEY
   export OPENROUTER_TEXT_MODEL="openai/gpt-5.4-mini"
   export OPENROUTER_IMAGE_MODEL="google/gemini-3.1-flash-lite-image"
   RUN_OPENROUTER_LIVE=1 npm run test:live
   ```

4. Expect `pass 1` and `skipped 0`. Then clear the key from your terminal:

   ```bash
   unset OPENROUTER_TEST_KEY OPENROUTER_TEXT_MODEL OPENROUTER_IMAGE_MODEL
   ```

If a model is reported missing from the catalog, replace it with a current ID from [OpenRouter's model list](https://openrouter.ai/models). The test doesn't read `.env.local`, and it is skipped unless `RUN_OPENROUTER_LIVE=1` is set.

## For developers

Built with [Next.js](https://nextjs.org) 16 (App Router), [React](https://react.dev) 19, [Tailwind CSS](https://tailwindcss.com) 4, TypeScript 5 and the [OpenRouter SDK](https://www.npmjs.com/package/@openrouter/sdk). Text, image and model list requests use the SDK. Video requests call OpenRouter's HTTP API directly.

| App route | Purpose | OpenRouter endpoint (under `/api/v1`) |
|---|---|---|
| `GET /api/models` | List image, video and text models, plus video options | `GET /models`, `GET /videos/models` |
| `POST /api/generate` | Generate an image | `POST /chat/completions` |
| `POST /api/improve-prompt` | Rewrite a prompt | `POST /chat/completions` |
| `POST /api/moodboard` | Extract a brand identity from a URL or description | `POST /chat/completions` |
| `POST /api/video/submit` | Check capabilities and start a video job | `GET /videos/models`, `POST /videos` |
| `GET /api/video/[jobId]` | Check a video job (the app polls every 5 seconds) | `GET /videos/{jobId}` |
| `GET /api/video/[jobId]/content` | Download a finished video | `GET /videos/{jobId}/content` |

```
app/page.tsx    Main page and state
app/api/        The routes above
components/     Form, cards, result and history
hooks/          Model loading, sign-in and video job polling
lib/            SDK client, OAuth, browser storage and shared types
tests/          Offline and live tests
```

## Credits and license

Originally created by [OpenRouter](https://github.com/OpenRouterTeam/multimedia-explorer). This fork is maintained separately.

MIT
