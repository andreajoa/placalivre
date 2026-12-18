import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createStripeConnectOnboardingForAffiliate, getBaseUrl } from "@/lib/stripe";

const connectSchema = z.object({
  affiliateId: z.string().min(4),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = connectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Afiliado inválido." }, { status: 400 });
    }

    const baseUrl = getBaseUrl(req.url);
    const result = await createStripeConnectOnboardingForAffiliate(parsed.data.affiliateId, baseUrl);
    if (!result.ok) {
      return NextResponse.json(result, { status: 200 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { ok: false, message: "Não foi possível gerar link do Stripe Connect agora." },
      { status: 500 }
    );
  }
}
