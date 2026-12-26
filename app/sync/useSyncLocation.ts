"use client";
import { useEffect, useState } from "react";

// Keep server-rendered controls disabled until their URL state and handlers
// are ready. Otherwise an early selection can be lost during hydration.
export function useSyncLocation(read: (params: URLSearchParams) => void) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const restore = () => read(new URLSearchParams(location.search));
    restore();
    window.addEventListener("popstate", restore);
    setReady(true);
    return () => window.removeEventListener("popstate", restore);
  }, [read]);
  return ready;
}
