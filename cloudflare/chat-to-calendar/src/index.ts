import { parseDrafts } from "./drafts.ts";
import { SCHEMA, systemPrompt } from "./prompt.ts";

const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_MESSAGE = 8000;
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

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const message = body?.message;
  const now = body?.now;
  if (typeof message !== "string" || !message.trim()) return failure("Empty message", 400);
  if (message.length > MAX_MESSAGE) {
    return failure("Message too long", 413);
  }
  if (typeof now !== "string" || !isLocalTime(now)) return failure("Invalid time", 400);

  let answer: unknown;
  try {
    answer = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: systemPrompt(now) },
        { role: "user", content: message },
      ],
      temperature: 0,
      max_completion_tokens: 1500,
      chat_template_kwargs: { enable_thinking: false },
      response_format: {
        type: "json_schema",
        json_schema: { name: "drafts", schema: SCHEMA },
      },
    });
  } catch {
    // Most likely the daily free allocation is used up. The error itself may quote the message.
    return failure("AI unavailable or out of quota", 503);
  }
  try {
    return Response.json({ items: parseDrafts(answerText(answer)) });
  } catch {
    return failure("Unreadable answer, try again", 502);
  }
}

function answerText(answer: unknown): string {
  const { choices } = answer as { choices?: { message?: { content?: string | null } }[] };
  return choices?.[0]?.message?.content ?? "";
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
