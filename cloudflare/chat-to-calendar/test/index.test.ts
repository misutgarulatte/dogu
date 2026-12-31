import { describe, expect, it, vi } from "vitest";

import worker from "../src/index.ts";
import { systemPrompt } from "../src/prompt.ts";

const PAGE = "https://misutgarulatte.github.io";
const item = {
  kind: "event",
  title: "팀 회의",
  date: "2027-01-04",
  end_date: null,
  time: "11:00",
  end_time: null,
  place: "줌",
};

function reply(content: string) {
  return vi.fn(async (_model: string, _input: unknown) => ({
    choices: [{ message: { content } }],
  }));
}

function send(
  body: unknown,
  { run = reply("{}"), token = "test-token", method = "POST", path = "/drafts" } = {},
): Promise<Response> {
  const request = new Request(`https://service.example${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, Origin: PAGE },
    ...(method === "POST" && { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
  const env = { API_TOKEN: "test-token", AI: { run } } as unknown as Env;
  return worker.fetch(request as Parameters<typeof worker.fetch>[0], env);
}

const message = { message: "담주 월욜 11시 회의", now: "2026-12-31T14:00" };

describe("drafts", () => {
  it("returns the model's items for the page to show", async () => {
    const run = reply(JSON.stringify({ items: [item] }));
    const response = await send(message, { run });
    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(PAGE);
    expect(await response.json()).toEqual({
      items: [
        {
          kind: "event",
          title: "팀 회의",
          date: "2027-01-04",
          end: "",
          time: "11:00",
          endTime: "",
          place: "줌",
        },
      ],
    });
    expect(run).toHaveBeenCalledOnce();
  });

  it("drops impossible dates and times, and items without a title", async () => {
    const bad = { ...item, date: "2027-02-30", time: "25:00", end_date: "2027-01-01" };
    const run = reply(
      `\`\`\`json\n${JSON.stringify({ items: [bad, { ...item, title: "" }] })}\n\`\`\``,
    );
    const { items } = (await (await send(message, { run })).json()) as { items: unknown[] };
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ date: "", end: "", time: "" });
  });

  it("reports an unreadable answer and a failed model", async () => {
    expect((await send(message, { run: reply("sorry") })).status).toBe(502);
    const run = vi.fn(async () => Promise.reject(new Error("quota")));
    expect((await send(message, { run: run as never })).status).toBe(503);
  });
});

describe("requests", () => {
  it("never calls the model without the right key", async () => {
    const run = reply("{}");
    expect((await send(message, { run, token: "wrong" })).status).toBe(401);
    expect(run).not.toHaveBeenCalled();
  });

  it("rejects bad input", async () => {
    expect((await send("not json")).status).toBe(400);
    expect((await send({ ...message, message: " " })).status).toBe(400);
    expect((await send({ ...message, now: "2026-13-41T14:00" })).status).toBe(400);
    expect((await send({ ...message, message: "가".repeat(8001) })).status).toBe(413);
    expect((await send(null, { method: "GET" })).status).toBe(405);
    expect((await send(null, { path: "/" })).status).toBe(404);
  });

  it("answers the browser's preflight without a key", async () => {
    const response = await send(null, { method: "OPTIONS", token: "" });
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(PAGE);
    expect(response.headers.get("Access-Control-Allow-Headers")).toContain("Authorization");
  });
});

it("writes out the right weeks, also on a Sunday", () => {
  expect(systemPrompt("2026-12-31T14:00")).toContain("다음주(담주): 월 2027-01-04");
  expect(systemPrompt("2027-01-03T14:00")).toContain("이번주: 월 2026-12-28");
});
