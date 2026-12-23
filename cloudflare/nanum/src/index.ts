import page from "./index.html?raw";
import { PHRASE, randomPhrase } from "./phrase.ts";
import { quotaKey, release, reserve } from "./quota.ts";

// Also set in index.html. Cloudflare rejects larger request bodies on Free and Pro plans.
const MAX_FILE_SIZE = 100_000_000;
const MAX_NAME_BYTES = 255;
const LIFETIME_MS = 24 * 60 * 60 * 1000;

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const path = new URL(request.url).pathname.slice(1);
    switch (request.method) {
      case "GET":
      case "HEAD":
        return path === "" ? home() : download(path, env);
      case "PUT":
        return upload(path, request, env, ctx);
      default:
        return text("Method not allowed", 405, { Allow: "GET, HEAD, PUT" });
    }
  },
} satisfies ExportedHandler<Env>;

function home(): Response {
  const nonce = crypto.randomUUID();
  return new Response(page.replaceAll("__NONCE__", nonce), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        `style-src 'nonce-${nonce}'`,
        "connect-src 'self'",
        "form-action 'self'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
      ].join("; "),
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function download(phrase: string, env: Env): Promise<Response> {
  if (!PHRASE.test(phrase)) return text("Not found", 404);

  const file = await env.BUCKET.get(fileKey(phrase));
  if (!file) return text("Not found", 404);
  // The bucket's lifecycle rule can take another day to delete expired files.
  if (Date.now() - file.uploaded.getTime() >= LIFETIME_MS) {
    await file.body.cancel();
    return text("Not found", 404);
  }

  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Length": String(file.size),
    "X-Content-Type-Options": "nosniff",
  });
  file.writeHttpMetadata(headers);
  return new Response(file.body, { headers });
}

async function upload(
  path: string,
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  if (!(await isAuthorized(request, env))) {
    return text("Invalid upload token", 401, { "WWW-Authenticate": "Bearer" });
  }

  const name = parseName(path);
  if (!name) return text("Invalid filename", 400);

  const length = request.headers.get("Content-Length");
  if (!length || !/^\d+$/.test(length)) return text("Content-Length is required", 411);
  const size = Number(length);
  if (size > MAX_FILE_SIZE) return text("File is larger than 100 MB", 413);

  const quota = quotaKey(new Date());
  if (!(await reserve(env.BUCKET, quota, size))) {
    return text("Daily upload quota reached. Try again after 00:00 UTC.", 429);
  }

  const phrase = randomPhrase();
  let stored: R2Object | null = null;
  try {
    // R2 stores the object only once the whole body has arrived, and only if the key is free.
    stored = await env.BUCKET.put(fileKey(phrase), request.body ?? "", {
      onlyIf: new Headers({ "If-None-Match": "*" }),
      httpMetadata: {
        contentType: "application/octet-stream",
        contentDisposition: attachment(name),
      },
    });
  } catch (error) {
    console.error("Upload failed", error);
  }
  if (!stored) {
    ctx.waitUntil(release(env.BUCKET, quota, size));
    return text("Upload failed. Try again.", 503);
  }

  return text(new URL(`/${phrase}`, request.url).href, 201);
}

async function isAuthorized(request: Request, env: Env): Promise<boolean> {
  const token = /^Bearer (.+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token || !env.UPLOAD_TOKEN) return false;
  // Hashing gives timingSafeEqual the equal lengths it needs.
  const [actual, expected] = await Promise.all([sha256(token), sha256(env.UPLOAD_TOKEN)]);
  return crypto.subtle.timingSafeEqual(actual, expected);
}

function sha256(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

function parseName(path: string): string | null {
  let name: string;
  try {
    name = decodeURIComponent(path);
  } catch {
    return null;
  }
  // oxlint-disable-next-line no-control-regex
  if (name === "" || /[/\\\u0000-\u001f\u007f]/.test(name)) return null;
  return new TextEncoder().encode(name).length > MAX_NAME_BYTES ? null : name;
}

/** RFC 6266: an ASCII fallback plus the exact name in UTF-8. */
function attachment(name: string): string {
  const fallback = name.replace(/[^ -~]|["%]/g, "_");
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

function fileKey(phrase: string): string {
  return `files/${phrase}`;
}

function text(body: string, status: number, headers?: Record<string, string>): Response {
  return new Response(`${body}\n`, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}
