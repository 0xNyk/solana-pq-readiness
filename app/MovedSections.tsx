"use client";
import { useEffect } from "react";
import { movedSections } from "../lib/sections";

// Servers never see the part of a URL after "#", so old links are forwarded here.
export default function MovedSections() {
  useEffect(() => {
    const follow = () => {
      const path = movedSections[location.hash.slice(1)];
      if (path && path !== location.pathname)
        location.replace(path + location.hash);
    };
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  return null;
}
