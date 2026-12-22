import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Report } from "../../src/checks/run.ts";
import { CheckForm, Footer, Header, Hero, Story, WeNever, type Config } from "./components/Landing.tsx";
import { PrintReport } from "./components/PrintReport.tsx";
import { Questions } from "./components/Questions.tsx";
import { Results } from "./components/Results.tsx";
import { ScanView } from "./components/ScanView.tsx";
import { Stage, type Inset } from "./components/Stage.tsx";
import { direct, NOTHING, type Shown } from "./lib/director.ts";
import { Feed, runExample, runLive } from "./lib/scan.ts";
import type { Diorama, Station } from "./scene.ts";

type View = { name: "home" } | { name: "scan"; feed: Feed; example: boolean; host: string } | { name: "results"; report: Report; example: boolean; took: number };

const useReduced = () => {
  const q = "(prefers-reduced-motion: reduce)";
  const [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return on;
};
const wide = (w: number) => w >= 1024;
const INSETS: Record<"home" | "story" | "scan" | "results", (w: number, h: number) => Inset> = {
  home: (w, h) => (wide(w) ? { left: w * 0.43, right: -w * 0.03, top: 30 } : { top: 66, bottom: h - 292 }),
  story: (w, h) => (wide(w) ? { left: w * 0.42 } : { top: 20, bottom: h * 0.5 }),
  scan: (w, h) => (wide(w) ? { right: 410, top: 60, bottom: 70 } : { top: 92, bottom: h * 0.5 }),
  results: (w, h) => (wide(w) ? { left: w * 0.5, top: 40 } : { top: 66, bottom: h * 0.64 }),
};
const nextTask = () => new Promise((r) => setTimeout(r));

export function App() {
  const reduced = useReduced();
  const scene = useRef<Diorama | null>(null);
  const [view, setView] = useState<View>({ name: "home" });
  const [shown, setShown] = useState<Shown>(NOTHING);
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [config, setConfig] = useState<Config | null>(null);
  const [spot, setSpot] = useState<Station>("home");
  const [heroSeen, setHeroSeen] = useState(true);
  const [pastStory, setPastStory] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const skipped = useRef(false);
  const storyRun = useRef(0);

  useEffect(() => { fetch("/api/config").then((r) => r.json()).then(setConfig).catch(() => {}); }, []);
  useEffect(() => { if (view.name === "home") scene.current?.address(address); }, [address, view.name]);

  // ---------- the walk-through on the landing page. An illustration, so it never shows a result marker. ----------
  const tour = useCallback(async (s: Station) => {
    setSpot(s);
    const run = ++storyRun.current;
    const d = scene.current;
    if (!d) return;
    d.skip();
    await nextTask();
    if (run !== storyRun.current) return;
    d.settle();
    d.clear();
    const still = () => run === storyRun.current;
    await d.go(s);
    if (!still()) return;
    if (s === "email") await d.letters("junk");
    if (s === "website") await Promise.all([d.door(true), d.windows(9)]);
    if (s === "domain") await d.seal(true);
    if (s === "news") await d.pin(5);
    if (s === "software") await d.lift([{ name: "Your website system", detail: "and its plugins", tone: "plain" }, { name: "Code libraries", detail: "", tone: "plain" }, { name: "Programming language", detail: "", tone: "plain" }, { name: "Web server", detail: "and hosting", tone: "plain" }]);
  }, []);
  const seen = useCallback((s: Station) => { void tour(s); }, [tour]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (view.name !== "home") return;
    const io = new IntersectionObserver(([e]) => setPastStory(!e!.isIntersecting && e!.boundingClientRect.top < 0), {});
    io.observe(end.current!);
    return () => io.disconnect();
  }, [view.name]);

  // ---------- a check, live or recorded ----------
  const start = async (example: boolean) => {
    stop.current?.abort();
    const control = (stop.current = new AbortController());
    storyRun.current++;
    skipped.current = false;
    setError("");
    setShown(NOTHING);
    const feed = new Feed(bump);
    setView({ name: "scan", feed, example, host: example ? "Example" : address.trim() });
    const d = scene.current;
    d?.skip();
    await nextTask();
    d?.settle();
    d?.clear();
    void (example ? runExample(feed, control.signal) : runLive(address, feed, control.signal));
    try {
      await direct({ feed, scene: () => scene.current, show: (s) => { if (!control.signal.aborted) setShown((o) => ({ ...o, ...s })); }, skipped: () => skipped.current, reduced, signal: control.signal });
      if (control.signal.aborted) return;
      const report = await feed.done.promise;
      scene.current?.settle();
      setHeroSeen(true);
      setView({ name: "results", report, example, took: feed.took });
    } catch (e) {
      if (control.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      home();
    }
  };
  const home = () => {
    stop.current?.abort();
    scene.current?.settle();
    setView({ name: "home" });
    scrollTo({ top: 0, behavior: "instant" });
    void tour("home").then(() => document.getElementById("address")?.focus({ preventScroll: true }));
  };
  const skip = () => { skipped.current = true; scene.current?.skip(); };

  const mode = view.name === "home" ? (spot === "home" ? "home" : "story") : view.name;
  const hidden = view.name === "home" ? pastStory : view.name === "results" ? !heroSeen : false;
  const preview = config?.previewSites[0] ?? "thecolab.ai";

  return (
    <MotionConfig reducedMotion={reduced ? "always" : "never"}>
      <a href="#main" className="screen sr-only z-50 rounded-full bg-ink px-5 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to the content</a>
      <Stage scene={scene} reduced={reduced} inset={INSETS[mode]} hidden={hidden} still={view.name === "home"} scrolls={mode === "home" || mode === "results"} onReady={() => { scene.current?.address(address); }} />
      {view.name !== "scan" && <Header />}
      <main id="main">
        {view.name === "home" && (
          <>
            <Hero onSeen={seen}><CheckForm address={address} setAddress={setAddress} onStart={() => void start(false)} onExample={() => void start(true)} error={error} config={config} /></Hero>
            <Story onSeen={seen} />
            <div ref={end} />
            <WeNever />
            <Questions />
          </>
        )}
        {view.name === "scan" && <ScanView feed={view.feed} tick={tick} shown={shown} host={view.host} example={view.example} onSkip={skip} onCancel={home} />}
        {view.name === "results" && (
          <>
            <Results report={view.report} example={view.example} took={view.took} reduced={reduced} preview={preview} onAgain={home} onHeroSeen={setHeroSeen} />
            <Questions />
          </>
        )}
      </main>
      {view.name !== "scan" && <Footer />}
      {view.name === "results" && <PrintReport report={view.report} example={view.example} />}
    </MotionConfig>
  );
}
