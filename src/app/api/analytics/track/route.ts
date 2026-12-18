import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractGeoAndClient } from "@/lib/analytics-server";
import { getSessionUser } from "@/lib/auth";
import { store } from "@/lib/store";

const trackSchema = z.object({
  visitorId: z.string().min(4).max(80),
  eventType: z.enum(["PAGE_VIEW", "CLICK", "SEARCH", "TOOL_USE", "CHECKOUT_START", "PURCHASE_PAID"]),
  label: z.string().min(1).max(200),
  target: z.string().max(120).optional().nullable(),
  path: z.string().min(1).max(200),
  plate: z.string().max(10).optional().nullable(),
  referrer: z.string().max(300).optional(),
  utmSource: z.string().max(100).optional().nullable(),
  utmMedium: z.string().max(100).optional().nullable(),
  utmCampaign: z.string().max(100).optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const geo = extractGeoAndClient(req);
    const user = await getSessionUser();
    const planStatus = user
      ? user.subscriptionStatus === "ACTIVE"
        ? user.planTier
        : user.completeCredits > 0 || user.essentialCredits > 0
          ? "CREDITO_PAGO"
          : "FREE"
      : "FREE";

    let referrerLabel = "Direto";
    if (parsed.data.utmSource) {
      referrerLabel = parsed.data.utmSource;
    } else if (parsed.data.referrer) {
      try {
        const refUrl = new URL(parsed.data.referrer);
        if (!refUrl.hostname.includes("localhost") && !refUrl.hostname.includes("placalivre")) {
          referrerLabel = refUrl.hostname.replace(/^www\./, "");
        }
      } catch {
        referrerLabel = parsed.data.referrer.slice(0, 60);
      }
    }

    await store.trackAnalyticsEvent({
      visitorId: parsed.data.visitorId,
      userId: user?.id || null,
      userEmail: user?.email || null,
      userName: user?.name || null,
      eventType: parsed.data.eventType,
      label: parsed.data.label,
      target: parsed.data.target || null,
      path: parsed.data.path,
      plate: parsed.data.plate || null,
      city: geo.city,
      region: geo.region,
      country: geo.country,
      referrer: referrerLabel,
      utmSource: parsed.data.utmSource || null,
      utmMedium: parsed.data.utmMedium || null,
      utmCampaign: parsed.data.utmCampaign || null,
      deviceType: geo.deviceType,
      browser: geo.browser,
      planStatus,
      metadata: parsed.data.metadata || null,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
