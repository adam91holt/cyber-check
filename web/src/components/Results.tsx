import { ArrowRight, Check, Copy, Printer, RefreshCw } from "lucide-react";
import { motion } from "motion/react";
import { Accordion } from "radix-ui";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Report, Result } from "../../../src/checks/run.ts";
import { AREAS, asText, count, nzTime, PRIORITY, plural, verdict } from "../lib/copy.ts";
import { FindingRow } from "./Finding.tsx";
import { MailFlow } from "./MailFlow.tsx";
import { NewsSection } from "./News.tsx";
import { SoftwareSection } from "./Software.tsx";
import { Button, Card, cn } from "./ui.tsx";

const Section = ({ id, title, lead, children, tint }: { id: string; title: string; lead?: string; children: ReactNode; tint?: boolean }) => (
  <section id={id} aria-labelledby={`${id}-title`} className={cn("py-14 sm:py-20", tint && "bg-[#EDE9DF]")}>
    <div className="shell">
      <h2 id={`${id}-title`} className="text-4xl sm:text-5xl">{title}</h2>
      {lead && <p className="mt-4 max-w-2xl text-lg">{lead}</p>}
      <div className="mt-8 sm:mt-10">{children}</div>
    </div>
  </section>
);

function Tally({ report }: { report: Report }) {
  const { fixes, passes, unsure, missing } = count(report);
  const parts = [
    { n: fixes.length, label: "to fix", bar: "bg-blue" }, { n: unsure.length, label: "couldn't confirm", bar: "bg-[#93A1AD]" }, { n: passes.length, label: "passed", bar: "bg-verified" },
    ...(missing.length ? [{ n: missing.length, label: "not in this preview", bar: "bg-line" }] : []),
  ];
  return (
    <div>
      <div aria-hidden className="flex h-3.5 gap-1 overflow-hidden rounded-full">
        {parts.map((p, i) => p.n > 0 && <motion.span key={p.label} initial={{ flexGrow: 0.001 }} animate={{ flexGrow: p.n }} transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }} className={cn("h-full basis-0 rounded-sm", p.bar)} />)}
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-9 gap-y-3">
        {parts.map((p) => <div key={p.label} className="flex flex-row-reverse items-baseline gap-2"><dt className="flex items-center gap-2 text-[.98rem] text-body">{p.label}</dt><dd className="font-sans text-3xl font-semibold tabular-nums tracking-tight text-ink">{p.n}</dd></div>)}
      </dl>
    </div>
  );
}

function TopFix({ r, i, onOpen }: { r: Result; i: number; onOpen: () => void }) {
  return (
    <motion.li initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.09, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }} className="flex">
      <button onClick={onOpen} className={cn("group flex w-full flex-col rounded-[1.75rem] p-6 text-left shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-8", i === 0 ? "bg-blue text-white" : "bg-white")}>
        <span className="flex items-center justify-between"><span className={cn("font-serif text-6xl leading-none", i === 0 ? "text-white" : "text-blue")}>{i + 1}</span><span className={cn("rounded-full px-3 py-1 text-[.8125rem] font-semibold", i === 0 ? "bg-white text-blue-dark" : "bg-pale text-blue-dark")}>{PRIORITY[r.priority!]}</span></span>
        <span className={cn("mt-7 font-serif text-[1.65rem] leading-[1.15]", i === 0 ? "text-white" : "text-heading")}>{r.summary.split(/(?<=\.)\s/)[0]}</span>
        <span className={cn("mt-4 mb-6 text-[.98rem]", i === 0 ? "text-white/90" : "text-body")}>{r.advice?.seriousness}</span>
        <span className={cn("mt-auto inline-flex items-center gap-2 font-semibold", i === 0 ? "text-white" : "text-blue")}>Show me how<ArrowRight aria-hidden className="size-5 transition-transform group-hover:translate-x-1" /></span>
      </button>
    </motion.li>
  );
}

