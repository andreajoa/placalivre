"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, X } from "@phosphor-icons/react";
import { setStoredAffiliateCode, trackEvent } from "@/lib/client-analytics";

interface TickerItem {
  id: string;
  tag: string;
  tagColor: string;
  text: string;
  cta: string;
  href: string;
  coupon?: string;
}

const TICKER_ITEMS: TickerItem[] = [
  {
    id: "urgencia-leilao",
    tag: "ALERTA GOLPE",
    tagColor: "bg-[#DC2626] text-white",
    text: "Vai comprar carro ou moto? Evite perder R$ 20.000 em leilão oculto ou KM voltada",
    cta: "Puxar Placa Grátis",
    href: "/consultar",
  },
  {
    id: "clube-cacador",
    tag: "R$ 15 MAIS BARATO",
    tagColor: "bg-[#059669] text-white",
    text: "Clube Caçador por R$ 49,90/mês (Olho no Carro cobra R$ 64,90 em 1 única consulta)",
    cta: "Assinar Agora",
    href: "/planos?destaque=SUB_CACADOR_MENSAL",
  },
  {
    id: "cupom-volta10",
    tag: "CUPOM 10% OFF",
    tagColor: "bg-[#D97706] text-[#0D1117]",
    text: "Use o cupom VOLTA10 hoje e destrave Leilão + Sinistro + RENAJUD + Multas com desconto",
    cta: "Aplicar VOLTA10",
    href: "/planos?destaque=COMPLETE_1&cupom=VOLTA10",
    coupon: "VOLTA10",
  },
  {
    id: "moto-usada",
    tag: "CARRO & MOTO",
    tagColor: "bg-white text-[#0D1117]",
    text: "Comprando moto usada? Cheque Roubo/Furto, Leilão, KM de entrega e isenção IPVA 170cc",
    cta: "Consultar Moto",
    href: "/consultar",
  },
  {
    id: "juridico-barato",
    tag: "R$ 24,90 NO PIX",
    tagColor: "bg-[#059669] text-white",
    text: "Checagem Jurídica completa (Roubo + RENAJUD + Gravame + BIN) em 5 segundos",
    cta: "Checar Placa",
    href: "/planos?destaque=ESSENTIAL_1",
  },
  {
    id: "afiliados-20",
    tag: "GANHE 20%",
    tagColor: "bg-[#D97706] text-[#0D1117]",
    text: "Indique compradores ou lojistas com seu Pix e ganhe 20% recorrente em cada venda",
    cta: "Virar Afiliado",
    href: "/afiliados",
  },
];

export function TopConversionTicker() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  // Duplica a lista para loop infinito contínuo sem salto visual
  const doubled = [...TICKER_ITEMS, ...TICKER_ITEMS];

  return (
    <div
      role="region"
      aria-label="Ofertas e alertas importantes do PlacaLivre"
      className="relative z-50 border-b border-white/15 bg-[#0D1117] text-white no-print"
    >
      <div className="flex items-center">
        <div className="ticker-viewport relative flex-1 overflow-hidden py-2">
          <div className="ticker-track flex w-max items-center gap-8">
            {doubled.map((item, idx) => (
              <Link
                key={`${item.id}-${idx}`}
                href={item.href}
                onClick={() => {
                  if (item.coupon) setStoredAffiliateCode(item.coupon);
                  trackEvent({
                    eventType: "CLICK",
                    label: `Faixa Topo: ${item.tag} - ${item.cta}`,
                    target: item.id,
                  });
                }}
                className="group inline-flex shrink-0 items-center gap-2 text-xs font-medium text-[#E5E7EB] transition hover:text-white"
              >
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wide ${item.tagColor}`}
                >
                  {item.tag}
                </span>
                <span>{item.text}</span>
                <span className="inline-flex items-center gap-0.5 font-bold text-[#34D399] underline-offset-2 group-hover:underline">
                  {item.cta}
                  <ArrowRight size={12} weight="bold" />
                </span>
                <span className="ml-4 text-white/20" aria-hidden="true">
                  •
                </span>
              </Link>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            trackEvent({ eventType: "CLICK", label: "Fechou Faixa Topo" });
          }}
          aria-label="Fechar faixa de alertas"
          title="Fechar faixa"
          className="flex h-8 w-9 shrink-0 items-center justify-center border-l border-white/10 bg-[#0D1117] text-[#9CA3AF] transition hover:bg-white/10 hover:text-white"
        >
          <X size={14} weight="bold" />
        </button>
      </div>
    </div>
  );
}
