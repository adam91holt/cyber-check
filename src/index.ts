import { LIMITS, modeFrom, OPTED_OUT, PREVIEW_SITES, RULES_VERSION } from "./config.ts";
import { runChecks } from "./checks/run.ts";
import { Client, type FetchLike } from "./net/client.ts";
import { parseInput } from "./net/hostname.ts";

export interface Env {
  MODE?: string;
  LIMIT_CLIENT?: RateLimit;
  LIMIT_TARGET?: RateLimit;
}

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "referrer-policy": "no-referrer",
      "strict-transport-security": "max-age=31536000",
      ...extra,
    },
  });

async function readSmallBody(request: Request): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > LIMITS.bodyBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

const busy = () => json({ error: "That's a lot of checks in a short time. Wait a minute, then try again." }, 429, { "retry-after": "60" });

export async function handle(request: Request, env: Env, fetcher?: FetchLike): Promise<Response> {
  const mode = modeFrom(env.MODE);
  const path = new URL(request.url).pathname;

  if (path === "/api/config" && request.method === "GET") {
    return json({ mode, previewSites: mode === "preview" ? PREVIEW_SITES : [], rulesVersion: RULES_VERSION });
  }
  if (path !== "/api/check") return json({ error: "Not found." }, 404);
  if (request.method !== "POST") return json({ error: "Use POST." }, 405, { allow: "POST" });
  // Requiring JSON means another website can't make a visitor's browser start checks.
  if (!/^application\/json\b/i.test(request.headers.get("content-type") ?? "")) return json({ error: "Send JSON." }, 415);

  // Without limits the checker could be used to pester other sites, so it stays shut.
  if (!env.LIMIT_CLIENT || !env.LIMIT_TARGET) return json({ error: "The checker isn't available right now." }, 503);
  const caller = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await env.LIMIT_CLIENT.limit({ key: caller })).success) return busy();

  const text = await readSmallBody(request);
  if (text === null) return json({ error: "That's too long." }, 413);
  let body: { address?: unknown; permission?: unknown } | null;
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    return json({ error: "Send JSON." }, 400);
  }
  if (typeof body !== "object" || body === null) return json({ error: "Send JSON." }, 400);
  const target = parseInput(body.address);
  if (!target.ok) return json({ error: target.reason }, 400);
  if (OPTED_OUT.includes(target.domain)) return json({ error: "The owner of this address has asked us not to check it." }, 403);
  if (body.permission !== true) {
    return json({ error: "Tick the box to confirm this is your organisation's address, or that you have permission to check it." }, 400);
  }
  if (!(await env.LIMIT_TARGET.limit({ key: target.domain })).success) return busy();

  try {
    return json(await runChecks(new Client(mode, fetcher), target.host, target.domain, mode));
  } catch {
    return json({ error: "Something went wrong at our end. Try again in a few minutes." }, 500);
  }
}

export default { fetch: (request, env) => handle(request, env) } satisfies ExportedHandler<Env>;
