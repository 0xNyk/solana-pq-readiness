"use client";
import { useEffect } from "react";
import { movedSections } from "../lib/sections";

export default function MovedSectionsListener() {
  useEffect(() => {
    const follow = () => {
      const id = location.hash.slice(1);
      const path = Object.hasOwn(movedSections, id)
        ? movedSections[id]
        : undefined;
      if (path && path !== location.pathname)
        location.replace(path + location.hash);
    };
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  return null;
}
