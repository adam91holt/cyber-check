import { ArrowUpRight } from "lucide-react";
import type { Article, News } from "../../../src/feeds/types.ts";
import { nzDate, plural } from "../lib/copy.ts";
import { Badge, Card } from "./ui.tsx";

function Notice({ a, tag, act }: { a: Article; tag?: string; act?: boolean }) {
  if (!a.url.startsWith("https://")) return null;
  return (
    <li className="border-t border-line first:border-0">
      <a href={a.url} target="_blank" rel="noopener noreferrer" className="group flex gap-4 py-4">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[.875rem] text-muted"><time dateTime={a.published}>{nzDate(a.published)}</time><span>{a.source}</span></span>
          <span className="mt-1 block font-semibold leading-snug text-ink [overflow-wrap:anywhere] group-hover:text-blue">{a.title}</span>
          {tag && <span className="mt-2 block"><Badge tone={act ? "act" : "act-soft"}>{tag}</Badge></span>}
        </span>
        <ArrowUpRight aria-hidden className="mt-1 size-5 shrink-0 text-muted transition group-hover:text-blue" /><span className="sr-only">(opens in a new tab)</span>
      </a>
    </li>
  );
}

export function NewsSection({ news, now, checked }: { news: News; now: string; checked: boolean }) {
  const fetched = news.sources.map((s) => s.fetchedAt).filter((x) => x !== null).sort();
  const old = news.sources.filter((s) => !s.ok || !s.fetchedAt || Date.parse(now) - Date.parse(s.fetchedAt) > 2 * 864e5);
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="p-6 sm:p-8">
          <h3 className="text-2xl">About software we found</h3>
          {news.related.length ? <ul className="mt-2">{news.related.map((a) => <Notice key={a.url + a.title} a={a} act={a.newerThanYours} tag={a.newerThanYours ? `Has fixes newer than the ${a.productName} you show` : a.productName} />)}</ul>
            : <p className="mt-3">{checked ? "No recent notices from our sources match what we found. That doesn't mean there are none, as we only follow a few trusted sources." : "We didn't look at this site's software, so there's nothing to match."}</p>}
        </Card>
        <Card className="p-6 sm:p-8">
          <h3 className="text-2xl">Alerts for New Zealand</h3>
          {news.general.length ? <ul className="mt-2">{news.general.map((a) => <Notice key={a.url} a={a} />)}</ul> : <p className="mt-3">We don't have any recent alerts to show. Look at the NCSC website for the latest.</p>}
        </Card>
      </div>
      <p className="mt-5 max-w-3xl text-[.95rem] text-muted">
        {fetched.length ? `Alerts and version numbers last updated ${nzDate(fetched.at(-1)!)}. ` : "We haven't been able to collect alerts yet. "}
        {old.length > 0 && `${old.length === 1 ? `${old[0]!.name} is` : `${plural(old.length, "source")} are`} out of date at the moment, so something newer may be missing. `}
        A notice being here doesn't mean your site is affected.
      </p>
    </>
  );
}
