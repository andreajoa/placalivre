import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { store } from "@/lib/store";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  try {
    const body = await req.json();

    if (body.action === "UPDATE_SETTINGS") {
      const updated = await store.saveSettings({
        siteName: body.siteName,
        cacheTtl: body.cacheTtl,
        circuitBreakerEnabled: body.circuitBreakerEnabled,
        allowDemoBureauFallback: body.allowDemoBureauFallback,
        plans: body.plans,
      });
      return NextResponse.json({ ok: true, settings: updated });
    }

    if (body.action === "UPDATE_BUREAU" && body.code) {
      await store.updateBureau(body.code, {
        enabled: body.enabled,
        estimatedBalanceBrl: Number(body.estimatedBalanceBrl),
        lowBalanceThresholdBrl: Number(body.lowBalanceThresholdBrl),
        dailyLimitBrl: Number(body.dailyLimitBrl),
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Erro ao salvar configurações." }, { status: 500 });
  }
}
