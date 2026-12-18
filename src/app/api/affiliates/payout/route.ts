import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getStripeClient } from "@/lib/stripe";
import { store } from "@/lib/store";

const payoutSchema = z.object({
  commissionId: z.string().min(4).optional(),
  affiliateId: z.string().min(4).optional(),
  payAllForAffiliate: z.boolean().optional(),
  triggerStripeTransfer: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = payoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados de pagamento inválidos." }, { status: 400 });
    }

    if (parsed.data.payAllForAffiliate && parsed.data.affiliateId) {
      const res = await store.markAllCommissionsPaidForAffiliate(parsed.data.affiliateId);
      return NextResponse.json({ ok: true, ...res });
    }

    if (!parsed.data.commissionId) {
      return NextResponse.json({ error: "Informe commissionId ou affiliateId." }, { status: 400 });
    }

    const commissions = await store.listAffiliateCommissions();
    const comm = commissions.find((c) => c.id === parsed.data.commissionId);
    if (!comm) {
      return NextResponse.json({ error: "Comissão não encontrada." }, { status: 404 });
    }

    let transferId: string | null = null;
    if (parsed.data.triggerStripeTransfer) {
      const affiliate = await store.getAffiliateById(comm.affiliateId);
      const stripe = getStripeClient();
      if (stripe && affiliate?.stripeConnectAccountId && affiliate.stripeConnectOnboarded) {
        const transfer = await stripe.transfers.create({
          amount: Math.round(comm.commissionBrl * 100),
          currency: "brl",
          destination: affiliate.stripeConnectAccountId,
          metadata: {
            commissionId: comm.id,
            affiliateCode: comm.affiliateCode,
            orderId: comm.orderId,
          },
        });
        transferId = transfer.id;
      }
    }

    const updated = await store.markCommissionPaid(comm.id, transferId);
    return NextResponse.json({ ok: true, commission: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao efetuar pagamento da comissão.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
