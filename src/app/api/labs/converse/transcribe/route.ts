import OpenAI from "openai";
import { TRANSCRIBE_USD_PER_MINUTE } from "@/lib/converse/model";
import {
  clientKey,
  rateLimiter,
  tooManyRequests,
} from "@/lib/server/rateLimit";
import { crossSiteRefused, isSameOrigin } from "@/lib/server/sameOrigin";

/**
 * **Speech to text for browsers without their own** (Passport Lab, M1183).
 *
 * Chrome, Edge and Safari transcribe on the device's own speech service, for
 * free, and the Lab uses that first. Firefox and some in-app browsers have
 * none; for them the page records a short clip and sends it here, where — only
 * if `OPENAI_API_KEY` is configured — OpenAI transcribes it. The key never
 * leaves the server. Without one this answers 503 and the page says to type.
 *
 * `GET` says whether it is available, so the page knows before asking for the
 * microphone. Clips are capped at 4 MB (a couple of minutes of Opus) and never
 * stored; a per-client limit keeps it a cost brake.
 */
const limiter = rateLimiter({
  limits: [
    { max: 10, windowMs: 60_000 },
    { max: 60, windowMs: 60 * 60_000 },
  ],
});

const MODEL = () =>
  process.env.OPENAI_TRANSCRIBE_MODEL ?? "gpt-4o-mini-transcribe";

export function GET() {
  return Response.json(
    {
      available: Boolean(process.env.OPENAI_API_KEY),
      model: process.env.OPENAI_API_KEY ? MODEL() : null,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return crossSiteRefused();
  if (!process.env.OPENAI_API_KEY)
    return Response.json({ error: "unavailable" }, { status: 503 });
  const type = request.headers.get("content-type") ?? "";
  if (!/^audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)/.test(type))
    return Response.json({ error: "audio" }, { status: 415 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 4_000_000)
    return Response.json({ error: "too-large" }, { status: 413 });

  const decision = limiter.take(clientKey(request.headers));
  if (!decision.ok) return tooManyRequests(decision.retryAfterSeconds);

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > 4_000_000)
    return Response.json({ error: "audio" }, { status: 400 });
  const seconds = Number(request.headers.get("x-clip-seconds") ?? "0");
  const ext =
    type.includes("mp4") || type.includes("m4a") || type.includes("aac")
      ? "m4a"
      : type.includes("ogg")
        ? "ogg"
        : type.includes("wav")
          ? "wav"
          : type.includes("mpeg")
            ? "mp3"
            : "webm";

  const started = performance.now();
  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 15_000,
      maxRetries: 0,
    });
    const result = await client.audio.transcriptions.create({
      file: new File([bytes], `clip.${ext}`, { type: type.split(";")[0] }),
      model: MODEL(),
      language: "en",
      prompt:
        "Someone in the Okanagan, British Columbia, asking a local discovery app for things to do: Vernon, Kelowna, SilverStar, Lake Country, hot chocolate.",
    });
    return Response.json(
      {
        text: result.text.trim(),
        model: MODEL(),
        ms: Math.round(performance.now() - started),
        costUsd:
          Number.isFinite(seconds) && seconds > 0
            ? (Math.min(seconds, 120) / 60) * TRANSCRIBE_USD_PER_MINUTE
            : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "transcription" }, { status: 502 });
  }
}
