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
        ...(body.siteName !== undefined ? { siteName: body.siteName } : {}),
        ...(body.cacheTtl !== undefined ? { cacheTtl: body.cacheTtl } : {}),
        ...(body.circuitBreakerEnabled !== undefined
          ? { circuitBreakerEnabled: body.circuitBreakerEnabled }
          : {}),
        ...(body.allowDemoBureauFallback !== undefined
          ? { allowDemoBureauFallback: body.allowDemoBureauFallback }
          : {}),
        ...(body.plans !== undefined ? { plans: body.plans } : {}),
        ...(body.affiliateConfig !== undefined ? { affiliateConfig: body.affiliateConfig } : {}),
        ...(body.partnerLinks !== undefined ? { partnerLinks: body.partnerLinks } : {}),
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
