"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  LockSimple,
  ShieldWarning,
  Tag,
  WarningOctagon,
  WhatsappLogo,
  X,
} from "@phosphor-icons/react";
import {
  getOrCreateVisitorId,
  getStoredAffiliateCode,
  getStoredUtm,
  setStoredAffiliateCode,
  trackEvent,
} from "@/lib/client-analytics";

interface LockedRiskPreviewAndLeadProps {
  plate: string;
  plateMercosul: string;
  vehicleLabel: string;
  fipeBrl: number;
}

const LOCKED_CHECKS = [
  {
    title: "Passagem por Leilão & Score",
    urgency: "URGÊNCIA MÁXIMA",
    riskNote: "Desvaloriza até 40% e trava seguro",
    blurredPreview: "Verificação em pátios e bancos · Score 0-100",
  },
  {
    title: "Indício de Sinistro / Batida",
    urgency: "URGÊNCIA MÁXIMA",
    riskNote: "Pequena, Média ou Grande Monta",
    blurredPreview: "Base de seguradoras e colisão estrutural",
  },
  {
    title: "Bloqueio Judicial (RENAJUD)",
    urgency: "IMPEDE TRANSFERÊNCIA",
    riskNote: "Risco de apreensão em blitz",
    blurredPreview: "Consulta CNJ / Tribunais estaduais",
  },
  {
    title: "Histórico de KM + Fotos",
    urgency: "ANTI-FRAUDE",
    riskNote: "Detecta hodômetro voltado de Uber/frota",
    blurredPreview: "Linha do tempo de registros anteriores",
  },
  {
    title: "Gravame / Financiamento",
    urgency: "RISCO BANCÁRIO",
    riskNote: "Descubra se o banco ainda é dono",
    blurredPreview: "Status SNG / B3 (Ativo, Baixado ou Livre)",
  },
  {
    title: "Multas, IPVA e Proprietários",
    urgency: "DESCONTO NA MESA",
    riskNote: "Abata dívidas direto do preço pedido",
    blurredPreview: "Débitos estaduais + histórico PF/PJ",
  },
];

