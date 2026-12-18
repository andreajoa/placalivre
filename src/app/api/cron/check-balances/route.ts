import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { store } from "@/lib/store";

async function isAuthorizedCron(req: NextRequest): Promise<boolean> {
  const secret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  if (secret && authHeader === `Bearer ${secret}`) return true;
  const user = await getSessionUser();
  return user?.role === "ADMIN";
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorizedCron(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bureaus = await store.listBureaus();
  const alerts: string[] = [];

  for (const b of bureaus) {
    if (b.enabled && b.estimatedBalanceBrl <= b.lowBalanceThresholdBrl) {
      alerts.push(`${b.name}: saldo baixo (R$ ${b.estimatedBalanceBrl.toFixed(2)} <= R$ ${b.lowBalanceThresholdBrl.toFixed(2)})`);
      await store.updateBureau(b.code, { lastAlertAt: new Date().toISOString() });
    }
  }

  return NextResponse.json({ ok: true, checked: bureaus.length, alerts });
}
