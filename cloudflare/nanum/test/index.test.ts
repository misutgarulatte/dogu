import { reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DAILY_QUOTA, quotaKey, reserve } from "../src/quota.ts";

const ORIGIN = "https://nanum.example";
const DAY_MS = 24 * 60 * 60 * 1000;

function fetch(path: string, init?: RequestInit): Promise<Response> {
  return exports.default.fetch(new Request(ORIGIN + path, init));
}

function put(name: string, body: string, headers: Record<string, string> = {}): Promise<Response> {
  return fetch(`/${encodeURIComponent(name)}`, {
    method: "PUT",
    body,
    headers: {
      Authorization: "Bearer test-token",
      "Content-Length": String(new TextEncoder().encode(body).length),
      ...headers,
    },
  });
}

/** Uploads a file and returns the path of its link. */
async function share(name: string, body: string): Promise<string> {
  return new URL(await (await put(name, body)).text()).pathname;
}

async function usedQuota(): Promise<number> {
  const object = await env.BUCKET.get(quotaKey(new Date()));
  return object ? Number(await object.text()) : 0;
}

beforeEach(reset);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("upload and download", () => {
  it("returns a four-word link that downloads the original file", async () => {
    const uploaded = await put("notes.txt", "hello");
    expect(uploaded.status).toBe(201);
    const link = (await uploaded.text()).trim();
    expect(link).toMatch(/^https:\/\/nanum\.example\/[a-z]+(-[a-z]+){3}$/);

    const downloaded = await fetch(new URL(link).pathname);
    expect(downloaded.status).toBe(200);
    expect(downloaded.headers.get("Content-Disposition")).toBe(
      `attachment; filename="notes.txt"; filename*=UTF-8''notes.txt`,
    );
    expect(downloaded.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(await downloaded.text()).toBe("hello");
  });

  it("keeps non-ASCII and quoted filenames", async () => {
    const downloaded = await fetch(await share(`나눔 "1".txt`, "x"));
    await downloaded.text();
    expect(downloaded.headers.get("Content-Disposition")).toBe(
      `attachment; filename="__ _1_.txt"; filename*=UTF-8''%EB%82%98%EB%88%94%20%221%22.txt`,
    );
  });

  it("accepts an empty file", async () => {
    const downloaded = await fetch(await share("empty", ""));
    expect(downloaded.status).toBe(200);
    expect(await downloaded.text()).toBe("");
  });

  it("gives the same filename a new link each time", async () => {
    const first = await share("a.txt", "one");
    const second = await share("a.txt", "two");
    expect(first).not.toBe(second);
    expect(await (await fetch(first)).text()).toBe("one");
  });

  it("does not overwrite a file when phrases collide", async () => {
    vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => array);
    const path = await share("a.txt", "one");
    expect((await put("b.txt", "two")).status).toBe(503);
    expect(await (await fetch(path)).text()).toBe("one");
    await vi.waitFor(async () => expect(await usedQuota()).toBe(3));
  });

  it("stops serving a file after 24 hours", async () => {
    const path = await share("a.txt", "one");
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + DAY_MS - 60_000 });
    const before = await fetch(path);
    await before.text();
    expect(before.status).toBe(200);
    vi.setSystemTime(Date.now() + 120_000);
    expect((await fetch(path)).status).toBe(404);
  });

  it("does not expose other objects in the bucket", async () => {
    await put("a.txt", "one");
    expect((await fetch(`/${quotaKey(new Date())}`)).status).toBe(404);
    expect((await fetch("/one-two-three-four")).status).toBe(404);
  });
});

describe("rejected uploads", () => {
  it.each([undefined, "Bearer wrong", "Bearer ", "Basic test-token"])(
    "rejects the Authorization header %s",
    async (authorization) => {
      const headers = new Headers(authorization ? { Authorization: authorization } : {});
      const response = await fetch("/a.txt", { method: "PUT", body: "x", headers });
      expect(response.status).toBe(401);
      expect((await env.BUCKET.list()).objects).toHaveLength(0);
    },
  );

  it.each(["", "a/b", "a\nb", "x".repeat(256)])("rejects the filename %j", async (name) => {
    expect((await put(name, "x")).status).toBe(400);
  });

  it("rejects files over 100 MB", async () => {
    expect((await put("big", "x", { "Content-Length": "100000001" })).status).toBe(413);
    expect(await usedQuota()).toBe(0);
  });
});

describe("daily quota", () => {
  it("accepts uploads up to the quota and rejects the next byte", async () => {
    await env.BUCKET.put(quotaKey(new Date()), String(DAILY_QUOTA - 3));
    expect((await put("a", "one")).status).toBe(201);
    expect((await put("b", "x")).status).toBe(429);
    expect(await usedQuota()).toBe(DAILY_QUOTA);
  });

  it("counts concurrent reservations exactly", async () => {
    const key = quotaKey(new Date());
    await Promise.all([1, 2, 3].map((bytes) => reserve(env.BUCKET, key, bytes)));
    expect(await usedQuota()).toBe(6);
  });
});

it("serves the page with a fresh nonce", async () => {
  const response = await fetch("/");
  const nonce = /script-src 'nonce-([^']+)'/.exec(
    response.headers.get("Content-Security-Policy") ?? "",
  )?.[1];
  const html = await response.text();
  expect(html).toContain(`<script nonce="${nonce}">`);
  expect(html).not.toContain("__NONCE__");
});
