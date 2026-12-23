"use client";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";

export default function TableScroll({
  children,
}: {
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState<{ start: boolean; end: boolean } | null>(
    null,
  );
  useEffect(() => {
    const el = box.current!;
    const update = () => {
      const start = el.scrollLeft <= 1;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
      setEdges((old) =>
        old?.start === start && old.end === end ? old : { start, end },
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);
  const overflow = !edges || !edges.start || !edges.end;
  function shift(direction: number) {
    const el = box.current!;
    el.scrollBy({ left: direction * el.clientWidth * 0.75 });
  }
  return (
    <>
      {overflow && edges && (
        <div className="table-controls">
          <span>Scroll for more columns</span>
          <button
            type="button"
            onClick={() => shift(-1)}
            disabled={edges.start}
            aria-label="Scroll table left"
          >
            <Icon path="m15 6-6 6 6 6" />
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            disabled={edges.end}
            aria-label="Scroll table right"
          >
            <Icon path="m9 6 6 6-6 6" />
          </button>
        </div>
      )}
      <div
        className="replay-table-wrap"
        ref={box}
        tabIndex={overflow ? 0 : undefined}
        role={overflow ? "group" : undefined}
        aria-label={
          overflow ? "Scrollable table, use left and right arrows" : undefined
        }
      >
        {children}
      </div>
    </>
  );
}