export function Results({ report, example, took, reduced, preview, onAgain, onHeroSeen }: {
  report: Report; example: boolean; took: number; reduced: boolean; preview: string | null; onAgain: () => void; onHeroSeen: (seen: boolean) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null), hero = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<string[]>([]);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const v = useMemo(() => verdict(report), [report]);
  const { fixes, missing } = count(report);
  const top = fixes.filter((f) => f.priority !== "low").concat(fixes.filter((f) => f.priority === "low")).slice(0, 3);
  const email = report.results.filter((r) => r.area === "email" && r.status !== "not_available");
  const ownEmail = email.some((r) => r.status !== "unconfirmed" );

  useEffect(() => { scrollTo({ top: 0, behavior: "instant" }); title.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => onHeroSeen(e!.isIntersecting), { rootMargin: "-10px" });
    io.observe(hero.current!);
    return () => io.disconnect();
  }, []);

  const jump = (id: string) => {
    setOpen((o) => (o.includes(id) ? o : [...o, id]));
    requestAnimationFrame(() => {
      const el = document.getElementById(`check-${id}`);
      el?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
      el?.querySelector("button")?.focus({ preventScroll: true });
    });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(asText(report, example)); setCopied("yes"); } catch { setCopied("no"); }
    setTimeout(() => setCopied(""), 3000);
  };
  const nav = [["fix-first", "Fix first", top.length > 0], ["email", "Email", true], ["website", "Website", true], ["domain", "Domain", true], ["software", "Software", true], ["news", "Alerts", true]] as const;

  return (
    <div className="screen relative z-10">
      <section ref={hero} className="shell relative grid min-h-[min(46rem,calc(100svh-5.25rem))] content-start pb-10 pt-[33svh] lg:grid-cols-[1.05fr_1fr] lg:content-center lg:pt-4">
        <div>
          {example && <p className="mb-4 inline-block rounded-full bg-ink px-4 py-1.5 text-[.95rem] font-semibold text-white">Example: a made-up organisation, not a live result</p>}
          <p className="text-lg font-semibold text-blue [overflow-wrap:anywhere]">{report.host}</p>
          <h1 ref={title} tabIndex={-1} className="mt-2 text-[clamp(2.7rem,10vw,5rem)] outline-none lg:text-[clamp(3.4rem,5.2vw,5rem)]">{v.title}</h1>
          <p className="mt-4 max-w-lg text-xl">{v.line}</p>
          <div className="mt-8 max-w-xl"><Tally report={report} /></div>
          <div className="mt-8 flex flex-wrap gap-2.5">
            <Button onClick={copy}>{copied === "yes" ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}{copied === "yes" ? "Copied" : copied === "no" ? "Couldn't copy. Try printing" : "Copy for your web person"}</Button>
            <Button kind="quiet" onClick={() => print()}><Printer aria-hidden className="size-4" />Print or save</Button>
            <Button kind="quiet" onClick={onAgain}><RefreshCw aria-hidden className="size-4" />{example ? "Check your own" : "Check again"}</Button>
          </div>
          <p role="status" className="sr-only">{copied === "yes" ? "Copied" : copied === "no" ? "Couldn't copy" : ""}</p>
          <p className="mt-6 max-w-xl text-[.9rem] text-muted">{example ? "Recorded" : "Checked"} {nzTime(report.checkedAt)}, New Zealand time, with {plural(report.requests, "request")}{took && !example ? ` in ${(took / 1000).toFixed(1)} seconds` : ""}. Rules version {report.rulesVersion}.{report.host !== report.domain && ` Email and domain checks are for ${report.domain}.`} <a className="link" href="https://thecolab.ai/contact">Something wrong? Tell us</a></p>
        </div>
      </section>

      <div className="bg-cream">
        <nav aria-label="Report sections" className="sticky top-0 z-20 border-y border-line bg-cream/95 backdrop-blur-md">
          <ul className="shell flex gap-1 overflow-x-auto py-2 [scrollbar-width:none]">
            {nav.filter((n) => n[2]).map(([id, name]) => <li key={id}><a href={`#${id}`} className="block whitespace-nowrap rounded-full px-4 py-2 text-[.95rem] font-semibold text-ink hover:bg-white hover:text-blue">{name}</a></li>)}
          </ul>
        </nav>

        {(missing.length > 0 || !report.adviceReviewed) && (
          <div className="shell space-y-3 pt-8 [&>p]:rounded-2xl [&>p]:bg-pale [&>p]:px-5 [&>p]:py-4 [&>p]:text-ink">
            {missing.length > 0 && <p><strong className="font-semibold">Website and software checks weren't run.</strong> This preview only opens {preview}. Your email and domain results below are real.</p>}
            {!report.adviceReviewed && <p><strong className="font-semibold">This is an early version.</strong> A security specialist hasn't reviewed the fix advice yet, so talk to whoever runs your website or email before changing anything.</p>}
          </div>
        )}

        {top.length > 0 && (
          <Section id="fix-first" title={top.length === 1 ? "Where to start" : "Start here, in this order"}>
            <ol className={cn("grid gap-4", top.length === 3 ? "lg:grid-cols-3" : top.length === 2 ? "lg:grid-cols-2" : "max-w-2xl")}>{top.map((r, i) => <TopFix key={r.id} r={r} i={i} onOpen={() => jump(r.id)} />)}</ol>
          </Section>
        )}

        <Accordion.Root type="multiple" value={open} onValueChange={setOpen}>
          {AREAS.map((a, i) => {
            const list = report.results.filter((r) => r.area === a.id);
            const ran = list.filter((r) => r.status !== "not_available");
            const good = ran.filter((r) => r.status === "pass").length;
            return (
              <Section key={a.id} id={a.id} tint={i % 2 === 0} title={a.question} lead={ran.length ? `${a.name}: ${good} of ${ran.length} checks passed.` : undefined}>
                {a.id === "email" && ownEmail && <div className="mb-6"><MailFlow results={report.results} reduced={reduced} /></div>}
                {ran.length ? <div className="space-y-3">{ran.map((r) => <FindingRow key={r.id} r={r} />)}</div>
                  : <Card className="p-7 sm:p-9"><h3 className="text-2xl">Not checked in this preview</h3><p className="mt-2 max-w-2xl">These {list.length} checks need us to open the homepage, and this preview only opens {preview}. They'll run for every address once the site is live.</p></Card>}
              </Section>
            );
          })}
        </Accordion.Root>

        <Section id="software" tint={false} title="What is it all built on?" lead="Software we recognised from your homepage and public domain settings, compared with its maker's own release information."><SoftwareSection s={report.software} preview={preview} /></Section>
        <Section id="news" tint title="On the noticeboard" lead="Recent security notices from official sources. Each one opens on the source's own website."><NewsSection news={report.news} now={report.checkedAt} checked={report.software !== null} /></Section>
      </div>
    </div>
  );
}
