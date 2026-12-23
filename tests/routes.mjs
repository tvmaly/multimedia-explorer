import { registerHooks } from "node:module";
import { NextRequest } from "next/server.js";

// Resolve the app's Next.js and tsconfig imports for Node's native TS loader.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      specifier = new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href;
    }
    if (specifier === "next/server") specifier = "next/server.js";
    return nextResolve(specifier, context);
  },
});

export const { POST: generate } = await import("../app/api/generate/route.ts");
export const { POST: improve } = await import("../app/api/improve-prompt/route.ts");
export const { POST: moodboard } = await import("../app/api/moodboard/route.ts");
export const { GET: models } = await import("../app/api/models/route.ts");
export const { POST: submit } = await import("../app/api/video/submit/route.ts");
export const { GET: poll } = await import("../app/api/video/[jobId]/route.ts");
export const { GET: download } = await import("../app/api/video/[jobId]/content/route.ts");

export function request(body, key = "offline", query = "") {
  const headers = new Headers();
  if (key) headers.set("Authorization", "Bearer " + key);
  if (body) headers.set("Content-Type", "application/json");
  return new NextRequest("http://localhost:3000/api/" + query, {
    method: body ? "POST" : "GET",
    headers,
    body: JSON.stringify(body),
  });
}
