"use client";

import { useEffect, useState } from "react";

/**
 * Tracks the real visible viewport height/offset on mobile browsers
 * (iOS Safari + Android Chrome) so chat composers ride cleanly right
 * above the software keyboard and snap back to the bottom when dismissed.
 */
export function useKeyboardViewport() {
  const [state, setState] = useState<{
    height: number | null;
    offsetTop: number;
    keyboardOpen: boolean;
    isMobile: boolean;
    keyboardOffset: number;
    viewportHeight: number | null;
  }>({
    height: null,
    offsetTop: 0,
    keyboardOpen: false,
    isMobile: false,
    keyboardOffset: 0,
    viewportHeight: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const vv = window.visualViewport;
    let baselineHeight = window.innerHeight;
    let lastWidth = window.innerWidth;

    const update = () => {
      const width = window.innerWidth;
      const isMobile = width < 768;
      const curHeight = vv ? vv.height : window.innerHeight;
      const offsetTop = vv ? vv.offsetTop : 0;

      if (!isMobile || Math.abs(curHeight - baselineHeight) < 80) {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, curHeight);
      }
      if (width !== lastWidth) {
        lastWidth = width;
        baselineHeight = Math.max(window.innerHeight, curHeight);
      }

      const keyboardOpen = isMobile && baselineHeight - curHeight > 120;
      const rawOffset = Math.max(0, Math.round(window.innerHeight - curHeight - offsetTop));

      setState({
        height: curHeight,
        offsetTop,
        keyboardOpen,
        isMobile,
        keyboardOffset: rawOffset > 80 ? rawOffset : 0,
        viewportHeight: Math.round(curHeight),
      });
    };

    update();

    window.addEventListener("resize", update);
    if (vv) {
      vv.addEventListener("resize", update);
      vv.addEventListener("scroll", update);
    }

    return () => {
      window.removeEventListener("resize", update);
      if (vv) {
        vv.removeEventListener("resize", update);
        vv.removeEventListener("scroll", update);
      }
    };
  }, []);

  return state;
}
