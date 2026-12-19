import {activateRevendas} from "./revendas.mjs";

async function checkpoint(report) {
 const r=await fetch("https://placalivre.click/_internal/commerce", {
   method:"POST",redirect:"error",signal:AbortSignal.timeout(9000),
   headers:{"content-type":"application/json","x-internal-secret":process.env.INTERNAL_STATE_SECRET},
   body:JSON.stringify({action:"revendas-check-v21",report})
 });
 if(!r.ok)throw Error("checkpoint");
 return (await r.json()).done;
}
if(process.env.INTERNAL_STATE_SECRET){
 await activateRevendas({
   API_PLACAS_TOKEN:process.env.API_PLACAS_TOKEN,
   STRIPE_SECRET_KEY:process.env.STRIPE_SECRET_KEY,
   STRIPE_WEBHOOK_SECRET:process.env.STRIPE_WEBHOOK_SECRET,
   STATE_KV:{get:()=>checkpoint(),put:(_,data)=>checkpoint(data)}
 }).catch(()=>console.error("Não foi possível conferir as integrações de Revendas."));
}
