"use client";
import { useEffect, useRef } from "react";
export default function Wave() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      el.width = w * 2;
      el.height = h * 2;
      const ctx = el.getContext("2d");
      if (!ctx) return;
      ctx.scale(2, 2);
      ctx.fillStyle = getComputedStyle(el).getPropertyValue("--mint");
      for (let j = 0; j < 35; j++) {
        for (let x = 0; x < w; x += 5) {
          const t = x / w;
          const u = j / 34;
          const y =
            h *
            (0.55 +
              0.18 * Math.sin(t * 7 - 1 + u * 2.7) +
              0.33 * (u - 0.5) +
              0.095 * Math.cos(t * 13 + 2 * u));
          ctx.globalAlpha =
            Math.max(0, Math.min(1, (t - 0.09) * 2.1, (1 - t) * 9)) *
            (0.15 + 0.8 * Math.pow(Math.sin(j * 0.13 + 2 * t), 2));
          ctx.beginPath();
          ctx.arc(x, y, 0.95, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <canvas ref={canvas} id="hero-wave" aria-hidden="true" />;
}
