"use client";

const VISITOR_STORAGE_KEY = "placalivre_vid_v1";
const UTM_STORAGE_KEY = "placalivre_utm_v1";

export function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "srv";
  let existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
  if (!existing) {
    existing = `vis_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, existing);
  }
  return existing;
}

export function getStoredUtm(): {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
} {
  if (typeof window === "undefined") return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source") || params.get("ref") || undefined;
    const utmMedium = params.get("utm_medium") || undefined;
    const utmCampaign = params.get("utm_campaign") || undefined;
    if (utmSource || utmMedium || utmCampaign) {
      const payload = { utmSource, utmMedium, utmCampaign };
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(payload));
      return payload;
    }
    const saved = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as { utmSource?: string; utmMedium?: string; utmCampaign?: string }) : {};
  } catch {
    return {};
  }
}

export function trackEvent(input: {
  eventType: "PAGE_VIEW" | "CLICK" | "SEARCH" | "TOOL_USE" | "CHECKOUT_START" | "PURCHASE_PAID";
  label: string;
  target?: string;
  path?: string;
  plate?: string;
  metadata?: Record<string, unknown>;
}) {
  if (typeof window === "undefined") return;
  const visitorId = getOrCreateVisitorId();
  const utm = getStoredUtm();
  const payload = {
    visitorId,
    eventType: input.eventType,
    label: input.label.slice(0, 180),
    target: input.target?.slice(0, 110),
    path: input.path || window.location.pathname,
    plate: input.plate,
    referrer: document.referrer || undefined,
    utmSource: utm.utmSource,
    utmMedium: utm.utmMedium,
    utmCampaign: utm.utmCampaign,
    metadata: input.metadata,
  };

  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/analytics/track", new Blob([body], { type: "application/json" }));
    } else {
      void fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      });
    }
  } catch {
    // Non-blocking telemetry
  }
}
