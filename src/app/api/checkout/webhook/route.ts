import {grant} from "@/lib/deliveries";
import {catalog,cost} from "@/lib/providers/credpro";
import {calculateStripeFee} from "@/data/plans-pricing";
import {fulfillService} from "@/lib/paid-services";
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { calculateCommissionPayoutSchedule } from "@/lib/affiliates";
import { fulfillPaidOrder, getStripeClient } from "@/lib/stripe";
import { store } from "@/lib/store";

export async function POST(req: NextRequest) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhook não configurado." }, { status: 400 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature");
  if (!sig) {
    return NextResponse.json({ error: "Assinatura ausente." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 400 });
  }

  try {
    if(await fulfillService(event))return NextResponse.json({received:true});
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status === "paid") {
        let actualFee:number|undefined;
        let paymentMethod:"pix"|"card"=session.payment_method_types?.length===1&&session.payment_method_types[0]==="pix"?"pix":"card";
        const pi=typeof session.payment_intent==="string"?session.payment_intent:session.payment_intent?.id;
        if(pi){
          try{
          const intent=await stripe.paymentIntents.retrieve(pi,{expand:["latest_charge.balance_transaction"]});
          const charge=intent.latest_charge;
          if(charge && typeof charge!=="string" && charge.payment_method_details?.type==="pix")paymentMethod="pix";
          if(charge && typeof charge!=="string" && typeof charge.balance_transaction==="object" && charge.balance_transaction?.currency==="brl")actualFee=charge.balance_transaction.fee/100;
          }catch{console.warn("Tarifa em conciliação. Prosseguindo com a entrega paga.")}
        }
        await fulfillPaidOrder({
          orderId: session.metadata?.orderId,
          stripeSessionId: session.id,
          stripeEventId: event.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string" ? session.payment_intent : undefined,
          stripeSubscriptionId:
            typeof session.subscription === "string" ? session.subscription : undefined,
          stripeCustomerId: typeof session.customer === "string" ? session.customer : undefined,
          customerEmail: session.customer_details?.email || session.customer_email || undefined,
          paymentMethod,actualFee,
        });
      }
    }

    if (event.type === "invoice.paid") {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId = typeof invoice.customer === "string" ? invoice.customer : undefined;
      if (customerId && invoice.billing_reason === "subscription_cycle") {
        const users = await store.listUsers();
        const subscriber = users.find((u) => u.stripeCustomerId === customerId);
        if (subscriber) {
          const settings = await store.getSettings();
          const plan = settings.plans.find((p) => p.code === subscriber.planTier);
          if (plan) {
            if(!invoice.id)throw Error("Fatura sem identificador");
            const renewalPct=Number(invoice.parent?.subscription_details?.metadata?.commissionPct??0);
            await grant(invoice.id,subscriber.id,plan,null,{received:invoice.amount_paid,commission:Number.isFinite(renewalPct)?Math.round(invoice.amount_paid*renewalPct/100):0});
            if(await store.findOrderByStripeEventOrSession(event.id,undefined))return NextResponse.json({received:true});
            await store.updateUser(subscriber.id,{subscriptionStatus:"ACTIVE"});
            const renewalCost=await catalog().then(c=>cost(plan,"COMPLETE",c)/100).catch(()=>-1);
            const fee=calculateStripeFee(invoice.amount_paid/100,"card");
            const renewalOrder = await store.createOrder({
              userId: subscriber.id,
              customerEmail: subscriber.email,
              productCode: plan.code,
              productName: `${plan.name} (Renovação)`,
              billingType: "SUBSCRIPTION",
              amountBrl: (invoice.amount_paid || 0) / 100,
              estimatedCostBrl: renewalCost,
              stripeFeeBrl: fee,
              netProfitBrl: renewalCost<0?0:Number(
                ((invoice.amount_paid || 0) / 100 - renewalCost - fee).toFixed(2)
              ),
              status: "FULFILLED",
              stripeEventId: event.id,
              paymentMethod: "card",
            });

            // Comissão recorrente para o afiliado original da assinatura
            const invAny = invoice as unknown as {
              parent?: { subscription_details?: { metadata?: Record<string, string> | null } };
              subscription_details?: { metadata?: Record<string, string> | null };
              metadata?: Record<string, string> | null;
            };
            const subMeta =
              invAny.parent?.subscription_details?.metadata ||
              invAny.subscription_details?.metadata ||
              invAny.metadata ||
              null;
            const affCode = subMeta?.affiliateCode;
            if (affCode) {
              const aff = await store.getAffiliateByCode(affCode);
              if (aff && aff.status === "ACTIVE") {
                const saleAmt = (invoice.amount_paid || 0) / 100;
                const commBrl = Number(((saleAmt * aff.commissionPct) / 100).toFixed(2));
                const schedule = calculateCommissionPayoutSchedule({
                  paymentMethod: "card",
                  config: settings.affiliateConfig,
                });
                await store.updateOrder(renewalOrder.id,{affiliateCommissionBrl:commBrl});
                await store.createAffiliateCommission({
                  affiliateId: aff.id,
                  affiliateCode: aff.code,
                  orderId: renewalOrder.id,
                  productName: `${plan.name} (Renovação Recorrente)`,
                  saleAmountBrl: saleAmt,
                  commissionPct: aff.commissionPct,
                  commissionBrl: commBrl,
                  paymentMethod: "card",
                  payoutMode:
                    aff.payoutMode === "STRIPE_CONNECT" && aff.stripeConnectOnboarded
                      ? "STRIPE_CONNECT"
                      : "PIX_SCHEDULED",
                  stripeTransferId:
                    aff.payoutMode === "STRIPE_CONNECT" && aff.stripeConnectOnboarded
                      ? "stripe_connect_auto_split"
                      : null,
                  realReleaseAt: schedule.realReleaseAt,
                  displayedPayoutAt: schedule.displayedPayoutAt,
                  status: "PENDING_CLEARANCE",
                  paidAt: null,
                });
              }
            }
          }
        }
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const users = await store.listUsers();
      const subscriber = users.find((u) => u.stripeSubscriptionId === sub.id);
      if (subscriber) {
        await store.updateUser(subscriber.id, {
          subscriptionStatus: "CANCELED",
          planTier: "FREE",
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Erro processando webhook Stripe:", err);
    return NextResponse.json({ error: "Webhook handler error" }, { status: 500 });
  }
}
