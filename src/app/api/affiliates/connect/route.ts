import { getSessionUser } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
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

    const user=await getSessionUser();
    const affiliate=await store.getAffiliateById(parsed.data.affiliateId);
    if(!user || !affiliate || affiliate.email.toLowerCase()!==user.email.toLowerCase())return NextResponse.json({error:"Entre com a conta vinculada ao cadastro."},{status:403});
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
