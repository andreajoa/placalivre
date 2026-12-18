import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getBaseUrl, getStripeClient } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Faça login primeiro." }, { status: 401 });
  }

  const stripe = getStripeClient();
  if (!stripe || !user.stripeCustomerId) {
    return NextResponse.json(
      {
        error:
          "Portal de assinatura Stripe disponível assim que sua assinatura for processada com a chave Stripe ativa.",
      },
      { status: 400 }
    );
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${getBaseUrl(req.url)}/minha-conta`,
  });

  return NextResponse.json({ url: session.url });
}
