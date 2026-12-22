import { describe, expect, it } from "vitest";
import example from "../web/public/example.json" with { type: "json" };
import type { ScanEvent } from "../src/checks/events.ts";
import type { Report, Result } from "../src/checks/run.ts";
import { tidy } from "../src/checks/run.ts";
import { asText, noticeLink, topFixes, verdict } from "../web/src/lib/copy.ts";
import { askedFor, mailEnd } from "../web/src/lib/mail.ts";

const report = ((example as unknown as ScanEvent[]).find((e) => e.t === "done") as { report: Report }).report;
const dmarc = (evidence: string | null, status: Result["status"] = "fix") => ({ status, evidence });

describe("what happens to a fake email", () => {
  it.each([
    [null, "inbox"], ["v=DMARC1; p=none", "inbox"], ["v=DMARC1; p=quarantine", "junk"], ["v=DMARC1; p=reject", "refused"],
    ["v=DMARC1; p=REJECT; sp=none", "refused"], ["v=DMARC1; p=reject; pct=20", "partly"], ["v=DMARC1; p=quarantine; t=y", "partly"],
    ["v=dmarc1 p=reject", "inbox"], ["p=reject; v=DMARC1", "inbox"], ["v=DMARC1; p=reject\nv=DMARC1; p=none", "inbox"], ["v=DMARC1; p=rejct", "inbox"],
  ])("%s", (record, end) => expect(mailEnd(dmarc(record))).toBe(end));
  it("never guesses", () => {
    expect(mailEnd(undefined)).toBe("unknown");
    expect(mailEnd(dmarc("v=DMARC1; p=reject", "unconfirmed"))).toBe("unknown");
    expect(askedFor(dmarc("v=DMARC1; p=none"))).toBe("Do nothing, just watch");
    expect(askedFor(dmarc(null))).toBe("No instruction");
  });
});

describe("the headline", () => {
  const made = (...r: [Result["status"], Result["priority"]][]): Report => ({ ...report, results: r.map(([status, priority], i) => ({ ...report.results[i]!, status, priority })) });
  it("counts by priority and never says a site is secure or that nothing is urgent", () => {
    const all = [
      made(["fix", "high"], ["fix", "low"]), made(["fix", "medium"], ["pass", null]), made(["fix", "low"], ["pass", null]),
      made(["pass", null], ["unconfirmed", null]), made(["pass", null]), made(["unconfirmed", null]),
    ].map((r) => verdict(r));
    expect(all.map((v) => v.title)).toEqual(["One thing to fix first.", "One thing to fix soon.", "Only small things to improve.", "Nothing to fix in what we could see.", "Everything we checked looks right.", "We couldn't check this address properly."]);
    for (const v of all) expect(`${v.title} ${v.line}`).not.toMatch(/\bsecure\b|\bsafe\b|urgent/i);
  });
  it("puts unsupported software ahead of other fixes with the same priority", () => {
    expect(topFixes(report)[0]!.id).toBe("software");
    expect(topFixes(report)).toHaveLength(3);
  });
});

describe("evidence and copied text", () => {
  it("hides email addresses, hidden characters and very long values", () => {
    expect(tidy("mailto:jane.doe@example.org", 500)).not.toContain("jane.doe");
    expect(tidy("cdn.example/npm/bootstrap@4.6.2/x.js", 500)).toContain("bootstrap@4.6.2");
    expect(tidy("a\u202Eb\u200Bc", 500)).toBe("abc");
    expect(tidy("x".repeat(900), 300).length).toBeLessThanOrEqual(303);
  });
  it("never puts a CVE number next to a named site", () => {
    const out = asText(report, true) + JSON.stringify(report.news.related.map((n) => [n.title, noticeLink(n)]));
    expect(out).not.toMatch(/CVE-\d{4}-\d+/i);
    expect(noticeLink({ url: "https://www.php.net/x/cve-2026-1234" })).toBeNull();
    expect(noticeLink({ url: "https://www.php.net/archive/2026.php" })).toBe("https://www.php.net/archive/2026.php");
    expect(asText(report, true)).toContain("EXAMPLE REPORT");
  });
});
