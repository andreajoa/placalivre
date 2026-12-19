import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { permiteSemaforo } from "@/lib/cobertura-relatorio";
import { store } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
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
      essentialCredits: user.essentialCredits,
      completeCredits: user.completeCredits,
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
