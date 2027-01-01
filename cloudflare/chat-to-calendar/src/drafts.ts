export interface Draft {
  kind: "event" | "task";
  title: string;
  /** YYYY-MM-DD, or "" when unknown. `end` is the last day of a longer event. */
  date: string;
  end: string;
  /** HH:MM, or "" when unknown. */
  time: string;
  endTime: string;
  place: string;
}

/** Reads the model's answer, dropping any value that is not usable. Throws if it is not JSON. */
export function parseDrafts(answer: string): Draft[] {
  const { items } = readJson(answer) as { items?: unknown };
  if (!Array.isArray(items)) throw new Error("The answer has no items");
  return items.slice(0, 10).flatMap((item: Record<string, unknown> | null) => {
    const title = text(item?.title, 200);
    if (!item || !title) return [];
    const date = isoDate(item.date);
    const end = isoDate(item.end_date);
    return {
      kind: item.kind === "task" ? "task" : "event",
      title,
      date,
      end: date && end > date ? end : "",
      time: clock(item.time),
      endTime: clock(item.end_time),
      place: text(item.place, 200),
    };
  });
}

/** Writes out what the model read in a screenshot, one message per line. Throws if it is not JSON. */
export function parseTranscript(answer: string): string {
  const { lines } = readJson(answer) as { lines?: unknown };
  if (!Array.isArray(lines)) throw new Error("The answer has no lines");
  return lines
    .map((line: Record<string, unknown> | null) => {
      const name = line?.kind === "message" ? text(line.name, 100) : "";
      const content = text(line?.text, 8000);
      return name && content ? `${name}: ${content}` : content;
    })
    .filter(Boolean)
    .join("\n");
}

function readJson(answer: string): unknown {
  return JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function isoDate(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const date = new Date(`${value}T00:00:00Z`);
  // An impossible date such as 02-30 is invalid or rolls over to another day.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : "";
}

function clock(value: unknown): string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "";
}
