import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getSessionUser, SESSION_COOKIE_NAME } from "./auth";

export const PANEL_COOKIE = "__Host-pl-panel";
export const PANEL_TTL = 60 * 60 * 24 * 400;

export function isOwner(user: Awaited<ReturnType<typeof getSessionUser>>) {
  const { PL_OWNER_ID, PL_OWNER_EMAIL } = process.env;
  return !!PL_OWNER_ID && !!PL_OWNER_EMAIL && user?.role === "ADMIN" &&
    user.id === PL_OWNER_ID && user.email.toLowerCase() === PL_OWNER_EMAIL.toLowerCase();
}

export function panelProof(session: string, expiry = 0) {
  const key = process.env.SESSION_SECRET || process.env.JWT_SECRET;
  if (!key || !process.env.PANEL_HASH || !session) return "";
  const tag = createHmac("sha256",key)
    .update(JSON.stringify(["panel-v1",session,expiry,process.env.PANEL_HASH])).digest("base64url");
  return expiry+"."+tag;
}

export function validProof(session:string,proof:string) {
  const dot = proof.indexOf(".");
  if (dot <= 0) return false;
  const rawExpiry = proof.slice(0, dot);
  if (!/^\d+$/.test(rawExpiry)) return false;
  const expiry=Number(rawExpiry);
  if (!Number.isSafeInteger(expiry) || (expiry !== 0 && expiry<=Date.now())) return false;
  const expected=Buffer.from(panelProof(session,expiry));
  const received=Buffer.from(proof);
  return expected.length>0 && expected.length===received.length && timingSafeEqual(expected,received);
}

export async function getPanelUser() {
  const user=await getSessionUser();
  if (!isOwner(user)) return null;
  const jar=await cookies();
  return validProof(jar.get(SESSION_COOKIE_NAME)?.value||"",jar.get(PANEL_COOKIE)?.value||"") ? user : null;
}
