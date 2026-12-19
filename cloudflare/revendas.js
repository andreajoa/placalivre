// Migração única de Revendas. Nenhum endpoint de administração exposto.
const events = ["invoice.paid","invoice.payment_failed","customer.subscription.deleted","customer.subscription.updated"];
const urls = ["https://placalivre.click/api/checkout/webhook","https://placalivre.nexaclouds.online/api/checkout/webhook"];
const key = "pl:revendas:v21";
async function query(url,token,init={}) {
  const response=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(9000),...init,
    headers:{Authorization:"Bearer "+token.trim(),Accept:"application/json",...init.headers}});
  if(!response.ok) throw new Error("http"+response.status);
  return response.json();
}
async function balance(env){
 const api="https://wdapi2.com.br/v3/";
 const status=await query(api+"saldo",env.API_PLACAS_TOKEN);
 const cents=status.saldo_centavos;
 if(!Number.isSafeInteger(cents)||cents<0)return {ok:false};
 const costs={};
 try {
  const history=await query(api+"logs?limite=100&status=sucesso",env.API_PLACAS_TOKEN);
  const entries=[history,history.logs,history.data,history.items,history.dados].find(Array.isArray)||[];
  for(const x of entries) {
    const kind=x.produto??x.product??x.product_code??x.codigo_produto;
    const fee=x.valor_centavos??x.custo_centavos??x.preco_centavos??x.amount_cents;
    if(!["vehicle_basic","vehicle_full"].includes(kind)||!Number.isSafeInteger(fee)||fee<0)continue;
    costs[kind]??={};
    costs[kind][fee]=(costs[kind][fee]||0)+1;
  }
 } catch { /* Histórico opcional. */ }
 return {ok:true,cents,reference:Number.isSafeInteger(status.preco_consulta_centavos)?status.preco_consulta_centavos:null,costs};
}
export async function ensureEvents(env){
 if(!env.STRIPE_WEBHOOK_SECRET||!env.STRIPE_SECRET_KEY)return {status:"unconfigured"};
 const url="https://api.stripe.com/v1/webhook_endpoints";
 const api=(suffix,init)=>query(url+suffix,env.STRIPE_SECRET_KEY,init);
 const list=await api("?limit=100");
 const items=list.data.filter(h=>h.status==="enabled"&&urls.includes(h.url)&&h.livemode===true);
 if(list.has_more||items.length!==1)return {status:"ambiguous",count:items.length};
 const h=items[0];
 if(!/^we_[a-zA-Z0-9]+$/.test(h.id))return {status:"invalid"};
 const all=h.enabled_events;
 if(all.includes("*"))return {status:"ready"};
 if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].every(e=>all.includes(e)))return {status:"missingCheckout"};
 const missing=events.filter(e=>!all.includes(e));
 if(!missing.length)return {status:"ready"};
 const fields=new URLSearchParams();
 for(const e of [...all,...missing])fields.append("enabled_events[]",e);
 const changed=await api("/"+h.id,{method:"POST",body:fields,headers:{"Idempotency-Key":"pl-revendas-v21-"+h.id,"Content-Type":"application/x-www-form-urlencoded"}});
 if(![...all,...missing].every(e=>changed.enabled_events.includes(e))||h.url!==changed.url)return {status:"unverified"};
 return {status:"updated",added:missing};
}
export async function activateRevendas(env){
 if(await env.STATE_KV.get(key))return;
 const safe=e=>({status:/^http\d{3}$/.test(e?.message)?e.message:(["TypeError","TimeoutError","AbortError","SyntaxError"].includes(e?.name)?e.name:"unavailable")});
 const [plates,stripe]=await Promise.all([balance(env).catch(safe),ensureEvents(env).catch(safe)]);
 await env.STATE_KV.put(key,JSON.stringify({plates,stripe,at:new Date().toISOString()}));
}
