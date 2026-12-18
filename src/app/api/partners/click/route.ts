import { NextRequest, NextResponse } from "next/server";
import { extractGeoAndClient } from "@/lib/analytics-server";
import { DEFAULT_PARTNER_LINKS, interpolatePartnerUrl } from "@/lib/affiliates";
import { store } from "@/lib/store";

type PartnerKey = "insurance" | "debts" | "financing" | "inspection";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawKey = (searchParams.get("partner") || "insurance") as PartnerKey;
  const partnerKey: PartnerKey = ["insurance", "debts", "financing", "inspection"].includes(rawKey)
    ? rawKey
    : "insurance";
  const plate = (searchParams.get("plate") || "").toUpperCase().slice(0, 10);
  const model = (searchParams.get("model") || "").slice(0, 80);
  const fipe = Number(searchParams.get("fipe") || 0) || undefined;
  const uf = (searchParams.get("uf") || "SP").toUpperCase().slice(0, 2);
  const visitorId = searchParams.get("vid") || null;

  const geo = extractGeoAndClient(req);
  const settings = await store.getSettings();
  const links = settings.partnerLinks || DEFAULT_PARTNER_LINKS;

  await store.trackPartnerClick({
    partnerKey,
    plate: plate || null,
    model: model || null,
    city: geo.city,
    visitorId,
  });

  if (visitorId) {
    await store.trackAnalyticsEvent({
      visitorId,
      eventType: "CLICK",
      label: `Parceiro Afiliado: ${partnerKey.toUpperCase()}`,
      target: partnerKey,
      path: "/api/partners/click",
      plate: plate || null,
      city: geo.city,
      region: geo.region,
      country: geo.country,
      referrer: "Monetizacao 95% Gratis",
      deviceType: geo.deviceType,
      browser: geo.browser,
      planStatus: "FREE",
    });
  }

  const templateMap: Record<PartnerKey, string> = {
    insurance: links.insuranceUrl,
    debts: links.debtsInstallmentUrl,
    financing: links.financingUrl,
    inspection: links.inspectionUrl,
  };

  const targetUrl = interpolatePartnerUrl(templateMap[partnerKey], {
    plate,
    model,
    fipe,
    uf,
  });

  return NextResponse.redirect(targetUrl, { status: 302 });
}
