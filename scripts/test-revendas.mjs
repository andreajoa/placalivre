import assert from "node:assert/strict";
import {ensureEvents,activateRevendas} from "../cloudflare/revendas.js";
const url="https://placalivre.click/api/checkout/webhook";
const env={STRIPE_SECRET_KEY:"stub",STRIPE_WEBHOOK_SECRET:"stub",API_PLACAS_TOKEN:"stub"};
const existing=["checkout.session.completed","checkout.session.async_payment_succeeded","charge.refunded"];
const h={url,id:"we_test",status:"enabled",livemode:true,enabled_events:existing};
let changes=0,hooks=[h],saved;
env.STATE_KV={get:async()=>saved,put:async(k,v)=>{saved=v}};
globalThis.fetch=async(u,init)=>{
 if(u.endsWith("/saldo"))return Response.json({saldo_centavos:1000,preco_consulta_centavos:3});
 if(u.includes("/logs?"))return Response.json({logs:[{produto:"vehicle_full",valor_centavos:20,private:"secret"}]});
 if(init.method!=="POST")return Response.json({data:hooks});
 assert.equal(u,"https://api.stripe.com/v1/webhook_endpoints/we_test");
 const events=init.body.getAll("enabled_events[]");
 assert.equal(events.length,7);
 assert(existing.every(e=>events.includes(e)));
 changes++;
 return Response.json({...h,enabled_events:events});
};
for (const list of [[],[h,h],[{...h,url:"https://other.example"}],[{...h,livemode:false}],[{...h,status:"disabled"}],[{...h,enabled_events:["*"]}]]){
 hooks=list;await ensureEvents(env);
}
assert.equal(changes,0);
hooks=[h];await activateRevendas(env);await activateRevendas(env);
assert.equal(changes,1);
assert(!saved.includes("secret")&&!saved.includes("stub"));
assert.equal(JSON.parse(saved).plates.costs.vehicle_full["20"],1);
console.log("OK webhook, saldo e credenciais protegidas");
