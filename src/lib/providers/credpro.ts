import { z } from "zod";
import type { ReportTier, MediumBureauData, ShortBureauData } from "./types";
import { semDebitosConsultados } from "./getbyte";
import { toMercosulPlate } from "../plate";
import { placaEstrita } from "./placadata";
import { COMPLETE_COST } from "./bureaus";
import type { ProductPlanSpec } from "@/data/plans-pricing";

const lists:Record<ReportTier,string[]> = {
  FREE_XRAY:[], BIN_ONLY:[], GRAVAME_ONLY:["gravame"],
  AUCTION_ONLY:["gravame","leilao","sinistro"],
  ESSENTIAL:["gravame","renajud","roubo_furto"],
  COMPLETE:["gravame","renajud","roubo_furto","leilao","sinistro","bin_estadual"],
  REFRESH_DYNAMIC:["renajud","roubo_furto"]
};
export const itemsFor = (tier:ReportTier)=>lists[tier];
export type Catalog=Record<string,number>; // centavos
const money=z.number().finite().nonnegative().refine(n=>Math.abs(Math.round(n*100)-n*100)<1e-6);
export function cents(n:number){return Math.round(money.parse(n)*100)}
export class InsufficientFunds extends Error {}
async function call(path:string,body?:object){
 const key=process.env.CREDPRO_API_KEY?.trim();
 if(!key?.startsWith("cpk_live_")) throw Error("Produção não configurada");
 const res=await fetch("https://cred-pro.com/v1/pesquisas"+path,{
   method:body?"POST":"GET", redirect:"error",cache:"no-store",signal:AbortSignal.timeout(18000),
   headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},
   body:body?JSON.stringify(body):undefined
 });
 if(body && res.status===402) throw new InsufficientFunds();
 if(!res.ok)throw Error("CredPro HTTP "+res.status);
 return z.object({sandbox:z.literal(false)}).passthrough().parse(await res.json());
}
export async function catalog():Promise<Catalog>{
 const d=await call("/itens");
 const items=z.array(z.object({codigo:z.string(),preco:money,placa_obrigatoria:z.boolean(),campos_extras:z.array(z.unknown())})).parse(d.itens);
 const result:Catalog={};
 for(const i of items)if(lists.COMPLETE.includes(i.codigo) && i.placa_obrigatoria && !i.campos_extras.length && i.preco>0){
  if(result[i.codigo]) throw Error("Catálogo duplicado");
  result[i.codigo]=cents(i.preco);
 }
 return result;
}
export function price(t:ReportTier,c:Catalog){
 const total=itemsFor(t).reduce((n,k)=>n+c[k],0);
 if(!Number.isSafeInteger(total))throw Error("Preço ausente");
 return total;
}
export function cost(plan:ProductPlanSpec,t:ReportTier,c:Catalog){
 const unit=(tier:ReportTier)=>price(tier,c)+cents(COMPLETE_COST);
 if(t!=="COMPLETE")return unit(t);
 return unit(t)*plan.includedCompleteQueries+unit("ESSENTIAL")*plan.includedEssentialQueries;
}
export async function start(plate:string,tier:ReportTier){
 if(placaEstrita(plate)!==plate || !itemsFor(tier).length)throw Error("Pedido inválido");
 const d=await call("",{placa:plate,itens:itemsFor(tier)});
 return z.object({placa:z.literal(plate),pesquisa_id:z.number().int().positive(),valor_cobrado:money}).parse(d);
}
export async function poll(id:number,plate:string){
 const d=await call("/"+z.number().int().positive().parse(id));
 return z.object({placa:z.literal(plate),pesquisa_id:z.literal(id),status:z.enum(["processando","concluido"]),
  valor_cobrado:money,resultados:z.unknown()}).parse(d);
}

