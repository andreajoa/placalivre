import {account} from "@/lib/deliveries";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { permiteSemaforo } from "@/lib/cobertura-relatorio";
import { store } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
  const {tickets}=await account(user.id).catch(()=>({tickets:[]}));
  const [reports, monitored] = await Promise.all([
    store.listReports(user.id),
    store.listMonitoredVehicles(user.id),
  ]);
  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      planTier: user.planTier,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionEndsAt: user.subscriptionEndsAt,
      essentialCredits: tickets.filter(t=>t.tier!=="COMPLETE").reduce((a,t)=>a+t.n,0),
      completeCredits: tickets.find(t=>t.tier==="COMPLETE")?.n??0,
      extraDiscountPct: user.extraDiscountPct,
      referralCode: user.referralCode,
    },
    reports: reports.slice(0, 30).map((r) => ({
      id: r.id,
      shareToken: r.shareToken,
      plate: r.plate,
      tier: r.tier,
      mostrarNota: permiteSemaforo(r.payload),
      score: r.score,
      signal: r.signal,
      vehicleName: `${r.payload.basic.brand} ${r.payload.basic.model} ${r.payload.basic.yearModel}`,
      createdAt: r.createdAt,
    })),
    monitored,
  });
}
