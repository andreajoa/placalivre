import type Stripe from "stripe";
import { commercial } from "./commerce";
import { produto,servicos } from "@/data/servicos";
import {getStripeClient} from "./stripe";
import {COMPLETE_COST,hasPlateBalance} from "./providers/bureaus";

export async function readiness(){
 const stripe=getStripeClient();
 const off={revendas:false,analise:false,api:false};
 if(!stripe||!process.env.STRIPE_WEBHOOK_SECRET?.trim())return off;
 try {
  const hooks=await stripe.webhookEndpoints.list({limit:100});
  const matches=hooks.data.filter(h=>h.status==="enabled" && ["https://placalivre.click/api/checkout/webhook","https://placalivre.nexaclouds.online/api/checkout/webhook"].includes(h.url));
  const subscribed=(...types:string[])=>matches.some(h=>types.every(type=>h.enabled_events.some(e=>e==="*"||e===type)));
  const checkout=["checkout.session.completed","checkout.session.async_payment_succeeded"];
  const ready=subscribed(...checkout);
  return {api:ready,analise:ready&&!!process.env.CLOUDFLARE_ACCOUNT_ID&&!!process.env.CLOUDFLARE_API_TOKEN,
   revendas:ready&&subscribed(...checkout,"invoice.paid","invoice.payment_failed","customer.subscription.deleted","customer.subscription.updated")&&await hasPlateBalance(COMPLETE_COST * servicos.revendas.unidades)};
 }catch{return off}
}
let cached: { until: number; value: ReturnType<typeof readiness> } | undefined;
export function storefrontReadiness() {
 if (!cached || cached.until < Date.now()) cached = {until: Date.now()+30000, value:readiness()};
 return cached.value;
}
// A assinatura usa a fatura inicial e cada renovação como identificadores únicos.
export async function fulfillService(event:Stripe.Event){
 if(event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded"){
  const session=event.data.object;
  const {plService,plUser}=session.metadata||{};
  if(!produto(plService)||!plUser)return false;
  if(plService==="revendas"||session.payment_status!=="paid")return true;
  const item=servicos[plService];
  if(session.mode!=="payment"||session.currency!=="brl"||session.amount_total!==item.preco)throw Error("Valor divergente");
  await commercial("grant",{id:session.id,user:plUser,product:plService,units:item.unidades,amount:item.preco});
  return true;
 }
 if(event.type==="invoice.paid"){
  const inv=event.data.object;
  const details=inv.parent?.subscription_details || (inv as {subscription_details?:{metadata?:Stripe.Metadata}}).subscription_details;
  const {plUser,plService}=details?.metadata||{};
  if(plService!=="revendas"||!plUser)return false;
  const sub=inv.parent?.subscription_details?.subscription || (inv as {subscription?:string}).subscription;
  const line=inv.lines.data.find(l=>l.amount===servicos.revendas.preco);
  if(!inv.id||!sub||inv.currency!=="brl"||inv.amount_paid!==servicos.revendas.preco||!line?.period.end)throw Error("Fatura divergente");
  await commercial("grant",{id:inv.id,user:plUser,product:plService,units:servicos.revendas.unidades,amount:inv.amount_paid,
   subscription:typeof sub==="string"?sub:sub.id,expires:line.period.end*1000});
  return true;
 }
 return false;
}
