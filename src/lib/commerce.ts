import {createHash,randomUUID} from "node:crypto";
import type {Produto} from "@/data/servicos";
export interface BasePropria {
  editais?:import("./editais").ResultadoPRF|null;
  cadastro:boolean;
  atualizado:string|null;
  lotesIdentificados:number;
  ultimoRegistro:string|null;
  situacao:"INDICIO_DE_OFERTA"|"INCONCLUSIVO";
  custoFornecedorCentavos:0;
  creditosConsumidos:0;
}
type ResponseData={base?:BasePropria;ok?:boolean;user?:string|null;sales?:Produto[];credits?:{product:Produto;units:number;expires:number|null}[];rows?:{product:Produto;sales:number;cents:number;used:number}[]};
export async function commercial(action:string,fields:Record<string,unknown>={}):Promise<ResponseData>{
 const secret=process.env.INTERNAL_STATE_SECRET;
 if(!secret)throw Error("Serviço de créditos indisponível");
 const r=await fetch("https://placalivre.click/_internal/commerce",{method:"POST",headers:{"x-internal-secret":secret,"content-type":"application/json"},redirect:"error",cache:"no-store",body:JSON.stringify({action,...fields})});
 if(!r.ok)throw Error("Serviço de créditos indisponível");
 return r.json();
}
export const digest=(key:string)=>createHash("sha256").update(key).digest("hex");
export async function take(user:string,product:Produto){
 const id=randomUUID();
 const r=await commercial("take",{user,product,id});
 return r.ok?id:null;
}
