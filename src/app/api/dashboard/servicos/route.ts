import {getPanelUser} from "@/lib/panel";
import {produto} from "@/data/servicos";
import {commercial} from "@/lib/commerce";
import {readiness} from "@/lib/paid-services";
export async function GET(){
 if(!await getPanelUser())return Response.json({},{status:403});
 const [status,totals,ready]=await Promise.all([commercial("status"),commercial("totals"),readiness()]);
 return Response.json({...status,...totals,ready},{headers:{"Cache-Control":"no-store"}});
}
export async function POST(req:Request){
 if(!await getPanelUser()||req.headers.get("origin")!=="https://placalivre.click")return Response.json({},{status:403});
 const body=await req.json().catch(()=>null);
 if(!produto(body?.product)||typeof body.enabled!=="boolean")return Response.json({},{status:400});
 const product=body.product as "analise"|"api"|"revendas";
 if(body.enabled&&!(await readiness())[product])return Response.json({},{status:409});
 return Response.json(await commercial("toggle",{product,enabled:body.enabled}));
}
