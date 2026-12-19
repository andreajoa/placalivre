import { NextRequest, NextResponse } from "next/server";
import { extractGeoAndClient } from "@/lib/analytics-server";
import { DEFAULT_PARTNER_LINKS } from "@/lib/affiliates";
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
  const visitorId = searchParams.get("vid") || null;

  const geo = extractGeoAndClient(req);
  const settings = await store.getSettings();
  const links = settings.partnerLinks || DEFAULT_PARTNER_LINKS;

  const contracted = partnerKey==="insurance" ? links.insuranceCommission===true :
    partnerKey==="financing" && links.financingCommission===true;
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
      label: `${contracted?"Indicação contratada":"Link externo"} · ${partnerKey.toUpperCase()}`,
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

  let target:URL;
  try {
    target=new URL(templateMap[partnerKey]);
    if(target.protocol!=="https:"||target.username||target.password||/%7b|\{/i.test(target.pathname))throw Error();
    for(const [key,value] of Array.from(target.searchParams)){
      if(/\{.*\}/.test(value)||/^(plate|placa|licensePlate)$/i.test(key))target.searchParams.delete(key);
    }
  } catch {
    return NextResponse.json({error:"Link indisponível."},{status:503});
  }
  return NextResponse.redirect(target,{status:302,headers:{"Referrer-Policy":"no-referrer","Cache-Control":"no-store"}});
}
