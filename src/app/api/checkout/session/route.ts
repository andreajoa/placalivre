import { placaEstrita } from "@/lib/providers/placadata";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { extractGeoAndClient } from "@/lib/analytics-server";
import { getSessionUser } from "@/lib/auth";
import { missingSourcesForTier, tierForProduct } from "@/lib/providers/paid-readiness";
import { createStripeCheckoutForProduct } from "@/lib/stripe";
import { store } from "@/lib/store";

const checkoutSchema = z.object({
  productCode: z.string().min(2),
  plate: z.string().max(10).optional(),
  email: z.string().email().optional(),
  visitorId: z.string().max(80).optional(),
  utmSource: z.string().max(80).optional(),
  affiliateCode: z.string().max(32).optional(),
  couponCode: z.string().max(32).optional(),
  orderBump: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Plano inválido." }, { status: 400 });
    }

    // Trava anti-laudo inventado: não vende o que a base oficial não consegue entregar agora.
    const tier = tierForProduct(parsed.data.productCode);
    if(parsed.data.plate && !placaEstrita(parsed.data.plate))return NextResponse.json({error:"Confira a placa antes de pagar."},{status:400});
    if (!tier || parsed.data.orderBump || missingSourcesForTier(tier).length) {
      return NextResponse.json(
        {
          error:
            "Esta consulta está temporariamente indisponível: nenhuma cobrança foi feita. A Tabela FIPE continua disponível gratuitamente.",
          unavailable: true,
        },
        { status: 503 }
      );
    }

    const user = await getSessionUser();
    if (!user) return NextResponse.json({error:"Entre na sua conta para receber o crédito antes de pagar."},{status:401});
    if (user.role === "ADMIN") {
      return NextResponse.json({ error: "Acesso gratuito de administrador. Consulte a placa em /dashboard." }, { status: 403 });
    }
    const geo = extractGeoAndClient(req);

    // Loga início de checkout no funil de conversão do /dashboard
    if (parsed.data.visitorId || user) {
      await store.trackAnalyticsEvent({
        visitorId: parsed.data.visitorId || `usr_${user?.id}`,
        userId: user?.id || null,
        userEmail: user?.email || parsed.data.email || null,
        userName: user?.name || null,
        eventType: "CHECKOUT_START",
        label: `Iniciou checkout ${parsed.data.productCode}`,
        target: parsed.data.productCode,
        path: "/planos",
        plate: parsed.data.plate || null,
        city: geo.city,
        region: geo.region,
        country: geo.country,
        referrer: parsed.data.utmSource || "Direto",
        utmSource: parsed.data.utmSource || null,
        deviceType: geo.deviceType,
        browser: geo.browser,
        planStatus: user?.planTier || "FREE",
      });
    }

    const result = await createStripeCheckoutForProduct({
      productCode: parsed.data.productCode,
      plate: parsed.data.plate,
      userId: user?.id || null,
      customerEmail: user.email,
      visitorId: parsed.data.visitorId || null,
      city: geo.city,
      utmSource: parsed.data.utmSource || null,
      affiliateCode: parsed.data.affiliateCode || null,
      couponCode: parsed.data.couponCode || null,
      orderBump: parsed.data.orderBump || false,
      requestUrl: req.url,
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro ao iniciar checkout Stripe.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
