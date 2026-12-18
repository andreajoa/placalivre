import type { NextRequest } from "next/server";

export interface GeoAndClientInfo {
  city: string;
  region: string;
  country: string;
  deviceType: string;
  browser: string;
}

export function extractGeoAndClient(req: NextRequest): GeoAndClientInfo {
  // Cloudflare headers (prioridade — André usa Cloudflare na frente do NexaCloud!)
  const rawCity =
    req.headers.get("cf-ipcity") ||
    req.headers.get("x-vercel-ip-city") ||
    req.headers.get("x-city") ||
    "";
  const rawRegion =
    req.headers.get("cf-region-code") ||
    req.headers.get("cf-region") ||
    req.headers.get("x-vercel-ip-country-region") ||
    "";
  const rawCountry =
    req.headers.get("cf-ipcountry") ||
    req.headers.get("x-vercel-ip-country") ||
    "BR";

  let city = "Local / Brasil";
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity);
    } catch {
      city = rawCity;
    }
  }

  const ua = req.headers.get("user-agent") || "";
  const isMobile = /android|iphone|ipad|mobile/i.test(ua);
  const browser = /edg/i.test(ua)
    ? "Edge"
    : /chrome|crios/i.test(ua)
      ? "Chrome"
      : /safari/i.test(ua)
        ? "Safari"
        : /firefox/i.test(ua)
          ? "Firefox"
          : "Outro";

  return {
    city,
    region: rawRegion || "BR",
    country: rawCountry || "BR",
    deviceType: isMobile ? "mobile" : "desktop",
    browser,
  };
}
