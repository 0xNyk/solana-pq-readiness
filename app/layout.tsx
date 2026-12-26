import "./tokens.css";
import type { Metadata } from "next";
import localFont from "next/font/local";
import { origin } from "../lib/site";

// A preloaded font that misses the first moments waits for the next page, so text doesn't move when it arrives late.
const geist = localFont({
  src: "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--geist",
  display: "optional",
  adjustFontFallback: false,
});
const geistMono = localFont({
  src: "../node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--geist-mono",
  display: "optional",
  adjustFontFallback: false,
});

export const viewport = { themeColor: "#000000" };

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  referrer: "no-referrer",
  robots:
    process.env.VERCEL_ENV === "preview"
      ? { index: false, follow: false }
      : { index: true, follow: true },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48 64x64" },
      { url: "/favicon.svg?v=3", type: "image/svg+xml", sizes: "any" },
    ],
    apple: {
      url: "/apple-touch-icon.png",
      sizes: "180x180",
      type: "image/png",
    },
  },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
