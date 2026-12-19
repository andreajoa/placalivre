import { commercial,digest } from "@/lib/commerce";
function resposta(body:object,status:number){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(req:Request){
  const key=req.headers.get("authorization")?.match(/^Bearer (pl_[a-f0-9]{64})$/)?.[1];
  if(!key)return resposta({error:"Token obrigatório."},401);
  try {
    const {user}=await commercial("identify",{digest:digest(key)});
    if(!user)return resposta({error:"Token inválido."},401);
    const {credits}=await commercial("status",{user});
    if(!Array.isArray(credits))throw Error();
    const saldo=credits.find(c=>c.product==="api")?.units??0;
    return resposta({comparacoesDisponiveis:saldo,creditosConsumidos:0},200);
  } catch {
    return resposta({error:"Saldo indisponível."},503);
  }
}
