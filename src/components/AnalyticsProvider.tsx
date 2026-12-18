"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackEvent } from "@/lib/client-analytics";

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    trackEvent({
      eventType: "PAGE_VIEW",
      label: `Visualizou ${pathname}`,
      path: pathname,
    });
  }, [pathname]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const targetEl = e.target as HTMLElement | null;
      if (!targetEl) return;
      const clickable = targetEl.closest<HTMLElement>("[data-track], a, button");
      if (!clickable) return;

      const explicit = clickable.getAttribute("data-track");
      const text = (clickable.innerText || clickable.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ");
      const label = explicit || (text ? `Clicou: ${text.slice(0, 80)}` : "");
      if (!label) return;

      const href = clickable.getAttribute("href") || clickable.tagName.toLowerCase();
      trackEvent({
        eventType: "CLICK",
        label,
        target: href,
        path: window.location.pathname,
      });
    }

    document.addEventListener("click", handleClick, { passive: true });
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return <>{children}</>;
}
