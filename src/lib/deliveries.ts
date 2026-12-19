import {randomUUID} from "node:crypto";
import type {BasicVehicleData,ReportTier} from "./providers/types";
import {tierForProduct,isDemoSource,VehicleNotFoundError} from "./providers/paid-readiness";
import {COMPLETE_COST,fetchBasicPlateFromBureau,hasPlateBalance} from "./providers/bureaus";
import {runVehicleConsultation} from "./providers/orchestrator";
import {catalog,price,start,poll,cents,InsufficientFunds,readResults,itemsFor} from "./providers/credpro";
import {placaEstrita} from "./providers/placadata";
import {store} from "./store";
import type {ProductPlanSpec} from "@/data/plans-pricing";

type Job={id:string;customer:string;plate:string;tier:ReportTier;created:number;state:string;
  basic:string|null;basic_cost:number|null;provider_cost:number|null;search_id:number|null;notice:number;emailed:number;report:string|null; issue:string|null};
type Account={jobs:Pick<Job,"id"|"plate"|"tier"|"report"|"created">[];tickets:{tier:ReportTier;n:number}[]};
export async function queue<T>(action:string,body:Record<string,unknown>={}):Promise<T>{
 const secret=process.env.INTERNAL_STATE_SECRET;
 if(!secret)throw Error("Fila não configurada");
 const res=await fetch("https://placalivre.click/_internal/entregas",{method:"POST",cache:"no-store",redirect:"error",
  headers:{"x-internal-secret":secret,"Content-Type":"application/json"},body:JSON.stringify({...body,action}),signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error("Fila indisponível");
 return res.json();
}
export function tickets(plan:ProductPlanSpec){
 const t=tierForProduct(plan.code);
 if(!t)throw Error("Produto inválido");
 return t==="COMPLETE"?[...Array<ReportTier>(plan.includedCompleteQueries).fill("COMPLETE"),...Array<ReportTier>(plan.includedEssentialQueries).fill("ESSENTIAL")]:[t];
}
export const account=(user:string)=>queue<Account>("account",{user});
export const grant=(id:string,user:string,plan:ProductPlanSpec,plate?:string|null,sale?:{received:number;fee?:number;commission:number})=>queue("grant",{id,user,sale:sale?{...sale,product:plan.code}:undefined,tiers:tickets(plan),plate:placaEstrita(plate)});
export type Margins={rows:{product:string;sales:number;received:number;fee:number|null;commission:number;registered:number;unused:number;pending:number}[]};
export const alerts=()=>queue<{rows:{state:string;n:number;oldest:number}[]}>("alerts");
export const reserve=(user:string,tier:ReportTier,plate:string,id:string)=>queue<{id?:string}>("reserve",{user,tier,plate,id});

export async function processJob(id:string){
 const lease=randomUUID();
 const {job:j}=await queue<{job:Job|null}>("lock",{id,lease});
 if(!j)return;
 async function save(patch:Partial<Job>,release=false,delay=15000){
  await queue("save",{id,lease,patch,release,delay});
  Object.assign(j!,patch);
 }
 const email=async(ready:boolean)=>{
   const owner=await store.getUserById(j.customer);
   if(!owner?.email)throw Error("E-mail ausente");
   await queue("mail",{ready,to:owner.email});
 };
 // A confirmação e a entrega são independentes. Uma falha de e-mail nunca refaz a consulta.
 if(!j.report && !j.notice && Date.now()-j.created>=7*60000){
   try{await email(false);await save({notice:1})}catch{await save({issue:"email"})}
 }
 if(j.state==="revisao"||j.state==="enviando"||j.state==="cadastro_em_curso"){
   await save({state:"revisao"},true,j.notice?3600000:45000);return;
 }
 if(!j.report){
  let basic:BasicVehicleData;
  if(!j.basic){
   if(!await hasPlateBalance(COMPLETE_COST)){await save({state:"saldo_placas"},true);return}
   await save({state:"cadastro_em_curso"});
   try{
    const result=await fetchBasicPlateFromBureau(j.plate,true);
    if(result.isDemo||isDemoSource(result.data.source)||result.data.plate!==j.plate)throw Error("Cadastro inválido");
    basic=result.data;
    await save({state:"cadastro",basic:JSON.stringify(basic),basic_cost:cents(result.costBrl)});
   }catch(err){
    const saldo=!(err instanceof VehicleNotFoundError)&&!await hasPlateBalance(COMPLETE_COST);
    await save({state:saldo?"saldo_placas":"revisao"},true);return;
   }
  }else basic=JSON.parse(j.basic);
  let layers:ReturnType<typeof readResults>={medium:undefined,short:undefined};
  if(itemsFor(j.tier).length){
   if(!j.search_id){
    let quoted:number;
    try{quoted=price(j.tier,await catalog())}catch{await save({state:"aguardando_catalogo"},true,45000);return}
    await save({state:"enviando"});
    try{
     const d=await start(j.plate,j.tier);
     await save({state:"processando",search_id:d.pesquisa_id,provider_cost:cents(d.valor_cobrado),issue:cents(d.valor_cobrado)!==quoted?"preco":null},true,4000);return;
    }catch(err){
     // Só uma recusa explícita por saldo autoriza repetir uma criação.
     await save({state:err instanceof InsufficientFunds?"saldo_credpro":"revisao"},true);return;
    }
   }
   let d:Awaited<ReturnType<typeof poll>>;
   try{d=await poll(j.search_id,j.plate)}catch{await save({state:"aguardando_resultado"},true,45000);return}
   if(d.status==="processando"){await save({state:"processando"},true);return}
   await save({provider_cost:cents(d.valor_cobrado)});
   try{layers=readResults(j.plate,j.tier,d.resultados)}
   catch{await save({state:"revisao",issue:"dados"},true);return}
  }
  const report=await runVehicleConsultation({userId:j.customer,plate:j.plate,tier:j.tier,
   delivery:{...layers,basic,basicCost:(j.basic_cost??0)/100,providerCost:(j.provider_cost??0)/100}});
  await save({state:"pronto",report:report.id,basic:null});
 }
 if(!j.emailed){
  try{await email(true)}catch{await save({state:"email_pendente",issue:"email"},true,60000);return}
  await save({emailed:1,state:"entregue"},true);
 }
}
