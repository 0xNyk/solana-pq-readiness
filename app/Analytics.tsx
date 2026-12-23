"use client";
import { Analytics } from "@vercel/analytics/react";
import { useEffect, useState } from "react";
import { officialOrigin, officialOrigins, origin } from "../lib/site";

// Only mount on static public pages. The demo has no analytics component.
export default function PageViews({ path }: { path: string }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const browser = navigator as Navigator & { globalPrivacyControl?: boolean };
    setEnabled(
      process.env.NODE_ENV === "production" &&
        origin === officialOrigin &&
        officialOrigins.includes(location.origin) &&
        location.pathname === path &&
        browser.doNotTrack !== "1" &&
        !browser.globalPrivacyControl,
    );
  }, [path]);
  if (!enabled) return null;
  return (
    <Analytics
      framework="next"
      route={path}
      path={path}
      beforeSend={(event) =>
        event.type === "pageview" ? { ...event, url: origin + path } : null
      }
    />
  );
}
