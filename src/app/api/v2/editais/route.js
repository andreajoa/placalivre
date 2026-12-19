import {readFileSync} from "node:fs";
import {join} from "node:path";
import {servicoEditais} from "../../../../../cloudflare/editais.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

let servico;
function indice() {
  if (!servico) {
    const arquivo=join(process.cwd(),"cloudflare","editais.generated.json");
    servico=servicoEditais(JSON.parse(readFileSync(arquivo,"utf8")));
  }
  return servico;
}
function indisponivel(){
  return Response.json({error:"Índice da PRF indisponível."},{status:503,headers:{"Cache-Control":"no-store"}});
}

export function GET(req) {
  if (new URL(req.url).search) return Response.json({error:"Não envie parâmetros."},{status:400});
  try {
    return Response.json(indice().cobertura,{headers:{"Cache-Control":"no-store"}});
  } catch {
    return indisponivel();
  }
}

export async function POST(req) {
  try {
    return await indice().responder(req);
  } catch {
    return indisponivel();
  }
}
