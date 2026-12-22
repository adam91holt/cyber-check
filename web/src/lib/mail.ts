import type { Result } from "../../../src/checks/run.ts";

export type MailEnd = "inbox" | "partly" | "junk" | "refused" | "unknown";

/**
 * What this domain asks other mail systems to do with an email that fakes its exact address.
 * Used by both the scan and the explainer, so they can't disagree with each other or with the finding.
 */
export function mailEnd(dmarc: Pick<Result, "status" | "evidence"> | undefined): MailEnd {
  if (!dmarc || dmarc.status === "unconfirmed" || dmarc.status === "not_available") return "unknown";
  const record = dmarc.evidence ?? "";
  // No record, more than one, or one that doesn't start properly: mail systems ignore it.
  if (record.includes("\n") || !/^[vV]\s*=\s*DMARC1\s*;/.test(record)) return "inbox";
  const tags = new Map(record.split(";").map((p) => p.split("=").map((x) => x.trim().toLowerCase()) as [string, string]));
  const policy = tags.get("p");
  if (policy !== "quarantine" && policy !== "reject") return "inbox";
  const pct = tags.get("pct");
  if (tags.get("t") === "y" || (pct !== undefined && pct !== "100")) return "partly";
  return policy === "reject" ? "refused" : "junk";
}

/** The policy in the owner's words, for the DMARC step. */
export function askedFor(dmarc: Pick<Result, "status" | "evidence"> | undefined): string {
  const end = mailEnd(dmarc);
  if (end === "refused") return "Refuse it";
  if (end === "junk") return "Treat it as junk";
  if (end === "partly") return "Stop some of it";
  if (end === "unknown") return "We couldn't tell";
  return /^[vV]\s*=\s*DMARC1\s*;.*\bp\s*=\s*none\b/i.test(dmarc?.evidence ?? "") ? "Do nothing, just watch" : "No instruction";
}
