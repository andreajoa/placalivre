import {catalog,cost} from "./providers/credpro";
import {configuredSources,tierForProduct} from "./providers/paid-readiness";
import {grant} from "./deliveries";
import {COMPLETE_COST} from "./providers/bureaus";
import Stripe from "stripe";
import { calculateStripeFee, getPlanByCode, type ProductPlanSpec } from "@/data/plans-pricing";
import {
  BUILT_IN_PROMO_COUPONS,
  calculateCommissionPayoutSchedule,
  computeAffiliateSplit,
  normalizeAffiliateCode,
} from "./affiliates";
import { store } from "./store";

export function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

export function getBaseUrl(requestUrl?: string): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (requestUrl) {
    try {
      const u = new URL(requestUrl);
      return `${u.protocol}//${u.host}`;
    } catch {
      // Ignore
    }
  }
  return "https://placalivre.click";
}

export const ORDER_BUMP_EXTRA_QUERY_BRL = 34.9;

export async function createStripeCheckoutForProduct(input: {
  productCode: string;
  plate?: string;
  userId?: string | null;
  customerEmail?: string | null;
  visitorId?: string | null;
  city?: string | null;
  utmSource?: string | null;
  affiliateCode?: string | null;
  couponCode?: string | null;
  orderBump?: boolean;
  requestUrl?: string;
}): Promise<{
  mode: "STRIPE" | "DEMO_INSTANT";
  checkoutUrl: string;
  orderId: string;
  plan: ProductPlanSpec;
  finalPriceBrl: number;
  discountBrl: number;
  affiliateCode?: string | null;
}> {
  const stripe=getStripeClient();
  if(!stripe||!process.env.STRIPE_WEBHOOK_SECRET?.trim())throw new Error("Pagamento indisponível no momento.");
  const settings = await store.getSettings();
  const plan = getPlanByCode(input.productCode, settings.plans);
  if (!plan || plan.priceBrl <= 0) {
    throw new Error("Plano ou produto inválido para cobrança.");
  }

  const baseUrl = getBaseUrl(input.requestUrl);
  const isSub = plan.billingType === "SUBSCRIPTION";
  const applyOrderBump = Boolean(input.orderBump && !isSub);
  const orderBumpBrl = applyOrderBump ? ORDER_BUMP_EXTRA_QUERY_BRL : 0;

  // Resolve afiliado (?ref= ou cupom digitado) ou cupom promocional nativo (ex.: VOLTA10)
  const rawCode = normalizeAffiliateCode(input.couponCode || input.affiliateCode || "");
  const affiliate = rawCode ? await store.getAffiliateByCode(rawCode) : null;
  const activeAffiliate = affiliate && affiliate.status === "ACTIVE" ? affiliate : null;
  const builtInCoupon = !activeAffiliate && rawCode ? BUILT_IN_PROMO_COUPONS[rawCode] : null;

  const buyerDiscountPct = activeAffiliate
    ? activeAffiliate.buyerDiscountPct
    : builtInCoupon
      ? builtInCoupon.discountPct
      : 0;
  const commissionPct = activeAffiliate ? activeAffiliate.commissionPct : 0;

  const split = computeAffiliateSplit({
    basePriceBrl: plan.priceBrl,
    buyerDiscountPct,
    commissionPct,
    orderBumpBrl,
  });

  const tier=tierForProduct(plan.code)!;
  let estimated=plan.bureauCostExpectedBrl;
  if(tier==="BIN_ONLY")estimated=COMPLETE_COST;
  else if(configuredSources().credPro){
    try{estimated=cost(plan,tier,await catalog())/100}
    catch{estimated=-1} // Ausência de cotação não significa custo zero.
  }
  const estFee = calculateStripeFee(split.finalPriceBrl, isSub ? "card" : "pix");
  const estNet = Number(
    (split.finalPriceBrl - estimated - estFee - split.commissionBrl).toFixed(2)
  );

  const order = await store.createOrder({
    userId: input.userId || null,
    visitorId: input.visitorId || null,
    customerEmail: input.customerEmail || null,
    productCode: plan.code,
    productName: applyOrderBump ? `${plan.name} + 1 Consulta Extra` : plan.name,
    billingType: plan.billingType,
    plate: input.plate || null,
    amountBrl: split.finalPriceBrl,
    estimatedCostBrl: estimated,
    stripeFeeBrl: estFee,
    netProfitBrl: estimated<0?0:estNet,
    status: "PENDING",
    city: input.city || null,
    utmSource: input.utmSource || (activeAffiliate ? `ref:${activeAffiliate.code}` : null),
    affiliateCode: activeAffiliate?.code || null,
    affiliateCommissionBrl: activeAffiliate ? split.commissionBrl : 0,
    couponCode: rawCode || null,
    orderBump: applyOrderBump,
  });

  const unitAmountCents = Math.round(split.finalPriceBrl * 100);
  const commissionCents = Math.round(split.commissionBrl * 100);
  const metadata: Record<string, string> = {
    orderId: order.id,
    productCode: plan.code,
    billingType: plan.billingType,
    plate: input.plate || "",
    userId: input.userId || "",
    visitorId: input.visitorId || "",
    city: input.city || "Desconhecida",
    utmSource: input.utmSource || "",
    affiliateCode: activeAffiliate?.code || "",
    affiliateId: activeAffiliate?.id || "",
    commissionPct: activeAffiliate ? String(activeAffiliate.commissionPct) : "0",
    orderBump: applyOrderBump ? "true" : "false",
  };

  const successUrl = input.plate
    ? `${baseUrl}/consultar?placa=${encodeURIComponent(input.plate)}&checkout=success&orderId=${order.id}`
    : `${baseUrl}/minha-conta?checkout=success&orderId=${order.id}`;
  const cancelUrl = `${baseUrl}/planos?checkout=cancel`;

  const pmcPix = process.env.STRIPE_PMC_PIX?.trim();
  const canUseStripeConnectSplit = Boolean(
    activeAffiliate &&
      activeAffiliate.payoutMode === "STRIPE_CONNECT" &&
      activeAffiliate.stripeConnectAccountId &&
      activeAffiliate.stripeConnectOnboarded &&
      commissionCents >= 100
  );

  const productLabel = `PlacaLivre · ${order.productName}${input.plate ? ` (${input.plate})` : ""}${
    split.discountBrl > 0 ? ` · Cupom ${rawCode} (-${buyerDiscountPct}%)` : ""
  }`;

  const baseSessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: isSub ? "subscription" : "payment",
    customer_email: input.customerEmail || undefined,
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    ...(isSub
      ? {
          ...(pmcPix ? { payment_method_configuration: pmcPix } : {}),
          subscription_data: { metadata },
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "brl",
                unit_amount: unitAmountCents,
                recurring: { interval: plan.interval === "year" ? "year" : "month" },
                product_data: {
                  name: productLabel,
                  description: plan.tagline,
                },
              },
            },
          ],
        }
      : {
          ...(pmcPix
            ? { payment_method_configuration: pmcPix }
            : {
                payment_method_types: ["card", "pix"] as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
              }),
          payment_method_options: {
            pix: {
              expires_after_seconds: 1800,
            },
          },
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "brl",
                unit_amount: unitAmountCents,
                product_data: {
                  name: productLabel,
                  description: plan.tagline,
                },
              },
            },
          ],
        }),
  };

  // Fallback seguro sem payment_method_options.pix caso a conta Stripe ainda esteja liberando Pix
  const safeCardFallbackParams: Stripe.Checkout.SessionCreateParams = {
    ...baseSessionParams,
    payment_method_options: undefined,
    ...(isSub
      ? {}
      : {
          payment_method_types: ["card"] as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
          payment_method_configuration: undefined,
        }),
  };

  // Quando o afiliado conectou conta Stripe Connect, fazemos split automático nativo na Stripe!
  const connectEnhancedParams: Stripe.Checkout.SessionCreateParams = canUseStripeConnectSplit
    ? isSub
      ? {
          ...baseSessionParams,
          subscription_data: {
            metadata,
            application_fee_percent: split.applicationFeePercent,
            transfer_data: {
              destination: activeAffiliate!.stripeConnectAccountId!,
            },
          },
        }
      : {
          ...baseSessionParams,
          payment_intent_data: {
            metadata,
            transfer_data: {
              destination: activeAffiliate!.stripeConnectAccountId!,
              amount: commissionCents,
            },
          },
        }
    : baseSessionParams;

  let session: Stripe.Checkout.Session;
  const createWithFallback = async (params: Stripe.Checkout.SessionCreateParams) => {
    try {
      return await stripe.checkout.sessions.create(params);
    } catch {
      try {
        return await stripe.checkout.sessions.create(baseSessionParams);
      } catch {
        return await stripe.checkout.sessions.create(safeCardFallbackParams);
      }
    }
  };

  if (isSub && process.env.STRIPE_PIX_AUTO_ENABLED === "true") {
    try {
      const pixMandateParams = {
        ...connectEnhancedParams,
        payment_method_options: {
          pix: {
            mandate_options: {
              amount: unitAmountCents,
              payment_schedule: plan.interval === "year" ? "yearly" : "monthly",
            },
          },
        },
      } as unknown as Stripe.Checkout.SessionCreateParams;
      session = await stripe.checkout.sessions.create(pixMandateParams);
    } catch {
      session = await createWithFallback(connectEnhancedParams);
    }
  } else {
    session = await createWithFallback(connectEnhancedParams);
  }
  await store.updateOrder(order.id, { stripeSessionId: session.id });

  return {
    mode: "STRIPE",
    checkoutUrl: session.url || successUrl,
    orderId: order.id,
    plan,
    finalPriceBrl: split.finalPriceBrl,
    discountBrl: split.discountBrl,
    affiliateCode: activeAffiliate?.code || null,
  };
}

