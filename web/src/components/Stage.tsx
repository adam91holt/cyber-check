import { useEffect, useRef, useState, type RefObject } from "react";
import type { Diorama } from "../scene.ts";
import { cn } from "./ui.tsx";

export type Inset = { left?: number; right?: number; top?: number; bottom?: number };

/**
 * One canvas for the whole site, fixed behind the page. three.js loads after the form is usable,
 * and everything works without it.
 */
export function Stage({ scene, reduced, inset, hidden, scrolls, still, onReady }: {
  scene: RefObject<Diorama | null>; reduced: boolean; hidden: boolean;
  /** On a phone the miniature has its own space at the top, so it scrolls away with the page. */
  scrolls: boolean;
  /** Show a picture of the miniature until the real one is ready, or for good if it can't run here. */
  still: boolean;
  inset: (w: number, h: number) => Inset; onReady: () => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const insetRef = useRef(inset);
  const [ready, setReady] = useState(false);
  insetRef.current = inset;

  useEffect(() => {
    let gone = false;
    const lay = () => {
      const { clientWidth: w, clientHeight: h } = holder.current!;
      scene.current?.layout(w, h, insetRef.current(w, h));
    };
    const start = async () => {
      try {
        const { createDiorama } = await import("../scene.ts");
        if (gone || !canvas.current) return;
        scene.current = createDiorama(canvas.current, { reduced });
        lay();
        onReady();
        setReady(true);
      } catch { /* No WebGL here. The page carries on without the miniature. */ }
    };
    const canIdle = typeof requestIdleCallback === "function"; // Safari doesn't have it
    const idle = canIdle ? requestIdleCallback(() => void start(), { timeout: 900 }) : Number(setTimeout(() => void start(), 200));
    const watch = new ResizeObserver(lay);
    watch.observe(holder.current!);
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") scene.current?.pointer(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5); };
    const lost = () => { setReady(false); scene.current = null; };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("scene-lost", lost);
    return () => {
      gone = true;
      if (canIdle) cancelIdleCallback(idle); else clearTimeout(idle);
      watch.disconnect();
      removeEventListener("pointermove", move);
      removeEventListener("scene-lost", lost);
      scene.current?.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => { scene.current?.motion(reduced); }, [reduced, ready]);
  useEffect(() => { const { clientWidth: w, clientHeight: h } = holder.current!; scene.current?.layout(w, h, inset(w, h)); }, [inset, ready]);
  useEffect(() => {
    const set = () => scene.current?.show(!hidden && !document.hidden);
    set();
    document.addEventListener("visibilitychange", set);
    return () => document.removeEventListener("visibilitychange", set);
  }, [hidden, ready]);

  return (
    <>
      {still && <div aria-hidden className="screen pointer-events-none absolute inset-x-0 top-0 h-svh overflow-hidden"><img src="/assets/miniature.webp" width="1300" height="900" alt="" className={cn("absolute left-1/2 top-[4.1rem] h-[14.2rem] w-auto max-w-none -translate-x-1/2 transition-opacity duration-500 lg:left-[41.5vw] lg:top-[14svh] lg:h-auto lg:w-[60vw] lg:translate-x-0", ready && "opacity-0")} /></div>}
    <div ref={holder} aria-hidden className={cn("screen pointer-events-none inset-x-0 top-0 h-svh transition-opacity duration-700 lg:fixed", scrolls ? "absolute" : "fixed", (!ready || hidden) && "opacity-0")}>
      <canvas ref={canvas} className="block h-full w-full" />
    </div>
    </>
  );
}
