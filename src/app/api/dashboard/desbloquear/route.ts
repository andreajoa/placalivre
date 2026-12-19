import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, verifyPassword, signSessionToken, SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/auth";
import { isOwner, panelProof, PANEL_COOKIE, PANEL_TTL } from "@/lib/panel";

let attempts = 0;
let until = 0;
function back(error="") {
  return new NextResponse(null,{status:303,headers:{Location:"/dashboard"+error,"Cache-Control":"no-store"}});
}
export async function POST(req:NextRequest) {
  const user = await getSessionUser();
  if (req.headers.get("origin")!=="https://placalivre.click" || !user || !isOwner(user)) {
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
  const freshSession = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  const proof=panelProof(freshSession, 0);
  if (!proof) return back("?erro=senha");
  attempts=0;
  const response=back();
  response.cookies.set(SESSION_COOKIE_NAME, freshSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  response.cookies.set(PANEL_COOKIE,proof,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:PANEL_TTL});
  return response;
}
