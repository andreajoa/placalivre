import {z} from "zod";
import {commercial,digest,take} from "@/lib/commerce";
import {comparar} from "@/data/servicos";
const cents=z.number().int().min(0).max(1000000000);
const schema=z.object({precoCentavos:cents.positive(),referenciaCentavos:cents.min(1),reparosCentavos:cents.default(0)}).strict();
export async function POST(req:Request){
 const key=req.headers.get("authorization")?.match(/^Bearer (pl_[a-f0-9]{64})$/)?.[1];
 if(!key)return Response.json({error:"Token obrigatório"},{status:401});
 const body=schema.safeParse(await req.json().catch(()=>null));
 if(!body.success)return Response.json({error:"Informe valores inteiros em centavos."},{status:400});
 const {user}=await commercial("identify",{digest:digest(key)});
 if(!user)return Response.json({error:"Token inválido"},{status:401});
 const {precoCentavos,referenciaCentavos,reparosCentavos}=body.data;
 const result=comparar(precoCentavos,referenciaCentavos,reparosCentavos);
 if(!await take(user,"api"))return Response.json({error:"Sem créditos"},{status:402});
 return Response.json(result,{headers:{"Cache-Control":"no-store"}});
}
