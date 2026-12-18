import Stripe from "stripe";
import { calculateStripeFee, getPlanByCode, type ProductPlanSpec } from "@/data/plans-pricing";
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
  return "https://placalivre.nexaclouds.online";
}

export async function createStripeCheckoutForProduct(input: {
  productCode: string;
  plate?: string;
  userId?: string | null;
  customerEmail?: string | null;
  visitorId?: string | null;
  city?: string | null;
  utmSource?: string | null;
  requestUrl?: string;
}): Promise<{
  mode: "STRIPE" | "DEMO_INSTANT";
  checkoutUrl: string;
  orderId: string;
  plan: ProductPlanSpec;
}> {
  const settings = await store.getSettings();
  const plan = getPlanByCode(input.productCode, settings.plans);
  if (!plan || plan.priceBrl <= 0) {
    throw new Error("Plano ou produto inválido para cobrança.");
  }

  const baseUrl = getBaseUrl(input.requestUrl);
  const isSub = plan.billingType === "SUBSCRIPTION";
  const estFee = calculateStripeFee(plan.priceBrl, isSub ? "card" : "pix");
  const estNet = Number((plan.priceBrl - plan.bureauCostExpectedBrl - estFee).toFixed(2));

  const order = await store.createOrder({
    userId: input.userId || null,
    visitorId: input.visitorId || null,
    customerEmail: input.customerEmail || null,
    productCode: plan.code,
    productName: plan.name,
    billingType: plan.billingType,
    plate: input.plate || null,
    amountBrl: plan.priceBrl,
    estimatedCostBrl: plan.bureauCostExpectedBrl,
    stripeFeeBrl: estFee,
    netProfitBrl: estNet,
    status: "PENDING",
    city: input.city || null,
    utmSource: input.utmSource || null,
  });

  const stripe = getStripeClient();
  if (!stripe) {
    // Modo pronto de teste antes de colar STRIPE_SECRET_KEY: permite testar o fluxo completo e já ver no /dashboard
    return {
      mode: "DEMO_INSTANT",
      checkoutUrl: `${baseUrl}/api/checkout/demo-complete?orderId=${order.id}${input.plate ? `&plate=${encodeURIComponent(input.plate)}` : ""}`,
      orderId: order.id,
      plan,
    };
  }

  const unitAmountCents = Math.round(plan.priceBrl * 100);
  const metadata: Record<string, string> = {
    orderId: order.id,
    productCode: plan.code,
    billingType: plan.billingType,
    plate: input.plate || "",
    userId: input.userId || "",
    visitorId: input.visitorId || "",
    city: input.city || "Desconhecida",
    utmSource: input.utmSource || "",
  };

  const successUrl = input.plate
    ? `${baseUrl}/consultar?placa=${encodeURIComponent(input.plate)}&checkout=success&orderId=${order.id}`
    : `${baseUrl}/minha-conta?checkout=success&orderId=${order.id}`;
  const cancelUrl = `${baseUrl}/planos?checkout=cancel`;

  const pmcPix = process.env.STRIPE_PMC_PIX?.trim();

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: isSub ? "subscription" : "payment",
    customer_email: input.customerEmail || undefined,
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    ...(isSub
      ? {
          // Usa Dynamic Payment Methods da Stripe: libera Cartão + Pix Automático (recorrência mensal autorizada) assim que Pix Automático estiver ativo na conta Stripe NOVA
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
                  name: `PlacaLivre · ${plan.name}`,
                  description: plan.tagline,
                },
              },
            },
          ],
        }
      : {
          ...(pmcPix ? { payment_method_configuration: pmcPix } : {}),
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "brl",
                unit_amount: unitAmountCents,
                product_data: {
                  name: `PlacaLivre · ${plan.name}${input.plate ? ` (${input.plate})` : ""}`,
                  description: plan.tagline,
                },
              },
            },
          ],
        }),
  };

  let session: Stripe.Checkout.Session;
  if (isSub && process.env.STRIPE_PIX_AUTO_ENABLED === "true") {
    try {
      const pixMandateParams = {
        ...sessionParams,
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
      session = await stripe.checkout.sessions.create(sessionParams);
    }
  } else {
    session = await stripe.checkout.sessions.create(sessionParams);
  }
  await store.updateOrder(order.id, { stripeSessionId: session.id });

  return {
    mode: "STRIPE",
    checkoutUrl: session.url || successUrl,
    orderId: order.id,
    plan,
  };
}

export async function fulfillPaidOrder(input: {
  orderId?: string;
  stripeSessionId?: string;
  stripeEventId?: string;
  stripePaymentIntentId?: string;
  stripeSubscriptionId?: string;
  stripeCustomerId?: string;
  customerEmail?: string;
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
  const fee = calculateStripeFee(order.amountBrl, method);
  const netProfit = Number((order.amountBrl - order.estimatedCostBrl - fee).toFixed(2));

  await store.updateOrder(order.id, {
    status: "FULFILLED",
    stripeEventId: input.stripeEventId || undefined,
    stripePaymentIntentId: input.stripePaymentIntentId || undefined,
    stripeSubscriptionId: input.stripeSubscriptionId || undefined,
    paymentMethod: method,
    stripeFeeBrl: fee,
    netProfitBrl: netProfit,
  });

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
        completeCredits: user.completeCredits + plan.includedCompleteQueries,
        essentialCredits: user.essentialCredits + plan.includedEssentialQueries,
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
