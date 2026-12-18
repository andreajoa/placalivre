import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractGeoAndClient } from "@/lib/analytics-server";
import { store } from "@/lib/store";

const leadSchema = z.object({
  plate: z.string().min(5).max(10),
  vehicleLabel: z.string().min(2).max(120),
  email: z.string().email().optional().or(z.literal("")),
  whatsapp: z.string().max(30).optional().or(z.literal("")),
  visitorId: z.string().max(80).optional(),
  utmSource: z.string().max(80).optional(),
  affiliateCode: z.string().max(32).optional(),
  stage: z.enum(["VIEWED_FREE_XRAY", "STARTED_CHECKOUT"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Informe um WhatsApp ou e-mail válido." }, { status: 400 });
    }
    if (!parsed.data.email && !parsed.data.whatsapp) {
      return NextResponse.json({ error: "Informe seu WhatsApp ou e-mail para liberar o cupom." }, { status: 400 });
    }

    const geo = extractGeoAndClient(req);
    const lead = await store.captureCartLead({
      visitorId: parsed.data.visitorId || null,
      plate: parsed.data.plate.toUpperCase(),
      vehicleLabel: parsed.data.vehicleLabel,
      email: parsed.data.email || null,
      whatsapp: parsed.data.whatsapp || null,
      city: geo.city,
      utmSource: parsed.data.utmSource || null,
      affiliateCode: parsed.data.affiliateCode || null,
      stage: parsed.data.stage || "VIEWED_FREE_XRAY",
      couponOffered: "VOLTA10",
    });

    if (parsed.data.visitorId) {
      await store.trackAnalyticsEvent({
        visitorId: parsed.data.visitorId,
        userEmail: parsed.data.email || null,
        eventType: "TOOL_USE",
        label: `Lead Capturado Placa ${lead.plate} (Cupom VOLTA10)`,
        target: "LEAD_CAPTURE",
        path: "/relatorio",
        plate: lead.plate,
        city: geo.city,
        region: geo.region,
        country: geo.country,
        referrer: parsed.data.utmSource || "Direto",
        deviceType: geo.deviceType,
        browser: geo.browser,
        planStatus: "FREE",
      });
    }

    return NextResponse.json({
      ok: true,
      couponCode: "VOLTA10",
      discountPct: 10,
      leadId: lead.id,
    });
  } catch {
    return NextResponse.json({ error: "Erro ao salvar alerta." }, { status: 500 });
  }
}
