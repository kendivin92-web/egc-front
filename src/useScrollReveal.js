import { useEffect } from "react";

export function useScrollReveal(rootRef, { enabled = true, threshold = 0.12 } = {}) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return undefined;

    const targets = Array.from(
      root.querySelectorAll('[data-reveal]:not([data-reveal="visible"])'),
    );
    if (!targets.length) return undefined;

    const revealAll = () => {
      targets.forEach((element) => element.setAttribute("data-reveal", "visible"));
    };

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      revealAll();
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-reveal", "visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold },
    );

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [rootRef, enabled, threshold]);
}
