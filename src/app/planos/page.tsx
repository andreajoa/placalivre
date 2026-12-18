"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle,
  FileText,
  ShieldCheck,
  Sparkle,
  SpinnerGap,
  Stack,
  Tag,
} from "@phosphor-icons/react";
import { DEFAULT_PLANS, type ProductPlanSpec } from "@/data/plans-pricing";
import { tierForProduct } from "@/lib/providers/paid-readiness";
import {
  getOrCreateVisitorId,
  getStoredAffiliateCode,
  getStoredUtm,
  setStoredAffiliateCode,
  trackEvent,
} from "@/lib/client-analytics";

function PlanosInner() {
  const params = useSearchParams();
  const plateParam = params.get("placa") || "";
  const highlightParam = params.get("destaque") || "";
  const [loadingCode, setLoadingCode] = useState<string | null>(null);
  const [camadas, setCamadas] = useState<Record<string, boolean> | null>(null);
  useEffect(() => {
    fetch("/api/vehicle/disponibilidade")
      .then((r) => r.json())
      .then((d: { camadas: Record<string, boolean> }) => setCamadas(d.camadas))
      .catch(() => setCamadas(null));
  }, []);
  /** Produto sem base oficial ligada não é vendido (o checkout também recusa). */
  const emBreve = (code: string) => {
    const tier = tierForProduct(code);
    return Boolean(tier && camadas && camadas[tier] === false);
  };
  const [email, setEmail] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountPct: number;
    label: string;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [orderBump, setOrderBump] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscriptions = DEFAULT_PLANS.filter((p) => p.billingType === "SUBSCRIPTION");
  const combos = DEFAULT_PLANS.filter((p) => p.group === "COMBO");
  const singles = DEFAULT_PLANS.filter((p) => p.group === "SINGLE");

  async function validateAndApplyCoupon(raw: string) {
    const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) {
      setAppliedCoupon(null);
      setCouponError(null);
      return;
    }
    setCouponError(null);
    try {
      const res = await fetch(`/api/affiliates/lookup?code=${encodeURIComponent(clean)}`);
      const json = (await res.json()) as {
        valid?: boolean;
        code?: string;
        discountPct?: number;
        label?: string;
        error?: string;
      };
      if (res.ok && json.valid && json.code && json.discountPct) {
        setAppliedCoupon({
          code: json.code,
          discountPct: json.discountPct,
          label: json.label || `Cupom ${json.code} (-${json.discountPct}%)`,
        });
        setCouponInput(json.code);
        setStoredAffiliateCode(json.code);
      } else {
        setAppliedCoupon(null);
        setCouponError(json.error || "Cupom inválido.");
      }
    } catch {
      setCouponError("Não foi possível validar o cupom agora.");
    }
  }

  useEffect(() => {
    const urlCoupon = params.get("cupom") || params.get("ref");
    const storedRef = getStoredAffiliateCode();
    const initial = urlCoupon || storedRef;
    if (initial) {
      setCouponInput(initial);
      void validateAndApplyCoupon(initial);
    }
  }, [params]);

  function getDiscountedPrice(price: number): number {
    if (!appliedCoupon) return price;
    return Number((price * (1 - appliedCoupon.discountPct / 100)).toFixed(2));
  }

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
      const affiliateCode = getStoredAffiliateCode();
      const res = await fetch("/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productCode: plan.code,
          plate: plateParam || undefined,
          email: email.trim() || undefined,
          visitorId: getOrCreateVisitorId(),
          utmSource: utm.utmSource,
          affiliateCode: affiliateCode || undefined,
          couponCode: appliedCoupon?.code || undefined,
          orderBump: plan.billingType !== "SUBSCRIPTION" ? orderBump : false,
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
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Escolha como consultar: Assinatura, Combo sem assinatura ou Consulta específica
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          A Tabela FIPE oficial, o Decodificador de Chassi e o Tradutor de Laudo são sempre grátis. Para puxar os birôs oficiais de Leilão, Sinistro, Renajud, Gravame e Multas, escolha o formato mais barato para você — cada consulta só fica disponível quando a base oficial dela está ligada.
        </p>
        {plateParam && (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-bold text-[#065F46]">
            Placa selecionada para liberação imediata após o pagamento:{" "}
            <span className="font-mono text-sm">{plateParam}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-4 lg:col-span-5">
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

        <div className="rounded-xl border border-[#E2E6EA] bg-white p-4 lg:col-span-7">
          <label className="mb-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#374151]">
            <Tag size={14} weight="fill" className="text-[#059669]" />
            Tem cupom de parceiro ou desconto? (ex.: VOLTA10 ou código de afiliado)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Digite o cupom (ex.: VOLTA10)"
              className="font-mono flex-1 rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold uppercase text-[#0D1117]"
            />
            <button
              type="button"
              onClick={() => void validateAndApplyCoupon(couponInput)}
              className="rounded-lg bg-[#0D1117] px-4 py-2 text-xs font-bold text-white hover:bg-[#1F2937]"
            >
              Aplicar Cupom
            </button>
          </div>
          {appliedCoupon && (
            <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
              <CheckCircle size={14} weight="fill" />
              {appliedCoupon.label} — desconto aplicado automaticamente nos valores abaixo!
            </p>
          )}
          {couponError && <p className="mt-1 text-xs font-semibold text-[#DC2626]">{couponError}</p>}
        </div>
      </div>

      {/* ORDER BUMP para compras avulsas e combos */}
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-4 transition hover:bg-[#D1FAE5]/60">
        <input
          type="checkbox"
          checked={orderBump}
          onChange={(e) => setOrderBump(e.target.checked)}
          className="mt-1 h-4 w-4 accent-[#059669]"
        />
        <div className="text-xs sm:text-sm">
          <div className="inline-flex items-center gap-1.5 font-display font-extrabold text-[#064E3B]">
            <Sparkle size={16} weight="fill" className="text-[#059669]" />
            OFERTA RELÂMPAGO (ORDER BUMP): Adicionar +1 Dossiê Completo Extra por apenas R$ 34,90
          </div>
          <p className="mt-0.5 text-xs text-[#065F46]">
            Economize R$ 20 na hora! O crédito extra nunca expira e fica na sua conta para checar um segundo carro caso o primeiro tenha leilão ou sinistro (válido em compras avulsas e combos).
          </p>
        </div>
      </label>

      {error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#991B1B]">
          {error}
        </div>
      )}

      {/* 1. COMBOS SEM ASSINATURA (NUNCA EXPIRAM) */}
      <section className="space-y-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
            <Stack size={14} weight="bold" />
            PAGAMENTO ÚNICO · SEM ASSINATURA · CRÉDITOS NUNCA EXPIRAM
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#0D1117]">
            Comparando carros para comprar? Combos completos sem assinatura
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Quanto mais carros na comparação, menor o preço por consulta — pague uma vez no Pix ou Cartão e use quando precisar.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {[combos.find((c) => c.code === "COMBO_2"), combos.find((c) => c.code === "COMBO_3"), combos.find((c) => c.code === "COMPLETE_1")]
            .filter((p): p is ProductPlanSpec => Boolean(p))
            .map((plan) => {
              const isHighlighted = plan.highlighted || highlightParam === plan.code;
              const finalTotal = getDiscountedPrice(plan.priceBrl);
              const perQuery = plan.includedCompleteQueries > 1
                ? finalTotal / plan.includedCompleteQueries
                : finalTotal;
              return (
                <div
                  key={plan.code}
                  className={`flex flex-col justify-between rounded-xl border p-6 ${
                    isHighlighted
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
                            isHighlighted ? "bg-[#ECFDF5] text-[#047857]" : "bg-[#F3F4F6] text-[#374151]"
                          }`}
                        >
                          {plan.badge.split("·")[0].trim()}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-[#4B5563]">{plan.tagline}</p>

                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="font-mono text-4xl font-extrabold text-[#059669]">
                        R$ {perQuery.toFixed(2).replace(".", ",")}
                      </span>
                      <span className="text-sm text-[#6B7280]">/consulta</span>
                    </div>
                    {plan.includedCompleteQueries > 1 && (
                      <div className="mt-1 font-mono text-xs font-bold text-[#0D1117]">
                        Total do pacote: R$ {finalTotal.toFixed(2).replace(".", ",")} (sem renovação)
                      </div>
                    )}
                    <div className="mt-1 text-xs font-medium text-[#047857]">{plan.competitorLabel}</div>

                    <ul className="mt-5 space-y-2 text-sm text-[#374151]">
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
                    disabled={loadingCode === plan.code || emBreve(plan.code)}
                    onClick={() => startCheckout(plan)}
                    className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold transition ${
                      isHighlighted
                        ? "bg-[#059669] text-white hover:bg-[#047857]"
                        : "border-2 border-[#0D1117] bg-white text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
                    } disabled:opacity-50`}
                  >
                    {loadingCode === plan.code ? (
                      <SpinnerGap size={18} className="animate-spin" />
                    ) : (
                      <ArrowRight size={18} weight="bold" />
                    )}
                    {emBreve(plan.code)
                      ? "Em breve — base oficial ainda não ligada"
                      : `Comprar ${plan.includedCompleteQueries} consulta${plan.includedCompleteQueries > 1 ? "s" : ""} (Pix / Cartão)`}
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* 2. OUTRAS CONSULTAS ESPECÍFICAS + CRLV DIGITAL GRÁTIS */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0D1117]">
            Consultas específicas avulsas & Emissão do CRLV Digital Grátis
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Precisa checar só leilão, só gravame, só jurídico ou emitir seu CRLV-e? Pague apenas o que precisa.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {singles.map((plan) => (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-xl border bg-white p-5 ${
                highlightParam === plan.code ? "border-2 border-[#059669]" : "border-[#E2E6EA]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#0D1117]">{plan.name}</h3>
                  <span className="shrink-0 font-mono text-2xl font-extrabold text-[#059669]">
                    R$ {getDiscountedPrice(plan.priceBrl).toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#047857]">{plan.competitorLabel}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">{plan.tagline}</p>

                <ul className="mt-4 space-y-1.5 text-xs text-[#374151]">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={loadingCode === plan.code || emBreve(plan.code)}
                onClick={() => startCheckout(plan)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-[#0D1117] bg-white px-4 py-2.5 text-xs font-bold text-[#0D1117] transition hover:bg-[#0D1117] hover:text-white disabled:opacity-50"
              >
                {loadingCode === plan.code ? (
                  <SpinnerGap size={15} className="animate-spin" />
                ) : (
                  <ArrowRight size={15} weight="bold" />
                )}
                {emBreve(plan.code) ? "Em breve" : "Comprar Consulta (Pix / Cartão)"}
              </button>
            </div>
          ))}

          {/* Card dedicado: Débitos do Veículo e Emissão do CRLV Digital (GRÁTIS) */}
          <div className="flex flex-col justify-between rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-5">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    NOVO · 100% GRÁTIS
                  </span>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#064E3B]">
                    Débitos do Veículo e Emissão do CRLV Digital
                  </h3>
                </div>
                <FileText size={26} weight="bold" className="shrink-0 text-[#059669]" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#065F46]">
                Consulte IPVA, multas e licenciamento direto nos 27 Detrans e SEFAZ estaduais e emita seu CRLV-e digital oficial pela Carteira Digital (CDT) sem pagar despachante.
              </p>
              <ul className="mt-4 space-y-1.5 text-xs text-[#065F46]">
                <li className="flex items-start gap-2">
                  <CheckCircle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                  <span>Links diretos e oficiais para os 27 estados (Detran + SEFAZ)</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                  <span>Passo a passo de 2 minutos para baixar o PDF do CRLV-e</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                  <span>Atalho oficial SNE para até 40% de desconto em multas</span>
                </li>
              </ul>
            </div>

            <Link
              href="/crlv-debitos"
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#047857]"
            >
              Consultar Grátis agora <ArrowRight size={15} weight="bold" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. ASSINATURAS RECORRENTES COM BENEFÍCIOS */}
      <section className="space-y-4">
        <div>
          <span className="inline-block rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-bold text-[#047857]">
            PIX AUTOMÁTICO (COBRANÇA MENSAL AUTORIZADA) OU CARTÃO · CANCELE EM 1 CLIQUE
          </span>
          <h2 className="mt-2 font-display text-2xl font-bold text-[#0D1117]">
            Assinaturas com Benefícios Mensais (Pix Automático ou Cartão)
          </h2>
          <p className="mt-1 text-sm text-[#4B5563]">
            Autorize a recorrência mensal 1 vez no Pix Automático do seu banco ou no Cartão — pague menos por consulta, acumule créditos e monitore suas placas sem dor de cabeça.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {subscriptions.map((plan) => (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                plan.highlighted || highlightParam === plan.code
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
                    R$ {getDiscountedPrice(plan.priceBrl).toFixed(2).replace(".", ",")}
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
                disabled={loadingCode === plan.code || emBreve(plan.code)}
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
                {emBreve(plan.code) ? "Em breve" : `Assinar ${plan.name}`}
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
