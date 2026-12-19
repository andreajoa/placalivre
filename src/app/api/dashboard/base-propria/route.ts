import { getPanelUser } from "@/lib/panel";
import { commercial } from "@/lib/commerce";
import { toLegacyPlate, toMercosulPlate } from "@/lib/plate";
import { placaEstrita } from "@/lib/providers/placadata";

function resposta(body:object,status:number){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req:Request){
  if(req.headers.get("origin")!=="https://placalivre.click" || !(await getPanelUser())){
    return resposta({error:"Acesso restrito ao titular do painel."},403);
  }
  const placa=placaEstrita((await req.json().catch(()=>null))?.placa);
  if(!placa)return resposta({error:"Confira os sete caracteres da placa."},400);
  try {
    const {base}=await commercial("verificar-base",{mercosul:toMercosulPlate(placa),antiga:toLegacyPlate(placa)});
    if(!base)throw Error();
    return resposta(base,200);
  } catch {
    return resposta({error:"Base própria indisponível. Nenhuma consulta paga foi feita."},503);
  }
}
