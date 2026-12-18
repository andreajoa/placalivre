"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle, ShieldCheck, SpinnerGap } from "@phosphor-icons/react";
import { DEFAULT_PLANS, type ProductPlanSpec } from "@/data/plans-pricing";
import { getOrCreateVisitorId, getStoredUtm, trackEvent } from "@/lib/client-analytics";

function PlanosInner() {
  const params = useSearchParams();
  const plateParam = params.get("placa") || "";
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const subscriptions = DEFAULT_PLANS.filter((p) => p.billingType === "SUBSCRIPTION");
  const oneTimes = DEFAULT_PLANS.filter((p) => p.billingType === "ONE_TIME");

  async function startCheckout(plan: ProductPlanSpec) {
    setLoadingCode(plan.code);
    setError(null);
    trackEvent({
      eventType: "CHECKOUT_START",
      label: `Clicou Assinar/Comprar ${plan.name}`,
      target: plan.code,
      plate: plateParam || undefined,
      path: "/planos",
    });

    try {
      const utm = getStoredUtm();
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productCode: plan.code,
          plate: plateParam || undefined,
          email: email.trim() || undefined,
          visitorId: getOrCreateVisitorId(),
          utmSource: utm.utmSource,
        }),
      });
      const data = (await res.json()) as { checkoutUrl?: string; error?: string };
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error || "Não foi possível abrir o checkout.");
        setLoadingCode(null);
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Erro de conexão ao iniciar pagamento Stripe.");
      setLoadingCode(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Assinaturas mais baratas que 1 consulta avulsa da concorrência
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          O Raio-X Inteligente (FIPE, crônicos, TCO, Tradutor de Laudo e Copiloto IA) é sempre grátis. Para puxar os birôs oficiais de Leilão, Sinistro, Renajud, Gravame e Multas, escolha uma assinatura com benefícios mensais ou pague avulso no Pix.
        </p>
        {plateParam && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#065F46]">
            Placa selecionada para liberação imediata após o pagamento:{" "}
            <span className="font-mono text-sm">{plateParam}</span>
          </div>
        )}
      </div>

      <div className="max-w-md rounded-xl border border-[#E2E6EA] bg-white p-4">
        <label className="mb-1 block text-xs font-bold text-[#374151]">
          Seu e-mail para recibo e acesso imediato (opcional se já logado)
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seuemail@exemplo.com"
          className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm text-[#0D1117]"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      {/* ASSINATURAS RECORRENTES */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">
          Assinaturas com Benefícios Mensais (Stripe · Cancele em 1 clique)
        </h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {subscriptions.map((plan) => (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                plan.highlighted
                  ? "border-2 border-[#059669] bg-white shadow-sm"
                  : "border-[#E2E6EA] bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#0D1117]">{plan.name}</h3>
                  {plan.badge && (
                    <span
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        plan.highlighted ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#F3F4F6] text-[#374151]"
                      }`}
                    >
                      {plan.badge.split("·")[0].trim()}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#4B5563]">{plan.tagline}</p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-mono text-4xl font-extrabold text-[#0D1117]">
                    R$ {plan.priceBrl.toFixed(2).replace(".", ",")}
                  </span>
                  <span className="text-sm text-[#6B7280]">
                    /{plan.interval === "year" ? "ano" : "mês"}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-[#047857]">{plan.competitorLabel}</div>

                <ul className="mt-5 space-y-2.5 text-sm text-[#374151]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle size={17} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={loadingCode === plan.code}
                onClick={() => startCheckout(plan)}
                className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold transition ${
                  plan.highlighted
                    ? "bg-[#059669] text-white hover:bg-[#047857]"
                    : "bg-[#0D1117] text-white hover:bg-[#1F2937]"
                } disabled:opacity-50`}
              >
                {loadingCode === plan.code ? (
                  <SpinnerGap size={18} className="animate-spin" />
                ) : (
                  <ShieldCheck size={18} weight="bold" />
                )}
                Assinar {plan.name}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* AVULSO PIX / CARTÃO */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">
          Prefere consulta avulsa sem assinatura? (Pix instantâneo ou Cartão)
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {oneTimes.map((plan) => (
            <div key={plan.code} className="flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xl font-bold text-[#0D1117]">{plan.name}</h3>
                  <span className="font-mono text-2xl font-extrabold text-[#059669]">
                    R$ {plan.priceBrl.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6B7280]">{plan.competitorLabel}</p>
                <ul className="mt-4 space-y-2 text-sm text-[#374151]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle size={16} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={loadingCode === plan.code}
                onClick={() => startCheckout(plan)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#0D1117] bg-white px-4 py-2.5 text-sm font-bold text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
              >
                {loadingCode === plan.code ? <SpinnerGap size={16} className="animate-spin" /> : <ArrowRight size={16} weight="bold" />}
                Pagar avulso via Stripe (Pix / Cartão)
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function PlanosPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[#6B7280]">Carregando planos...</div>}>
      <PlanosInner />
    </Suspense>
  );
}
