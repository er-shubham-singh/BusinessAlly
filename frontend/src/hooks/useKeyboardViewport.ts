"use client";

import { useEffect, useState } from "react";

/**
 * Tracks mobile virtual keyboard height using window.visualViewport so bottom
 * chat input bars stay pinned cleanly above the keyboard on iOS & Android.
 */
export function useKeyboardViewport() {
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      const nextHeight = Math.round(vv.height);
      const offset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setViewportHeight(nextHeight);
      setKeyboardOffset(offset > 80 ? offset : 0);
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  return { keyboardOffset, viewportHeight };
}
