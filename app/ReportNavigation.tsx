"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export default function ReportNavigation({
  sections,
}: {
  sections: Record<string, string>;
}) {
  const links = useRef<HTMLElement>(null);
  const [active, setActive] = useState("");
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const nav = links.current!;
    const bar = nav.parentElement!;
    const items = Object.keys(sections)
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    const measure = () => {
      const start = nav.scrollLeft <= 1;
      const end = nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 1;
      setEdges((old) =>
        old.start === start && old.end === end ? old : { start, end },
      );
    };
    let frame = 0;
    let last: string | undefined;
    const update = () => {
      frame = 0;
      const rect = bar.getBoundingClientRect();
      const first = items[0]?.getBoundingClientRect().top ?? rect.bottom;
      const start = rect.bottom - first;
      const distance =
        start + bar.parentElement!.getBoundingClientRect().bottom - innerHeight;
      bar.style.setProperty(
        "--read-progress",
        String(Math.max(0, Math.min(1, start / Math.max(1, distance)))),
      );
      const top = rect.bottom + 24;
      const bottom =
        window.scrollY + innerHeight >=
        document.documentElement.scrollHeight - 2;
      const id =
        (bottom
          ? items.at(-1)
          : items.findLast((el) => el.getBoundingClientRect().top <= top)
        )?.id ?? "";
      if (last === id) return;
      last = id;
      setActive(id);
      const link = nav.querySelector<HTMLAnchorElement>(
        'a[href="#' + id + '"]',
      );
      if (link && !nav.matches(":focus-within")) {
        const x = link.offsetLeft - nav.offsetLeft;
        if (
          x < nav.scrollLeft ||
          x + link.offsetWidth > nav.scrollLeft + nav.clientWidth
        )
          nav.scrollLeft = x - (nav.clientWidth - link.offsetWidth) / 2;
      } else if (!id) nav.scrollLeft = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const observer = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === nav)) last = undefined;
      measure();
      schedule();
    });
    observer.observe(nav);
    // A reload can restore a fragment before the webfont and table controls
    // finish laying out. Leave back/forward restoration and manual scroll alone.
    const fragment = location.hash;
    const target = document.getElementById(fragment.slice(1));
    // Reload can restore scroll without reopening nested result disclosures.
    function revealFragment() {
      let disclosure = document
        .getElementById(location.hash.slice(1))
        ?.closest("details");
      while (disclosure) {
        disclosure.open = true;
        disclosure = disclosure.parentElement?.closest("details") ?? null;
      }
    }
    revealFragment();
    window.addEventListener("hashchange", revealFragment);
    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const cancel = new AbortController();
    if (target && navigation?.type !== "back_forward") {
      const stop = () => cancel.abort();
      for (const type of [
        "pointerdown",
        "wheel",
        "keydown",
        "touchstart",
        "hashchange",
      ]) {
        window.addEventListener(type, stop, {
          once: true,
          passive: true,
          signal: cancel.signal,
        });
      }
      void document.fonts.ready.then(() =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (cancel.signal.aborted) return;
            stop();
            const distance =
              target.getBoundingClientRect().top -
              bar.getBoundingClientRect().bottom;
            if (
              location.hash === fragment &&
              ((distance < 0 && distance > -innerHeight / 2) ||
                (target.closest("details") &&
                  (distance < 0 || distance > innerHeight / 2)))
            )
              target.scrollIntoView();
          }),
        ),
      );
    }
    observer.observe(document.body);
    nav.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    update();
    measure();
    return () => {
      cancel.abort();
      window.removeEventListener("hashchange", revealFragment);
      observer.disconnect();
      cancelAnimationFrame(frame);
      nav.removeEventListener("scroll", measure);
      window.removeEventListener("scroll", schedule);
    };
  }, [sections]);
  function move(direction: number) {
    const nav = links.current!;
    nav.scrollBy({ left: direction * nav.clientWidth * 0.75 });
  }
  return (
    <div className="report-rail" data-overflow={!edges.start || !edges.end}>
      <button
        type="button"
        aria-label="Show earlier sections"
        disabled={edges.start}
        onClick={() => move(-1)}
      >
        <Icon path="m15 6-6 6 6 6" />
      </button>
      <nav ref={links} aria-label="On this page">
        {Object.entries(sections).map(([id, label]) => (
          <a
            key={id}
            href={"#" + id}
            aria-current={active === id ? "location" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      <button
        type="button"
        aria-label="Show later sections"
        disabled={edges.end}
        onClick={() => move(1)}
      >
        <Icon path="m9 6 6 6-6 6" />
      </button>
    </div>
  );
}