export async function createStripeConnectOnboardingForAffiliate(
  affiliateId: string,
  baseUrl: string
): Promise<{ ok: boolean; url?: string; accountId?: string; message: string }> {
  const stripe = getStripeClient();
  if (!stripe) {
    return {
      ok: false,
      message: "Stripe ainda não configurada. Sua chave Pix já está ativa para recebimentos automáticos.",
    };
  }
  const affiliate = await store.getAffiliateById(affiliateId);
  if (!affiliate) {
    return { ok: false, message: "Afiliado não encontrado." };
  }

  try {
    let accountId = affiliate.stripeConnectAccountId;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        country: "BR",
        email: affiliate.email,
        capabilities: {
          transfers: { requested: true },
        },
        business_profile: {
          name: affiliate.name,
          product_description: "Afiliado PlacaLivre — Consultas Veiculares",
        },
        metadata: {
          affiliateId: affiliate.id,
          affiliateCode: affiliate.code,
          pixKey: affiliate.pixKey,
        },
      });
      accountId = account.id;
      await store.updateAffiliate(affiliate.id, {
        stripeConnectAccountId: accountId,
      });
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${baseUrl}/afiliados?code=${encodeURIComponent(affiliate.code)}&connect=refresh`,
      return_url: `${baseUrl}/afiliados?code=${encodeURIComponent(affiliate.code)}&connect=success`,
      type: "account_onboarding",
    });

    return {
      ok: true,
      url: link.url,
      accountId,
      message: "Link de conexão Stripe Connect gerado com sucesso.",
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Erro ao iniciar Stripe Connect.";
    return {
      ok: false,
      message: `Stripe Connect ainda precisa ser ativado 1x no painel Stripe NOVA (Connect → Começar). Enquanto isso, suas comissões já estão 100% garantidas via Chave Pix cadastrada! (${rawMsg})`,
    };
  }
}

export async function fulfillPaidOrder(input: {
  orderId?: string;
  stripeSessionId?: string;
  stripeEventId?: string;
  stripePaymentIntentId?: string;
  stripeSubscriptionId?: string;
  stripeCustomerId?: string;
  customerEmail?: string;
  actualFee?: number;
  paymentMethod?: "pix" | "card";
}) {
  // Idempotência: nunca processa o mesmo evento Stripe 2x
  if (input.stripeEventId) {
    const duplicate = await store.findOrderByStripeEventOrSession(input.stripeEventId, undefined);
    if (duplicate && duplicate.status === "FULFILLED") {
      return duplicate;
    }
  }

  let order = input.stripeSessionId
    ? await store.findOrderByStripeEventOrSession(undefined, input.stripeSessionId)
    : null;
  if (!order && input.orderId) {
    const all = await store.listOrders();
    order = all.find((o) => o.id === input.orderId) || null;
  }
  if (!order) return null;
  if (order.status === "FULFILLED") return order;

  const settings = await store.getSettings();
  const plan = getPlanByCode(order.productCode, settings.plans);
  const method = input.paymentMethod || (order.billingType === "SUBSCRIPTION" ? "card" : "pix");
  const fee = input.actualFee ?? calculateStripeFee(order.amountBrl, method);
  const affiliateComm = order.affiliateCommissionBrl || 0;
  const netProfit = Number((order.amountBrl - order.estimatedCostBrl - fee - affiliateComm).toFixed(2));

  if(plan && order.userId)await grant(order.id,order.userId,plan,order.plate,{
    received:Math.round(order.amountBrl*100),commission:Math.round(affiliateComm*100),
    fee:input.actualFee==null?undefined:Math.round(input.actualFee*100),
  });
  await store.updateOrder(order.id, {
    status: "FULFILLED",
    stripeEventId: input.stripeEventId || undefined,
    stripePaymentIntentId: input.stripePaymentIntentId || undefined,
    stripeSubscriptionId: input.stripeSubscriptionId || undefined,
    paymentMethod: method,
    stripeFeeBrl: fee,
    netProfitBrl: order.estimatedCostBrl<0?0:netProfit,
  });

  // Marca lead de carrinho abandonado como convertido
  await store.markLeadConverted(order.visitorId, input.customerEmail || order.customerEmail);

  // Lança comissão do afiliado com hold real (pós-compensação Stripe) + 2 dias de folga exibidos ao afiliado
  if (order.affiliateCode) {
    const affiliate = await store.getAffiliateByCode(order.affiliateCode);
    if (affiliate && affiliate.status === "ACTIVE") {
      const commBrl =
        order.affiliateCommissionBrl && order.affiliateCommissionBrl > 0
          ? order.affiliateCommissionBrl
          : Number(((order.amountBrl * affiliate.commissionPct) / 100).toFixed(2));
      const schedule = calculateCommissionPayoutSchedule({
        paymentMethod: method,
        config: settings.affiliateConfig,
      });
      const isDirectConnect = Boolean(
        affiliate.payoutMode === "STRIPE_CONNECT" &&
          affiliate.stripeConnectAccountId &&
          affiliate.stripeConnectOnboarded
      );
      await store.createAffiliateCommission({
        affiliateId: affiliate.id,
        affiliateCode: affiliate.code,
        orderId: order.id,
        productName: order.productName,
        saleAmountBrl: order.amountBrl,
        commissionPct: affiliate.commissionPct,
        commissionBrl: commBrl,
        paymentMethod: method,
        payoutMode: isDirectConnect ? "STRIPE_CONNECT" : "PIX_SCHEDULED",
        stripeTransferId: isDirectConnect ? "stripe_connect_auto_split" : null,
        realReleaseAt: schedule.realReleaseAt,
        displayedPayoutAt: schedule.displayedPayoutAt,
        status: "PENDING_CLEARANCE",
        paidAt: null,
      });
    }
  }

  // Credita o usuário e ativa assinatura se for recorrente (inclusive por e-mail se comprou sem logar)
  let targetUser = order.userId ? await store.getUserById(order.userId) : null;
  const effectiveEmail = (input.customerEmail || order.customerEmail || "").trim().toLowerCase();
  if (!targetUser && effectiveEmail) {
    targetUser = await store.getUserByEmail(effectiveEmail);
  }

  if (targetUser && plan) {
    const user = targetUser;
    if (user) {
      const nextEnds =
        plan.billingType === "SUBSCRIPTION"
          ? new Date(
              Date.now() + (plan.interval === "year" ? 365 : 30) * 24 * 60 * 60 * 1000
            ).toISOString()
          : user.subscriptionEndsAt;

      await store.updateUser(user.id, {
        planTier: plan.billingType === "SUBSCRIPTION" ? plan.code : user.planTier,
        subscriptionStatus: plan.billingType === "SUBSCRIPTION" ? "ACTIVE" : user.subscriptionStatus,
        stripeCustomerId: input.stripeCustomerId || user.stripeCustomerId,
        stripeSubscriptionId: input.stripeSubscriptionId || user.stripeSubscriptionId,
        subscriptionEndsAt: nextEnds,
        extraDiscountPct:
          plan.code === "SUB_LOJISTA_PRO"
            ? 36
            : plan.code === "SUB_GARAGEM_ANUAL"
              ? 34
              : plan.code === "SUB_CACADOR_MENSAL"
                ? 30
                : user.extraDiscountPct,
      });
    }
  }

  // Registra evento financeiro de conversão no Analytics do /dashboard
  if (order.visitorId || order.userId) {
    await store.trackAnalyticsEvent({
      visitorId: order.visitorId || `usr_${order.userId}`,
      userId: order.userId,
      userEmail: order.customerEmail,
      eventType: "PURCHASE_PAID",
      label: `Pagou ${order.productName} (R$ ${order.amountBrl.toFixed(2)})`,
      target: order.productCode,
      path: "/planos",
      plate: order.plate,
      city: order.city || "Desconhecida",
      region: "--",
      country: "BR",
      referrer: order.utmSource || "Direto",
      utmSource: order.utmSource,
      deviceType: "desktop",
      browser: "Stripe",
      planStatus: order.billingType === "SUBSCRIPTION" ? order.productCode : "AVULSO_PAGO",
      amountBrl: order.amountBrl,
      productName: order.productName,
    });
  }

  return order;
}
