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
    id: "consultar", tag: "GRÁTIS", tagColor: "bg-[#059669] text-white",
    text: "Confira os dados de um carro usado pela placa Mercosul ou antiga",
    cta: "Consultar placa", href: "/consultar",
  },
  {
    id: "fipe", tag: "TABELA FIPE", tagColor: "bg-white text-[#0D1117]",
    text: "Compare o preço do anúncio com a referência da mesma versão e ano-modelo",
    cta: "Comparar veículos", href: "/comparar",
  },
  {
    id: "guia", tag: "GUIA", tagColor: "bg-[#059669] text-white",
    text: "O que dá para descobrir com a consulta gratuita de placa?",
    cta: "Ver cobertura", href: "/guias/consultar-placa-gratis-o-que-da-para-ver",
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
