import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getStripeClient } from "@/lib/stripe";

export async function GET() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ error: "Acesso restrito ao administrador." }, { status: 403 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return NextResponse.json({ ok: false, error: "STRIPE_SECRET_KEY não configurada." });
  }

  try {
    const account = await stripe.accounts.retrieve();
    const pmcList = await stripe.paymentMethodConfigurations.list({ limit: 5 });
    const pmcEnv = process.env.STRIPE_PMC_PIX?.trim();
    const targetPmc =
      pmcList.data.find((p) => p.id === pmcEnv) ||
      pmcList.data.find((p) => p.is_default) ||
      pmcList.data[0];

    let pixEnabledAfterAttempt = Boolean(targetPmc?.pix?.available);
    let pixUpdateNote = "";

    // Tenta ativar Pix automaticamente via API na configuração PMC se ainda não estiver ON
    if (targetPmc && targetPmc.pix?.display_preference?.preference !== "on") {
      try {
        const updated = await stripe.paymentMethodConfigurations.update(targetPmc.id, {
          pix: { display_preference: { preference: "on" } },
        });
        pixEnabledAfterAttempt = Boolean(updated.pix?.available);
        pixUpdateNote = updated.pix?.available
          ? "Pix ATIVADO com sucesso via API da Stripe!"
          : "Preferência ligada na PMC, aguardando liberação de Pix na conta Stripe.";
      } catch (e) {
        pixUpdateNote = e instanceof Error ? e.message : "Stripe exigiu ativação manual no painel.";
      }
    } else if (targetPmc?.pix?.available) {
      pixUpdateNote = "Pix já está ATIVO e disponível no checkout desta conta Stripe!";
    } else {
      pixUpdateNote = "Pix está marcado como 'on' na PMC, mas a capability Pix da conta ainda não foi aprovada pela Stripe.";
    }

    // Testa se Stripe Connect já está ativo na conta
    let connectEnabled = false;
    let connectNote = "";
    try {
      await stripe.accounts.list({ limit: 1 });
      connectEnabled = true;
      connectNote = "Stripe Connect ativo na conta.";
    } catch (e) {
      connectEnabled = false;
      connectNote =
        e instanceof Error && e.message.toLowerCase().includes("connect")
          ? "Stripe Connect não ativado nesta conta — recomendado usar repasse via Pix direto (10 dias) pelo /dashboard."
          : "Stripe Connect indisponível; usando repasse Pix direto (10 dias).";
    }

    return NextResponse.json({
      ok: true,
      accountId: account.id,
      country: account.country,
      defaultCurrency: account.default_currency,
      pmcId: targetPmc?.id || null,
      pixAvailable: pixEnabledAfterAttempt,
      pixDisplayPreference: targetPmc?.pix?.display_preference?.value || "unknown",
      pixUpdateNote,
      connectEnabled,
      connectNote,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erro ao consultar Stripe." },
      { status: 500 }
    );
  }
}