type Obj=Record<string,unknown>;
const obj=(v:unknown)=>z.record(z.unknown()).parse(v);
const word=(v:unknown)=>z.string().trim().min(1).max(180).parse(v);
const optional=(v:unknown)=>v?word(v):undefined;
const ok=(v:unknown)=>{const o=obj(v);if(String(obj(o.STATUS_RETORNO).CODIGO)!=="1")throw Error("Fonte inconclusiva");return o};
const list=(v:unknown)=>z.array(z.record(z.unknown())).parse(v);
const count=(v:unknown)=>Number(z.string().regex(/^\d{1,7}$/).parse(String(v)));
const bit=(v:unknown)=>z.enum(["0","1"]).parse(String(v))==="1";
function rows(d:Obj,field="QUANTIDADE_OCORRENCIAS"){
 const n=count(d[field]),data=d.OCORRENCIAS===undefined&&n===0?[]:list(d.OCORRENCIAS);
 if(n!==data.length)throw Error("Registros incompletos");
 return data;
}
function amount(v:unknown){
 if(typeof v==="number")return cents(v);
 const text=word(v);
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d\d$/.test(text))throw Error("Valor inválido");
 return cents(Number(text.replace(/\./g,"").replace(",",".")));
}
function debt(v:unknown){
 const d=obj(v),pending=bit(d.EXISTE_PENDENCIA);
 if(!pending && (d.VALOR_PENDENCIA==null||d.VALOR_PENDENCIA===""))return 0;
 const n=amount(d.VALOR_PENDENCIA);
 if((n>0)!==pending)throw Error("Pendência divergente");
 return n;
}
const brl=(n:number)=>(n/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
function checkPlate(o:unknown,plate:string){
 if(!o||typeof o!=="object")return;
 for(const [k,v] of Object.entries(o)){
  if(k==="PLACA" && v && (!placaEstrita(v)||toMercosulPlate(String(v))!==toMercosulPlate(plate)))throw Error("Placa divergente");
  if((k==="demo"||k==="sandbox"||k==="simulado") && v)throw Error("Simulação");
  if(typeof v==="object")checkPlate(v,plate);
 }
}
export function readResults(plate:string,tier:ReportTier,results:unknown){
 const all=list(results),data:Record<string,Obj>={};
 for(const code of itemsFor(tier)){
  const matches=all.filter(x=>x.item===code);
  if(matches.length!==1||matches[0].erro!=null)throw Error("Item incompleto");
  const o=obj(matches[0].dados);
  checkPlate(o,plate);
  if(o.status!==undefined && o.status!=="sucesso")throw Error("Erro na fonte");
  data[code]=obj(obj(o.dados??o).VEICULAR);
 }
 const meta={source:"CREDPRO_REAL",validated:true,fetchedAt:new Date().toISOString()};
 let medium:MediumBureauData|undefined,short:ShortBureauData|undefined;
 if(data.gravame){
  const gs=list(ok(data.gravame.GRAVAME).OCORRENCIAS);
  const states=gs.map(x=>word(x.STATUS_GRAVAME).toUpperCase().replace(/^GRAVAME /,""));
  if(states.some(s=>!["ATIVO","BAIXADO"].includes(s)))throw Error("Gravame inconclusivo");
  const active=gs[states.indexOf("ATIVO")];
  medium={...meta,gravame:active?{status:"ATIVO",institution:optional(active.NOME_AGENTE),contractDate:optional(active.DATA_CONTRATO),plainNote:"Financiamento ativo na fonte."}:
    gs.length?{status:"BAIXADO",plainNote:"Baixa registrada. Confirme a quitação com a financeira."}:{status:"LIVRE",plainNote:"Sem gravame na consulta. Isso não comprova quitação."},
   auction:{hasAuction:null,riskScore:null,plainNote:"Leilão não consultado."},
   sinistro:{hasSinistro:null,plainNote:"Sinistro não consultado."},
   owners:{totalOwners:0,hasCompanyOwner:false,statesHistory:[],plainNote:"Proprietários não consultados."},
   kmHistory:[],kmTamperingAlert:false,recallsBureau:[]};
  if(data.leilao){
   const groups=rows(ok(data.leilao.LEILAO_CONJUGADO));
   const events=groups.flatMap(g=>rows(ok(g)));
   if(groups.length&&!events.length)throw Error("Leilão inconclusivo");
   const lot=events[0];
   medium.auction={hasAuction:!!lot,riskScore:null,date:optional(lot?.DATA_LEILAO),auctioneer:optional(lot?.LEILOEIRO),
    lotNumber:lot?.LOTE!=null?word(String(lot.LOTE)):undefined,condition:optional(lot?.CONDICAO_GERAL_VEICULO),
    plainNote:lot?"Passagem em leilão. O registro não comprova arremate ou pagamento.":"Sem passagem nas bases consultadas."};
   const claims=rows(ok(data.sinistro.INDICIO_SINISTRO_CONJUGADO)).map(ok).filter(x=>bit(x.EXISTE_OCORRENCIA));
   const desc=claims.map(x=>optional(x.DESCRICAO_OCORRENCIA)).filter(Boolean).join(", ");
   medium.sinistro={hasSinistro:claims.length>0,severity:claims.length?"INDICIO":undefined,description:desc||undefined,
    plainNote:claims.length?"Indício registrado pela seguradora"+(desc?" ("+desc+")":"")+". Confirme com a documentação.":"Sem indício na fonte. Acidentes sem registro podem não aparecer."};
  }
 }
 if(data.renajud){
  const r=data.renajud,flags=obj(ok(r.BIN_NACIONAL).RESTRICOES);
  const blocked=bit(flags.EXISTE_RESTRICAO_RENAJUD),n=count(ok(r.RENAJUD).QUANTIDADE_OCORRENCIAS);
  if(blocked!==(n>0))throw Error("Bloqueio divergente");
  const current=bit(flags.EXISTE_RESTRICAO_ROUBO_FURTO);
  const history=bit(obj(ok(data.roubo_furto.HISTORICO_ROUBO_FURTO).INDICADOR).HOUVE_DECLARACAO_DE_ROUBO_FURTO);
  const fines=rows(ok(r.RENAINF),"QTD_OCORRENCIAS").map(f=>({type:"RENAINF",date:word(f.DATA_INFRACAO),
    description:word(f.DESCRICAO)+" · "+word(f.ORGAO_AUTUADOR),amountBrl:amount(f.VALOR)/100}));
  const debts=semDebitosConsultados();
  debts.finesCount=fines.length; debts.items=fines;
  if(data.bin_estadual){
   const f=obj(ok(data.bin_estadual.BIN_ESTADUAL).RESTRICOES);
   if(current!==bit(f.EXISTE_RESTRICAO_ROUBO_FURTO)||blocked!==bit(f.EXISTE_RESTRICAO_RENAJUD))throw Error("Restrições divergentes");
   const ipva=debt(f.IPVA),lic=debt(f.LICENCIAMENTO),multas=debt(f.MULTAS),dpvat=debt(f.DPVAT);
   Object.assign(debts,{totalDebtsBrl:(ipva+lic+multas+dpvat)/100,ipvaPendingBrl:ipva/100,finesBrl:multas/100,licensingDebtBrl:lic/100,otherDebtsBrl:dpvat/100,
    plainNote:"IPVA "+brl(ipva)+" · Licenciamento "+brl(lic)+" · Multas pendentes "+brl(multas)+" · DPVAT "+brl(dpvat)+". Confira a emissão do CRLV. O histórico Renainf pode incluir multas pagas."});
  }
  short={...meta,theft:{activeAlert:current,historicalAlert:history,plainNote:(history?"Há histórico de roubo ou furto. ":"")+(current?"A base nacional indica restrição. ":"")+"Confirme a situação atual no Sinesp."},
   renajud:{hasBlock:blocked,blocksCount:n,plainNote:blocked?"Restrição judicial indicada pela fonte. Consulte o Detran.":"Nenhum bloqueio informado pelo Renajud."},
   adminRestrictions:{hasRestriction:null,items:[],plainNote:"Confira outras restrições no Detran."},debts};
 }
 return {medium,short};
}
