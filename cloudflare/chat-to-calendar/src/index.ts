import { parseDrafts, parseTranscript } from "./drafts.ts";
import { SCHEMA, systemPrompt, TRANSCRIBE_PROMPT, TRANSCRIPT_SCHEMA } from "./prompt.ts";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_MESSAGE = 8000;
// The page cuts a tall screenshot into pieces, because small text is read better that way.
const MAX_PIECES = 10;
const MAX_BODY = 8_000_000;
const PAGE_ORIGINS = ["https://misutgarulatte.github.io", "http://localhost:8765"];

// Messages are private: never log them, and never put them in a URL.
export default {
  async fetch(request, env): Promise<Response> {
    const response = await handle(request, env);
    const origin = request.headers.get("Origin");
    if (origin && PAGE_ORIGINS.includes(origin)) {
      response.headers.set("Access-Control-Allow-Origin", origin);
    }
    response.headers.set("Vary", "Origin");
    response.headers.set("Cache-Control", "no-store");
    return response;
  },
} satisfies ExportedHandler<Env>;

async function handle(request: Request, env: Env): Promise<Response> {
  if (new URL(request.url).pathname !== "/drafts") return failure("Not found", 404);
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }
  if (request.method !== "POST") return failure("Method not allowed", 405);
  if (!(await isAuthorized(request, env))) return failure("Wrong key", 401);

  if (Number(request.headers.get("Content-Length")) > MAX_BODY) {
    return failure("Screenshots too large", 413);
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { message = "", images = [], now } = body ?? {};
  if (typeof message !== "string" || !isImages(images)) return failure("Invalid message", 400);
  if (images.flat().length > MAX_PIECES) return failure("Too many screenshots", 413);
  if (!message.trim() && !images.length) return failure("Empty message", 400);
  if (message.length > MAX_MESSAGE) {
    return failure("Message too long", 413);
  }
  if (typeof now !== "string" || !isLocalTime(now)) return failure("Invalid time", 400);

  try {
    // One at a time, because the model skips some when it gets several.
    const read = await Promise.all(images.map((pieces) => transcribe(env, pieces)));
    const text = [message.trim(), ...read].filter(Boolean).join("\n").slice(0, MAX_MESSAGE);
    if (!text) return Response.json({ text, items: [] });
    const answer = await ask(env, SCHEMA, 1500, [
      { role: "system", content: systemPrompt(now, text) },
      { role: "user", content: text },
    ]);
    return Response.json({ text, items: parseDrafts(answer) });
  } catch (error) {
    if (error instanceof ModelError) return failure("AI unavailable or out of quota", 503);
    return failure("Unreadable answer, try again", 502);
  }
}

class ModelError extends Error {}

async function transcribe(env: Env, pieces: string[]): Promise<string> {
  const answer = await ask(env, TRANSCRIPT_SCHEMA, 4000, [
    { role: "system", content: TRANSCRIBE_PROMPT },
    {
      role: "user",
      content: pieces.map((url) => ({ type: "image_url" as const, image_url: { url } })),
    },
  ]);
  return parseTranscript(answer);
}

async function ask(
  env: Env,
  schema: Record<string, unknown>,
  maxTokens: number,
  messages: ChatCompletionsMessagesInput["messages"],
): Promise<string> {
  let answer: unknown;
  try {
    answer = await env.AI.run(MODEL, {
      messages,
      temperature: 0,
      max_completion_tokens: maxTokens,
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: "json_schema", json_schema: { name: "answer", schema } },
    });
  } catch {
    // Most likely the daily free allocation is used up. The error itself may quote the message.
    throw new ModelError();
  }
  return answerText(answer);
}

function answerText(answer: unknown): string {
  const { choices } = answer as { choices?: { message?: { content?: string | null } }[] };
  return choices?.[0]?.message?.content ?? "";
}

// Each screenshot is a list of pieces. Only pictures sent in the request itself are allowed, so
// the model never fetches an address.
function isImages(value: unknown): value is string[][] {
  return (
    Array.isArray(value) &&
    value.every(
      (pieces) =>
        Array.isArray(pieces) &&
        pieces.length > 0 &&
        pieces.every(
          (url) => typeof url === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(url),
        ),
    )
  );
}

function isLocalTime(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}Z`))
  );
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  const token = /^Bearer (.+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token || !env.API_TOKEN) return false;
  // Hashing gives timingSafeEqual the equal lengths it needs.
  const [actual, expected] = await Promise.all([sha256(token), sha256(env.API_TOKEN)]);
  return crypto.subtle.timingSafeEqual(actual, expected);
}

function sha256(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

function failure(error: string, status: number): Response {
  return Response.json({ error }, { status });
}
