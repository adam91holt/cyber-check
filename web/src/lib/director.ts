import type { Result } from "../../../src/checks/run.ts";
import type { Area, CheckId } from "../../../src/checks/types.ts";
import type { SoftwareReport } from "../../../src/software/types.ts";
import type { Diorama, LetterEnd, Layer, Mark, Station } from "../scene.ts";
import { STATE } from "./copy.ts";
import type { Feed } from "./scan.ts";

export interface Shown {
  station: Station;
  caption: string;
  /** Results the animation has reached, in the order it reached them. */
  revealed: Map<CheckId, Result>;
  current: CheckId | null;
  software: SoftwareReport | null | undefined;
  news: number | null;
}
export const NOTHING: Shown = { station: "home", caption: "Getting ready", revealed: new Map(), current: null, software: undefined, news: null };

const STOPS: { area: Area; caption: string }[] = [
  { area: "email", caption: "Email: could someone send a letter in your name?" },
  { area: "website", caption: "Website: is the front door shut properly?" },
  { area: "domain", caption: "Domain: can people trust the sign?" },
];

const letterEnd = (dmarc: Result): LetterEnd =>
  dmarc.status === "unconfirmed" ? "unsure" : dmarc.status === "pass" ? (/\bp\s*=\s*reject\b/i.test(dmarc.evidence ?? "") ? "stopped" : "junk") : "in";
const LETTERS: Record<LetterEnd, string> = {
  in: "The fake letter got through. Nothing asks other mail systems to stop it.",
  junk: "The fake letter went in the junk. Your settings ask for that.",
  stopped: "The fake letter was turned away. Your settings ask for that.",
  unsure: "We couldn't tell what would happen to the fake letter.",
};

const RANK = { cms: 0, builder: 0, shop: 0, plugin: 1, theme: 1, language: 2, framework: 2, library: 3, server: 4, cdn: 5, hosting: 5 } as Record<string, number>;
export function layersFrom(s: SoftwareReport): Layer[] {
  return s.items
    .filter((i) => i.confidence !== "hint" && i.kind in RANK)
    .sort((a, b) => Number(STATE[b.state].tone === "act") - Number(STATE[a.state].tone === "act") || RANK[a.kind]! - RANK[b.kind]!)
    .slice(0, 5)
    .sort((a, b) => RANK[a.kind]! - RANK[b.kind]!)
    .map((i) => ({ name: i.name, detail: i.version ?? (i.managed ? "kept up to date" : "version hidden"), tone: STATE[i.state].tone === "act" ? "act" : i.state === "current" ? "ok" : "plain" }));
}

export interface Direct { feed: Feed; scene: () => Diorama | null; show: (s: Partial<Shown>) => void; skipped: () => boolean; reduced: boolean; signal: AbortSignal }

/**
 * Walks through the real results in a fixed order, waiting for each one to arrive. Rejects if the check fails.
 * Skipping leaves nothing out: the scene still ends up showing every result, just without the wait.
 */
export async function direct({ feed, scene, show, skipped, reduced, signal }: Direct): Promise<void> {
  const pause = (ms: number) => (skipped() || signal.aborted ? Promise.resolve() : new Promise<void>((r) => {
    const end = () => { clearInterval(poll); clearTimeout(t); r(); };
    const t = setTimeout(end, reduced ? ms * 0.5 : ms);
    const poll = setInterval(() => { if (skipped() || signal.aborted) end(); }, 40);
  }));
  const stop = () => { if (signal.aborted) throw new DOMException("Stopped", "AbortError"); };
  const act = async (run: (d: Diorama) => Promise<unknown>) => { const d = scene(); if (d) await run(d); };

  const revealed = new Map<CheckId, Result>();
  const plan = await feed.plan.promise;
  scene()?.address(plan.host);

  for (const { area, caption } of STOPS) {
    const checks = plan.checks.filter((c) => c.area === area && c.runs && c.id !== "software");
    if (!checks.length) continue; // not running, so not acted out
    show({ station: area as Station, caption, current: checks[0]!.id });
    await Promise.all([act((d) => d.go(area as Station)), pause(500)]);
    void act((d) => d.sweep(area as Station));
    await pause(450);
    for (const c of checks) {
      show({ current: c.id });
      const r = await feed.result(c.id).promise;
      stop();
      revealed.set(c.id, r);
      show({ revealed: new Map(revealed) });
      void act((d) => d.mark(area as Station, r.status as Mark));
      await pause(330);
    }
    show({ current: null });
    if (area === "email") {
      const end = letterEnd(revealed.get("dmarc")!);
      if (revealed.get("mx")?.status !== "unconfirmed" || end !== "unsure") {
        show({ caption: "A real letter, then a fake one with your name on it" });
        await act((d) => d.letters(end));
        show({ caption: LETTERS[end] });
        await pause(1300);
      }
    }
    if (area === "website") {
      const https = revealed.get("https")!, passes = checks.filter((c) => revealed.get(c.id)?.status === "pass").length;
      const locked = https.status === "pass" ? true : https.status === "fix" ? false : null;
      show({ caption: locked ? "The connection is secure, so the door shuts and locks" : locked === false ? "The secure address doesn't stay secure, so the door stays open" : "We couldn't tell if the door locks" });
      await act((d) => Promise.all([d.door(locked), d.windows(passes)]));
      await pause(900);
    }
    if (area === "domain") {
      await act((d) => d.seal(revealed.get("dnssec")?.status === "pass"));
      await pause(600);
    }
    stop();
  }

  if (plan.softwareRuns) {
    show({ station: "software", caption: "Software: what is it built on?" });
    await act((d) => d.go("software"));
    const s = await feed.software.promise;
    const r = await feed.result("software").promise;
    stop();
    const layers = s ? layersFrom(s) : [];
    show({ software: s, caption: s?.items.length ? `We could see signs of ${s.items.length} ${s.items.length === 1 ? "product" : "products"}` : "The page didn't show what it runs on" });
    await act((d) => d.lift(layers));
    revealed.set("software", r);
    show({ revealed: new Map(revealed) });
    await act((d) => d.mark("software", r.status as Mark));
    await pause(1700);
    await act((d) => d.lower());
  } else show({ software: null });

  const news = await feed.news.promise;
  stop();
  const n = news ? news.related.length + news.general.length : 0;
  show({ station: "news", caption: n ? `Pinning up ${n} recent security ${n === 1 ? "notice" : "notices"}` : "No security notices to show right now", news: n });
  if (n) { await act((d) => d.go("news")); await act((d) => d.pin(n)); await pause(700); }

  await feed.done.promise;
  stop();
  show({ station: "home", caption: "Done. Here's what we found." });
  await act((d) => d.go("home"));
  await act((d) => d.finish());
  await pause(500);
}
