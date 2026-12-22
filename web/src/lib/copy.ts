import type { Result, Report } from "../../../src/checks/run.ts";
import type { Area, Priority, Status } from "../../../src/checks/types.ts";
import type { Confidence, Detected, SoftwareState } from "../../../src/software/types.ts";

export const PRIORITY: Record<Priority, string> = { high: "Fix first", medium: "Fix soon", low: "Nice to have" };
export const STATUS: Record<Status, string> = { fix: "Fix", pass: "Pass", unconfirmed: "Couldn't confirm", not_available: "Not in this preview" };
export const statusLabel = (r: Result) => (r.status === "fix" ? PRIORITY[r.priority ?? "medium"] : STATUS[r.status]);

export const AREAS: { id: Area; name: string; question: string }[] = [
  { id: "email", name: "Email", question: "Can someone pretend to be you?" },
  { id: "website", name: "Website", question: "Is the front door shut properly?" },
  { id: "domain", name: "Domain", question: "Can people trust the sign?" },
];

export const STATE: Record<SoftwareState, { label: string; tone: "ok" | "act" | "soft" }> = {
  current: { label: "Looks current", tone: "ok" },
  update: { label: "Update available", tone: "act" },
  unsupported: { label: "No longer supported", tone: "act" },
  hidden: { label: "Version not visible", tone: "soft" },
  managed: { label: "Provider updates it", tone: "soft" },
  unknown: { label: "Can't compare", tone: "soft" },
};
export const CONFIDENCE: Record<Confidence, string> = {
  certain: "The site says so itself", likely: "Strong signs", hint: "A hint only",
};
export const KIND: Record<Detected["kind"], string> = {
  cms: "Website system", builder: "Website builder", shop: "Online shop", plugin: "Plugin", theme: "Theme", framework: "Framework",
  library: "Code library", language: "Programming language", server: "Web server", hosting: "Hosting", cdn: "Delivery network",
  email: "Email service", dns: "Domain name service", analytics: "Visitor tracking",
};

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const nzDate = (iso: string) => new Date(iso).toLocaleDateString("en-NZ", { day: "numeric", month: "short", year: "numeric", timeZone: "Pacific/Auckland" });
export const nzTime = (iso: string) => new Date(iso).toLocaleString("en-NZ", { dateStyle: "long", timeStyle: "short", timeZone: "Pacific/Auckland" });

export const count = (r: Report) => {
  const by = (s: Status) => r.results.filter((x) => x.status === s);
  return { fixes: by("fix"), unsure: by("unconfirmed"), passes: by("pass"), missing: by("not_available") };
};

/** The headline is chosen by rule, and never says a site is secure. */
export function verdict(r: Report): { title: string; line: string } {
  const { fixes, unsure } = count(r);
  const high = fixes.filter((f) => f.priority === "high").length;
  const medium = fixes.filter((f) => f.priority === "medium").length;
  if (high) return { title: high === 1 ? "One thing to fix first." : `${high} things to fix first.`, line: fixes.length > high ? `Then ${plural(fixes.length - high, "smaller improvement")} when you have time.` : "Everything else we could see can wait." };
  if (medium) return { title: medium === 1 ? "One thing to fix soon." : `${medium} things to fix soon.`, line: fixes.length > medium ? `Nothing here is urgent. ${plural(fixes.length - medium, "more")} would be nice to have.`.replace("mores", "more") : "Nothing here is urgent." };
  if (fixes.length) return { title: "Nothing urgent.", line: `${plural(fixes.length, "small improvement")} would be nice to have.` };
  if (unsure.length) return { title: "Nothing to fix in what we could see.", line: `We couldn't confirm ${plural(unsure.length, "check")}, so have a look at those.` };
  return { title: "Everything we checked looks right.", line: "That covers public settings only. The ten questions cover the rest." };
}

export function asText(d: Report, example: boolean): string {
  const out = [`${example ? "EXAMPLE REPORT, not a real organisation\n" : ""}Free cyber check for ${d.host}`, `Checked ${nzTime(d.checkedAt)}, New Zealand time. Rules version ${d.rulesVersion}`, "", verdict(d).title, ""];
  for (const r of d.results) {
    out.push(`[${statusLabel(r)}] ${r.title}`, r.summary);
    if (r.evidence) out.push(`What we saw: ${r.evidence.replaceAll("\n", " | ")}`);
    if (r.advice) {
      r.advice.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
      out.push(`Check it worked: ${r.advice.recheck}`);
      if (r.advice.guide) out.push(`Guide: ${r.advice.guide}`);
    }
    out.push("");
  }
  if (d.software?.items.length) {
    out.push("SOFTWARE WE COULD SEE");
    for (const s of d.software.items) out.push(`${s.name}${s.version ? ` ${s.version}` : ""}: ${STATE[s.state].label}. ${s.note}`);
    out.push("");
  }
  if (!d.adviceReviewed) out.push("A security specialist hasn't reviewed the fix advice yet.");
  out.push("This covers public settings only. It doesn't prove the site is secure.");
  return out.join("\n");
}
