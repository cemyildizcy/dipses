"use client";
import { useEffect, useRef, useState } from "react";
/** True once the element has come close to the screen. */
export function useNear<T extends Element>(margin = "300px") {
  const ref = useRef<T>(null), [near, set] = useState(false);
  useEffect(() => {
    if (near || !ref.current) return;
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) set(true); }, { rootMargin: margin });
    o.observe(ref.current); return () => o.disconnect();
  }, [near, margin]);
  return [ref, near] as const;
}
