import { ArrowRight, Eye } from "lucide-react";
import { motion } from "motion/react";
import type { Detected, SoftwareReport } from "../../../src/software/types.ts";
import { CONFIDENCE, KIND, nzDate, STATE } from "../lib/copy.ts";
import { Badge, Card, cn, Out } from "./ui.tsx";

const TONE = { ok: "ok", act: "act", soft: "soft" } as const;
const mainKinds = new Set(["cms", "builder", "shop", "plugin", "theme", "language", "framework", "library", "server"]);

function Versions({ s }: { s: Detected }) {
  if (!s.version) return null;
  const newest = s.latestInLine && s.latestInLine !== s.version ? s.latestInLine : s.latest;
  const behind = (s.state === "update" || s.state === "unsupported") && newest && newest !== s.version;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-paper px-4 py-3">
      <span><span className="block text-[.8125rem] text-muted">Version on show</span><span className="text-xl font-semibold tabular-nums text-ink">{s.version}</span></span>
      {behind && <><ArrowRight aria-hidden className="size-5 text-blue" /><span><span className="block text-[.8125rem] text-muted">{newest === s.latestInLine ? "Newest in this line" : "Newest release"}</span><span className="text-xl font-semibold tabular-nums text-blue">{newest}</span></span></>}
      {s.supportEnds && <span className="sm:ml-auto sm:text-right"><span className="block text-[.8125rem] text-muted">{s.state === "unsupported" ? "Support ended" : "Support ends"}</span><span className="font-semibold text-ink">{nzDate(s.supportEnds)}</span></span>}
    </div>
  );
}

function Product({ s, i }: { s: Detected; i: number }) {
  const st = STATE[s.state];
  return (
    <motion.li initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ delay: Math.min(i % 4, 3) * 0.05, duration: 0.4 }}>
      <Card className="flex h-full flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="text-[.875rem] text-muted">{KIND[s.kind]}</p><h4 className="text-2xl [overflow-wrap:anywhere]">{s.name}</h4></div>
          <Badge tone={TONE[st.tone]}>{st.label}</Badge>
        </div>
        <Versions s={s} />
        <p className="text-[.98rem]">{s.note}</p>
        <div className="mt-auto border-t border-line pt-4 text-[.875rem]">
          <p className="flex items-center gap-2 font-semibold text-ink"><Eye aria-hidden className="size-4 text-blue" />{CONFIDENCE[s.confidence]}</p>
          <ul className="mt-1.5 space-y-1 font-mono text-[.78rem] text-muted [overflow-wrap:anywhere]">{s.evidence.slice(0, 3).map((e) => <li key={e}>{e}</li>)}</ul>
          {s.source && <p className="mt-2 text-muted">Compared with <Out href={s.source.url}>{s.source.name}</Out>, read {nzDate(s.source.fetchedAt)}</p>}
        </div>
      </Card>
    </motion.li>
  );
}

export function SoftwareSection({ s, preview }: { s: SoftwareReport | null; preview: string | null }) {
  const main = s?.items.filter((i) => mainKinds.has(i.kind)) ?? [], services = s?.items.filter((i) => !mainKinds.has(i.kind)) ?? [];
  const order = { unsupported: 0, update: 1, unknown: 2, hidden: 3, current: 4, managed: 5 };
  main.sort((a, b) => order[a.state] - order[b.state]);
  return (
    <>
      {!s ? (
        <Card className="p-7 sm:p-9"><h3 className="text-2xl">Not checked in this preview</h3><p className="mt-2 max-w-2xl">Working out what a site runs on means opening its homepage, and this preview only opens {preview}. Watch the example to see this section filled in.</p></Card>
      ) : !s.items.length ? (
        <Card className="p-7 sm:p-9"><h3 className="text-2xl">{s.pageRead ? "Your homepage doesn't give much away" : "We couldn't read your homepage"}</h3><p className="mt-2 max-w-2xl">{s.pageRead ? "We found no clear signs of what it runs on. That's fine, but it means we can't tell whether anything needs updating. Ask whoever looks after your website." : "So we can't say anything about what it runs on. Try again later, or ask whoever looks after your website."}</p></Card>
      ) : (
        <>
          {main.length > 0 && <ul className="grid gap-4 md:grid-cols-2 [&>li:last-child:nth-child(odd)]:md:col-span-2">{main.map((x, i) => <Product key={x.id} s={x} i={i} />)}</ul>}
          {services.length > 0 && (
            <Card className={cn("p-6 sm:p-8", main.length && "mt-4")}>
              <h3 className="text-2xl">Services you rely on</h3>
              <p className="mt-1.5">Their providers keep these up to date. Your job is a strong password and two-step login on each account.</p>
              <ul className="mt-5 grid gap-x-10 sm:grid-cols-2">
                {services.map((x) => <li key={x.id} className="border-t border-line py-3.5"><span className="flex items-baseline justify-between gap-3"><span className="font-semibold text-ink">{x.name}</span><span className="text-right text-[.875rem] text-muted">{KIND[x.kind]}</span></span><span className="mt-1 block text-[.875rem] text-muted [overflow-wrap:anywhere]">{CONFIDENCE[x.confidence]}: {x.evidence[0]}</span></li>)}
              </ul>
            </Card>
          )}
        </>
      )}
      {s && s.thirdParties.length > 0 && (
        <Card className="mt-4 p-6 sm:p-8">
          <h3 className="text-2xl">Who else is on your page</h3>
          <p className="mt-1.5 max-w-3xl">Your homepage also loads code or frames from these addresses. If you don't recognise one, ask your web person why it's there.</p>
          <ul className="mt-4 flex flex-wrap gap-2">{s.thirdParties.map((t) => <li key={t} className="rounded-lg bg-cream px-3 py-1.5 font-mono text-[.8125rem] text-ink [overflow-wrap:anywhere]">{t}</li>)}</ul>
        </Card>
      )}
      {s && (
        <p className="mt-6 max-w-3xl text-[.95rem] text-muted">
          <strong className="font-semibold text-ink">Read this with care.</strong> We only see what your homepage shows{s.truncated ? ", and yours was longer than we read, so there may be more" : ""}. Sites can show a wrong or old version, and hosts often fix old versions without changing the number. A newer version being out doesn't prove yours is unsafe. Back up and talk to whoever looks after your site before you change anything.
        </p>
      )}
    </>
  );
}
