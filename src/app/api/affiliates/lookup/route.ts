import { getSessionUser } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";
import { BUILT_IN_PROMO_COUPONS, DEFAULT_AFFILIATE_CONFIG, normalizeAffiliateCode } from "@/lib/affiliates";
import { getStripeClient } from "@/lib/stripe";
import { store } from "@/lib/store";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawCode = searchParams.get("code") || "";
  const rawEmail = searchParams.get("email") || "";
  const trackClick = searchParams.get("trackClick") === "1";
  const portalMode = searchParams.get("portal") === "1";

  const cleanCode = normalizeAffiliateCode(rawCode);

  if (trackClick && cleanCode) {
    await store.incrementAffiliateClick(cleanCode);
  }

  // Modo validação rápida de cupom no checkout (/planos)
  if (!portalMode && cleanCode) {
    const aff = await store.getAffiliateByCode(cleanCode);
    if (aff && aff.status === "ACTIVE") {
      return NextResponse.json({
        valid: true,
        type: "AFFILIATE",
        code: aff.code,
        discountPct: aff.buyerDiscountPct,
        label: `Cupom de parceiro ${aff.code} (-${aff.buyerDiscountPct}% OFF)`,
      });
    }
    const builtIn = BUILT_IN_PROMO_COUPONS[cleanCode];
    if (builtIn) {
      return NextResponse.json({
        valid: true,
        type: "PROMO",
        code: cleanCode,
        discountPct: builtIn.discountPct,
        label: builtIn.label,
      });
    }
    return NextResponse.json({ valid: false, error: "Cupom não encontrado." }, { status: 404 });
  }

  // Modo Painel do Afiliado (/afiliados): busca por código ou e-mail
  const affiliate = rawEmail
    ? await store.getAffiliateByEmail(rawEmail)
    : cleanCode
      ? await store.getAffiliateByCode(cleanCode)
      : null;

  const user=await getSessionUser();
  if (!user || user.email.toLowerCase()!==affiliate?.email.toLowerCase())return NextResponse.json({error:"Entre em Minha conta com o e-mail cadastrado para ver o painel de afiliado."},{status:403});
  if (!affiliate) {
    return NextResponse.json({ error: "Afiliado não encontrado." }, { status: 404 });
  }

  // Sincroniza status do Stripe Connect se ele acabou de voltar do onboarding
  if (affiliate.stripeConnectAccountId && !affiliate.stripeConnectOnboarded) {
    const stripe = getStripeClient();
    if (stripe) {
      try {
        const acc = await stripe.accounts.retrieve(affiliate.stripeConnectAccountId);
        if (acc.details_submitted || acc.payouts_enabled) {
          await store.updateAffiliate(affiliate.id, {
            stripeConnectOnboarded: true,
            payoutMode: "STRIPE_CONNECT",
          });
          affiliate.stripeConnectOnboarded = true;
          affiliate.payoutMode = "STRIPE_CONNECT";
        }
      } catch {
        // Ignora caso conta ainda não finalizou onboarding
      }
    }
  }

  const settings = await store.getSettings();
  const affConfig = settings.affiliateConfig || DEFAULT_AFFILIATE_CONFIG;
  const rawCommissions = await store.listAffiliateCommissions(affiliate.id);

  // REGRA PSICOLÓGICA: nunca expõe realReleaseAt ao afiliado — exibe APENAS displayedPayoutAt (+2 dias de folga)
  // Assim quando o valor cai na data real, ele recebe 2 dias ANTES do previsto e fica encantado!
  const commissions = rawCommissions.map((c) => ({
    id: c.id,
    orderId: c.orderId,
    productName: c.productName,
    saleAmountBrl: c.saleAmountBrl,
    commissionPct: c.commissionPct,
    commissionBrl: c.commissionBrl,
    paymentMethod: c.paymentMethod,
    payoutMode: c.payoutMode,
    expectedDepositAt: c.displayedPayoutAt,
    status:
      c.status === "PAID_EARLY"
        ? "PAID_EARLY"
        : c.status === "PAID"
          ? "PAID"
          : c.status === "REFUNDED"
            ? "REFUNDED"
            : "SCHEDULED",
    paidAt: c.paidAt,
    createdAt: c.createdAt,
  }));

  const pendingBrl = Number(
    commissions
      .filter((c) => c.status === "SCHEDULED")
      .reduce((acc, c) => acc + c.commissionBrl, 0)
      .toFixed(2)
  );

  return NextResponse.json({
    affiliate: {
      id: affiliate.id,
      code: affiliate.code,
      name: affiliate.name,
      email: affiliate.email,
      whatsapp: affiliate.whatsapp,
      pixHolderName: affiliate.pixHolderName || affiliate.name,
      bankName: affiliate.bankName || "Não informado",
      pixKey: affiliate.pixKey,
      pixKeyType: affiliate.pixKeyType,
      commissionPct: affiliate.commissionPct,
      buyerDiscountPct: affiliate.buyerDiscountPct,
      payoutMode: affiliate.payoutMode,
      stripeConnectAccountId: affiliate.stripeConnectAccountId,
      stripeConnectOnboarded: affiliate.stripeConnectOnboarded,
      clicksCount: affiliate.clicksCount,
      salesCount: affiliate.salesCount,
      totalRevenueGeneratedBrl: affiliate.totalRevenueGeneratedBrl,
      totalEarnedBrl: affiliate.totalEarnedBrl,
      totalPaidOutBrl: affiliate.totalPaidOutBrl,
      pendingBrl,
      status: affiliate.status,
      createdAt: affiliate.createdAt,
    },
    payoutDisplayDays: {
      pix: affConfig.pixRealHoldDays + affConfig.displayBufferDays,
      card: affConfig.cardRealHoldDays + affConfig.displayBufferDays,
    },
    commissions,
  });
}
