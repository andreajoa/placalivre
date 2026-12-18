"use client";

import {
  ArrowSquareOut,
  Bank,
  CreditCard,
  ShieldCheck,
  Wrench,
} from "@phosphor-icons/react";
import { getOrCreateVisitorId, trackEvent } from "@/lib/client-analytics";

interface FreeTrafficMonetizerProps {
  plate?: string;
  model?: string;
  fipeBrl?: number;
  uf?: string;
  context?: string;
}

export function FreeTrafficMonetizer({
  plate = "",
  model = "",
  fipeBrl,
  uf = "SP",
  context = "Relatorio",
}: FreeTrafficMonetizerProps) {
  function buildUrl(partner: "insurance" | "debts" | "financing" | "inspection") {
    const vid = typeof window !== "undefined" ? getOrCreateVisitorId() : "";
    const qs = new URLSearchParams({
      partner,
      ...(plate ? { plate } : {}),
      ...(model ? { model } : {}),
      ...(fipeBrl ? { fipe: String(fipeBrl) } : {}),
      ...(uf ? { uf } : {}),
      ...(vid ? { vid } : {}),
    });
    return `/api/partners/click?${qs.toString()}`;
  }

  const offers = [
    {
      key: "insurance" as const,
      badge: "EVITE RECUSA",
      title: "Cotar Seguro Auto em 30s",
      desc: "Simule aceitação e preço real em 15 seguradoras antes de fechar o negócio.",
      cta: "Simular Seguro",
      icon: ShieldCheck,
      accent: "border-[#059669] bg-[#ECFDF5] text-[#065F46]",
    },
    {
      key: "debts" as const,
      badge: "ATÉ 12× NO CARTÃO",
      title: "Parcelar Multas e IPVA",
      desc: "Quite IPVA, licenciamento e multas em atraso parcelado para liberar a transferência.",
      cta: "Ver Parcelamento",
      icon: CreditCard,
      accent: "border-[#D97706] bg-[#FFFBEB] text-[#92400E]",
    },
    {
      key: "financing" as const,
      badge: "APROVAÇÃO ONLINE",
      title: "Simular Financiamento",
      desc: "Compare taxas de bancos para financiar com entrada reduzida e menor parcela.",
      cta: "Comparar Taxas",
      icon: Bank,
      accent: "border-[#0D1117] bg-[#F6F7F8] text-[#0D1117]",
    },
    {
      key: "inspection" as const,
      badge: "ESTRUTURA & PINTURA",
      title: "Agendar Vistoria Cautelar",
      desc: "Perito físico checa longarina, repintura, chassi e motor antes do Pix.",
      cta: "Agendar Perícia",
      icon: Wrench,
      accent: "border-[#E2E6EA] bg-white text-[#0D1117]",
    },
  ];

  return (
    <section className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#047857]">
            ATALHOS RECOMENDADOS ANTES DE FECHAR
          </span>
          <h3 className="mt-1 font-display text-lg font-bold text-[#0D1117]">
            Resolva seguro, parcelamento de multas, financiamento e vistoria em 1 clique
          </h3>
        </div>
        {plate && (
          <span className="font-mono text-xs font-bold text-[#6B7280]">Placa: {plate}</span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {offers.map((offer) => {
          const Icon = offer.icon;
          return (
            <a
              key={offer.key}
              href={buildUrl(offer.key)}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                trackEvent({
                  eventType: "CLICK",
                  label: `Monetizador ${offer.key} (${context})`,
                  target: offer.key,
                  plate: plate || undefined,
                })
              }
              className={`group flex flex-col justify-between rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md ${offer.accent}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-extrabold uppercase tracking-wide opacity-80">
                    {offer.badge}
                  </span>
                  <Icon size={18} weight="bold" />
                </div>
                <div className="mt-2 font-display text-sm font-extrabold text-[#0D1117]">
                  {offer.title}
                </div>
                <p className="mt-1 text-xs leading-snug text-[#4B5563]">{offer.desc}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#059669] group-hover:underline">
                {offer.cta}
                <ArrowSquareOut size={14} weight="bold" />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
