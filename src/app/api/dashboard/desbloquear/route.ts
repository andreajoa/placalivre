import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, verifyPassword, SESSION_COOKIE_NAME } from "@/lib/auth";
import { isOwner, panelProof, PANEL_COOKIE, PANEL_TTL } from "@/lib/panel";

let attempts = 0;
let until = 0;
function back(error="") {
  return new NextResponse(null,{status:303,headers:{Location:"/dashboard"+error,"Cache-Control":"no-store"}});
}
export async function POST(req:NextRequest) {
  if (req.headers.get("origin")!=="https://placalivre.click" || !isOwner(await getSessionUser())) {
    return new NextResponse(null,{status:403});
  }
  if (Date.now()>=until) { attempts=0; until=Date.now()+900000; }
  if (attempts>=5) return back("?erro=limite");
  if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
      Number(req.headers.get("content-length"))>512) return back("?erro=senha");
  attempts++;
  const password=(await req.formData()).get("password");
  const hash=process.env.PANEL_HASH?.trim();
  if (!hash || typeof password!=="string" || password.length!==32 || !(await verifyPassword(password,hash))) {
    return back("?erro=senha");
  }
  const proof=panelProof(req.cookies.get(SESSION_COOKIE_NAME)?.value||"",Date.now()+PANEL_TTL*1000);
  if (!proof) return back("?erro=senha");
  attempts=0;
  const response=back();
  response.cookies.set(PANEL_COOKIE,proof,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:PANEL_TTL});
  return response;
}
