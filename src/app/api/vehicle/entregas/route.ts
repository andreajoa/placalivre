import {account} from "@/lib/deliveries";
import {getSessionUser} from "@/lib/auth";
export async function GET(){
 const u=await getSessionUser();
 if(!u)return Response.json({error:"Entre na sua conta."},{status:401});
 return Response.json(await account(u.id),{headers:{"Cache-Control":"private, no-store"}});
}
