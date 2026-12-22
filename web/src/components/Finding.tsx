import { ChevronDown } from "lucide-react";
import { Accordion, Tabs } from "radix-ui";
import type { ReactNode } from "react";
import type { Result } from "../../../src/checks/run.ts";
import { StatusBadge, StatusIcon, cn } from "./ui.tsx";
import { Out } from "./ui.tsx";

const Block = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <div className={className}><h4 className="mb-1.5 font-sans text-[.95rem] font-semibold text-ink">{title}</h4>{children}</div>
);
const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="space-y-3">
    {steps.map((s, i) => (
      <li key={i} className="flex gap-3"><span aria-hidden className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-pale text-[.8125rem] font-bold text-blue-dark">{i + 1}</span><span className="min-w-0 text-ink [overflow-wrap:anywhere]">{s}</span></li>
    ))}
  </ol>
);

export const Evidence = ({ text }: { text: string }) => (
  <pre className="whitespace-pre-wrap rounded-xl bg-ink px-4 py-3 font-mono text-[.8125rem] leading-relaxed text-[#E4F4FD] [overflow-wrap:anywhere]">{text}</pre>
);

function HowTo({ advice }: { advice: NonNullable<Result["advice"]> }) {
  const tab = "rounded-full px-4 min-h-10 text-[.9rem] font-semibold text-muted ring-1 ring-line transition hover:text-ink data-[state=active]:bg-ink data-[state=active]:text-white data-[state=active]:ring-ink";
  return (
    <Tabs.Root defaultValue="any">
      {advice.setups?.length ? (
        <Tabs.List aria-label="Choose your setup" className="mb-5 flex flex-wrap gap-2">
          <Tabs.Trigger value="any" className={tab}>Any setup</Tabs.Trigger>
          {advice.setups.map((s) => <Tabs.Trigger key={s.name} value={s.name} className={tab}>{s.name}</Tabs.Trigger>)}
        </Tabs.List>
      ) : null}
      <Tabs.Content value="any" className="rounded-lg"><Steps steps={advice.steps} />{advice.guide && <p className="mt-4"><Out href={advice.guide}>Read a trusted guide</Out></p>}</Tabs.Content>
      {advice.setups?.map((s) => <Tabs.Content key={s.name} value={s.name} className="rounded-lg"><Steps steps={s.steps} /><p className="mt-4"><Out href={s.url}>{s.name}'s own help page</Out></p></Tabs.Content>)}
    </Tabs.Root>
  );
}

export function FindingRow({ r }: { r: Result }) {
  const a = r.advice;
  return (
    <Accordion.Item value={r.id} id={`check-${r.id}`} className="overflow-hidden rounded-card bg-white shadow-card transition-shadow data-[state=open]:shadow-lift">
      <Accordion.Header className="m-0 font-sans tracking-normal">
        <Accordion.Trigger className="group flex w-full items-center gap-4 rounded-card p-4 text-left focus-visible:-outline-offset-4 sm:p-6">
          <StatusIcon r={r} className="self-start sm:self-center" />
          <span className="min-w-0 flex-1">
            <span className="block text-[1.0625rem] font-semibold leading-snug text-ink">{r.title}</span>
            <span className="mt-1 block text-base font-normal leading-snug text-body">{r.summary}</span>
            <span className="mt-2.5 block sm:hidden"><StatusBadge r={r} /></span>
          </span>
          <span className="hidden sm:block"><StatusBadge r={r} /></span>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-300 group-data-[state=open]:rotate-180" />
        </Accordion.Trigger>
      </Accordion.Header>
      <Accordion.Content className="fold">
        <div className="border-t border-line px-4 pb-6 pt-6 sm:px-6 sm:pb-8">
          <div className={cn("grid gap-8", a && "lg:grid-cols-[1fr_1.15fr] lg:gap-12")}>
            <div className={cn("space-y-6", !a && "grid gap-6 space-y-0 md:grid-cols-2")}>
              <Block title="What this is"><p>{r.explain.what}</p></Block>
              {r.evidence && <Block title="What we saw"><Evidence text={r.evidence} /></Block>}
              {a && <Block title="What it means"><p>{a.why}</p></Block>}
              {r.status === "pass" && <Block title="What a pass means"><p>{r.explain.pass}</p></Block>}
              {a && <Block title="How it could go wrong" className="rounded-2xl bg-pale p-5"><p className="text-ink">{a.example}</p></Block>}
              <Block title="What we can't tell"><p>{r.explain.limits}</p></Block>
            </div>
            {a && (
              <div className="space-y-6 rounded-2xl bg-paper p-5 ring-1 ring-line/70 sm:p-7">
                <h4 className="text-2xl">How to fix it</h4>
                <dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-[.875rem] font-semibold text-muted">How serious</dt><dd className="mt-0.5 text-[.98rem] text-ink">{a.seriousness}</dd></div><div><dt className="text-[.875rem] font-semibold text-muted">Who can do it</dt><dd className="mt-0.5 text-[.98rem] text-ink">{a.who}</dd></div></dl>
                <HowTo advice={a} />
                <Block title="Check it worked" className="border-t border-line pt-5"><p>{a.recheck}</p></Block>
              </div>
            )}
          </div>
        </div>
      </Accordion.Content>
    </Accordion.Item>
  );
}