export function LockedRiskPreviewAndLead({
  plate,
  plateMercosul,
  vehicleLabel,
  fipeBrl,
}: LockedRiskPreviewAndLeadProps) {
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [savingLead, setSavingLead] = useState(false);
  const [unlockedCoupon, setUnlockedCoupon] = useState<string | null>(null);
  const [leadErr, setLeadErr] = useState<string | null>(null);
  const [showExitModal, setShowExitModal] = useState(false);

  // Exit-intent: dispara 1 vez quando o usuário tenta sair da aba sem destravar a placa
  useEffect(() => {
    let triggered = false;
    const armTimer = setTimeout(() => {
      function handleMouseLeave(e: MouseEvent) {
        if (triggered) return;
        if (e.clientY <= 4) {
          triggered = true;
          setShowExitModal(true);
          trackEvent({
            eventType: "TOOL_USE",
            label: `Exit-Intent Exibido Placa ${plate}`,
            plate,
          });
        }
      }
      document.addEventListener("mouseleave", handleMouseLeave);
      return () => document.removeEventListener("mouseleave", handleMouseLeave);
    }, 18000); // só arma após o pop-up inicial de 15s fechar

    return () => clearTimeout(armTimer);
  }, [plate]);

  async function handleLeadCapture(e: React.FormEvent) {
    e.preventDefault();
    setSavingLead(true);
    setLeadErr(null);
    try {
      const utm = getStoredUtm();
      const res = await fetch("/api/leads/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate,
          vehicleLabel,
          whatsapp: whatsapp.trim(),
          email: email.trim(),
          visitorId: getOrCreateVisitorId(),
          utmSource: utm.utmSource,
          affiliateCode: getStoredAffiliateCode() || undefined,
          stage: "VIEWED_FREE_XRAY",
        }),
      });
      const json = (await res.json()) as { couponCode?: string; error?: string };
      if (!res.ok || !json.couponCode) {
        setLeadErr(json.error || "Informe seu WhatsApp ou e-mail.");
        setSavingLead(false);
        return;
      }
      setUnlockedCoupon(json.couponCode);
      setStoredAffiliateCode(json.couponCode);
    } catch {
      setLeadErr("Erro de conexão. Tente novamente.");
    } finally {
      setSavingLead(false);
    }
  }

  const couponParam = unlockedCoupon ? `&cupom=${encodeURIComponent(unlockedCoupon)}` : "";

  return (
    <>
      <section className="space-y-5 rounded-2xl border-2 border-[#0D1117] bg-[#0D1117] p-6 text-white no-print">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase text-white">
              <WarningOctagon size={14} weight="fill" />
              6 VERIFICAÇÕES CRÍTICAS TRAVADAS NA PLACA {plateMercosul}
            </div>
            <h2 className="font-display text-2xl font-extrabold leading-tight">
              Você vai colocar R$ {fipeBrl.toLocaleString("pt-BR")} nesse carro — destrave os riscos ocultos antes do Pix
            </h2>
            <p className="text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
              O Raio-X grátis abaixo já te mostra FIPE, problemas crônicos e TCO. Os 6 itens abaixo vêm dos birôs oficiais privados (leiloeiros, seguradoras, CNJ/RENAJUD e SNG/B3) e saem em 5 segundos:
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            <Link
              href={`/planos?destaque=SUB_CACADOR_MENSAL&placa=${encodeURIComponent(plate)}${couponParam}`}
              onClick={() =>
                trackEvent({
                  eventType: "CHECKOUT_START",
                  label: "Card Bloqueado Destravar Clube",
                  target: "SUB_CACADOR_MENSAL",
                  plate,
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#047857]"
            >
              Destravar Tudo Agora · R$ 49,90/mês
              <ArrowRight size={16} weight="bold" />
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/planos?destaque=AUCTION_1&placa=${encodeURIComponent(plate)}${couponParam}`}
                className="rounded-lg border border-white/25 px-3 py-2 text-center text-[11px] font-semibold text-white hover:bg-white/10"
              >
                Só Leilão · R$ 29,90
              </Link>
              <Link
                href={`/planos?destaque=ESSENTIAL_1&placa=${encodeURIComponent(plate)}${couponParam}`}
                className="rounded-lg border border-white/25 px-3 py-2 text-center text-[11px] font-semibold text-white hover:bg-white/10"
              >
                Jurídico · R$ 24,90
              </Link>
            </div>
          </div>
        </div>

        {/* Grid de 6 riscos borrados/bloqueados */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LOCKED_CHECKS.map((item) => (
            <Link
              key={item.title}
              href={`/planos?destaque=SUB_CACADOR_MENSAL&placa=${encodeURIComponent(plate)}${couponParam}`}
              className="group relative overflow-hidden rounded-xl border border-white/15 bg-white/5 p-4 transition hover:border-[#34D399] hover:bg-white/10"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded bg-[#DC2626]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FCA5A5]">
                  {item.urgency}
                </span>
                <LockSimple size={16} weight="fill" className="text-[#FBBF24]" />
              </div>
              <div className="mt-2 font-display text-sm font-bold text-white">{item.title}</div>
              <div className="mt-2 select-none rounded-lg bg-black/40 px-2.5 py-2 font-mono text-[11px] text-[#9CA3AF] blur-[3px]">
                {item.blurredPreview}
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#D1D5DB]">
                <span>{item.riskNote}</span>
                <span className="font-bold text-[#34D399] group-hover:underline">Destravar →</span>
              </div>
            </Link>
          ))}
        </div>

        {/* Captura de Lead WhatsApp/E-mail com Cupom 10% OFF imediato */}
        <div className="rounded-xl border border-[#059669]/50 bg-[#064E3B]/40 p-4">
          {unlockedCoupon ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#A7F3D0]">
                <CheckCircle size={20} weight="fill" className="text-[#34D399]" />
                Cupom <span className="rounded bg-[#059669] px-2 py-0.5 font-mono text-white">{unlockedCoupon}</span> (10% OFF) ativado para a placa {plateMercosul}!
              </div>
              <Link
                href={`/planos?destaque=SUB_CACADOR_MENSAL&placa=${encodeURIComponent(plate)}&cupom=${unlockedCoupon}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#34D399] px-4 py-2 text-xs font-extrabold text-[#0D1117] hover:bg-[#10B981]"
              >
                Usar 10% OFF Agora <ArrowRight size={14} weight="bold" />
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleLeadCapture}
              className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#34D399]">
                  <Tag size={15} weight="fill" />
                  AINDA DECIDINDO? GANHE 10% OFF + ALERTA DESSA PLACA
                </div>
                <p className="text-xs text-[#D1FAE5]">
                  Deixe seu WhatsApp ou e-mail para liberar o cupom <strong>VOLTA10</strong> agora e receber aviso se surgir alerta nessa placa.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="WhatsApp (DDD + número)"
                  className="rounded-lg border border-white/20 bg-white px-3 py-2 text-xs font-semibold text-[#0D1117]"
                />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ou seu e-mail"
                  className="rounded-lg border border-white/20 bg-white px-3 py-2 text-xs font-semibold text-[#0D1117]"
                />
                <button
                  type="submit"
                  disabled={savingLead}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#34D399] px-4 py-2 text-xs font-extrabold text-[#0D1117] hover:bg-[#10B981] disabled:opacity-60"
                >
                  <WhatsappLogo size={16} weight="fill" />
                  {savingLead ? "Liberando..." : "Liberar 10% OFF"}
                </button>
              </div>
              {leadErr && <p className="text-xs font-semibold text-[#FCA5A5]">{leadErr}</p>}
            </form>
          )}
        </div>
      </section>

      {/* Exit-Intent Rescue Modal */}
      {showExitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs no-print"
        >
          <div className="relative w-full max-w-lg rounded-2xl border-2 border-[#DC2626] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowExitModal(false)}
              aria-label="Fechar oferta"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#0D1117]"
            >
              <X size={18} weight="bold" />
            </button>
            <span className="inline-flex items-center gap-1 rounded bg-[#FEF2F2] px-2.5 py-1 font-mono text-[11px] font-extrabold text-[#DC2626]">
              <ShieldWarning size={14} weight="fill" />
              ESPERA — NÃO FECHE SEM CHECAR A PLACA {plateMercosul}
            </span>
            <h3 className="mt-3 font-display text-2xl font-extrabold text-[#0D1117]">
              Leve 10% OFF imediato com o cupom VOLTA10
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
              Um único carro de leilão oculto ou bloqueio judicial no RENAJUD faz você perder <strong>R$ 15.000 a R$ 30.000</strong>. Destrave agora por menos de 0,1% do valor do carro:
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <Link
                href={`/planos?destaque=COMPLETE_1&placa=${encodeURIComponent(plate)}&cupom=VOLTA10`}
                onClick={() => setStoredAffiliateCode("VOLTA10")}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#047857]"
              >
                Dossiê Completo com 10% OFF (R$ 49,41) <ArrowRight size={16} weight="bold" />
              </Link>
              <Link
                href={`/planos?destaque=ESSENTIAL_1&placa=${encodeURIComponent(plate)}&cupom=VOLTA10`}
                onClick={() => setStoredAffiliateCode("VOLTA10")}
                className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#0D1117] px-5 py-2.5 text-xs font-bold text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
              >
                Ou só Checagem Jurídica + Roubo + Renajud por R$ 22,41
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
