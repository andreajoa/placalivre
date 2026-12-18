"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  ClockCountdown,
  Crown,
  LockSimpleOpen,
  ShieldWarning,
  X,
} from "@phosphor-icons/react";
import { trackEvent } from "@/lib/client-analytics";

interface UpgradeReportModalProps {
  plate: string;
  plateMercosul: string;
  vehicleLabel: string;
  reportId: string;
}

const MODAL_DURATION_SEC = 15;

const UPGRADE_BENEFITS = [
  {
    title: "Passagem por Leilão + Score de Risco",
    desc: "Saiba se veio de banco, seguradora ou frota (pode desvalorizar até 40% na revenda).",
  },
  {
    title: "Indício de Sinistro / Batida / Monta",
    desc: "Pequena, Média ou Grande Monta — evite comprar carro maquiado que não passa em seguro.",
  },
  {
    title: "Bloqueio Judicial (RENAJUD)",
    desc: "Descubra processos judiciais que impedem transferência ou apreendem o carro em blitz.",
  },
  {
    title: "Roubo e Furto (Ativo e Histórico)",
    desc: "Checagem oficial antes de visitar o veículo ou transferir qualquer sinal no Pix.",
  },
  {
    title: "Gravame / Financiamento Ativo",
    desc: "Veja o banco financiador e elimine falsos alarmes de financiamento já quitado.",
  },
  {
    title: "Débitos, Multas e IPVA em Aberto",
    desc: "Valor real das pendências estaduais para descontar direto do preço do vendedor.",
  },
  {
    title: "Histórico de Quilometragem (KM)",
    desc: "Alerta automático de KM voltada/adulterada comparando registros anteriores.",
  },
  {
    title: "Proprietários (PF/PJ / Locadora)",
    desc: "Quantos donos já teve, estados por onde rodou e se foi carro de locadora/frota.",
  },
];

export function UpgradeReportModal({
  plate,
  plateMercosul,
  vehicleLabel,
  reportId,
}: UpgradeReportModalProps) {
  const [open, setOpen] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(MODAL_DURATION_SEC);

  useEffect(() => {
    if (!open) return;
    if (secondsLeft <= 0) {
      setOpen(false);
      return;
    }
    const timer = setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [open, secondsLeft]);

  const progressPct = Math.max(0, Math.round((secondsLeft / MODAL_DURATION_SEC) * 100));
  const upgradeHref = `/planos?destaque=SUB_CACADOR_MENSAL&placa=${encodeURIComponent(plate)}`;

  function handleUpgradeClick(source: string) {
    trackEvent({
      eventType: "CHECKOUT_START",
      label: source,
      target: "SUB_CACADOR_MENSAL",
      plate,
      path: `/relatorio/${reportId}`,
    });
  }

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upgrade-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-5 no-print"
        >
          <div className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border-2 border-[#0D1117] bg-white shadow-2xl">
            {/* Barra de contagem regressiva de 15 segundos */}
            <div className="h-1.5 w-full bg-[#E5E7EB]">
              <div
                className="h-full bg-[#059669] transition-all duration-1000 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Cabeçalho */}
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E6EA] bg-[#0D1117] px-5 py-4 text-white">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-white">
                    <ShieldWarning size={13} weight="fill" />
                    ATENÇÃO ANTES DE COMPRAR
                  </span>
                  <span className="font-mono text-xs font-bold text-[#34D399]">
                    {plateMercosul} · {vehicleLabel}
                  </span>
                </div>
                <h2
                  id="upgrade-modal-title"
                  className="font-display text-xl font-extrabold leading-tight sm:text-2xl"
                >
                  Quer saber TUDO desse carro antes de dar sinal?
                </h2>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  title="Este aviso fecha automaticamente"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-[#FBBF24]"
                >
                  <ClockCountdown size={15} weight="bold" />
                  {secondsLeft}s
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar aviso"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
                >
                  <X size={17} weight="bold" />
                </button>
              </div>
            </div>

            {/* Conteúdo rolável */}
            <div className="space-y-4 overflow-y-auto px-5 py-4">
              <p className="text-xs leading-relaxed text-[#374151] sm:text-sm">
                O seu <strong>Raio-X grátis</strong> (FIPE, crônicos, consumo e IPVA) já está liberado logo atrás. Mas existem <strong>8 riscos ocultos</strong> que o Detran grátis não mostra e que você destrava na hora ao assinar:
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {UPGRADE_BENEFITS.map((item) => (
                  <div
                    key={item.title}
                    className="flex items-start gap-2 rounded-lg border border-[#E2E6EA] bg-[#F9FAFB] p-2.5"
                  >
                    <CheckCircle
                      size={17}
                      weight="fill"
                      className="mt-0.5 shrink-0 text-[#059669]"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#0D1117]">{item.title}</div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#4B5563]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Destaque de oferta da assinatura */}
              <div className="rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#064E3B]">
                    <Crown size={18} weight="fill" className="text-[#059669]" />
                    Clube Caçador — R$ 49,90/mês (Cancele em 1 clique)
                  </div>
                  <span className="rounded bg-[#059669] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                    R$ 15 ABAIXO DA OLHO NO CARRO
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#065F46]">
                  Pague por <strong>Pix Automático</strong> (autorize 1x no seu banco para renovar todo mês) ou <strong>Cartão</strong>. Inclui <strong>1 Dossiê Completo Blindado + 1 Checagem Jurídica</strong> todo mês, consultas extras por R$ 39,90 e monitoramento de 2 placas.
                </p>
              </div>
            </div>

            {/* Rodapé de ações */}
            <div className="flex flex-col gap-2 border-t border-[#E2E6EA] bg-[#F6F7F8] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-[#4B5563] underline hover:text-[#0D1117]"
              >
                Fechar agora e continuar lendo o grátis ({secondsLeft}s)
              </button>

              <Link
                href={upgradeHref}
                onClick={() => handleUpgradeClick("Pop-up 15s Upgrade Assinar")}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#047857]"
              >
                <LockSimpleOpen size={17} weight="bold" />
                Fazer Upgrade e Assinar Agora
                <ArrowRight size={16} weight="bold" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Depois que o pop-up fecha (em 15s ou manualmente), fica APENAS o botão fixo de upgrade */}
      {!open && (
        <div className="fixed bottom-4 right-4 z-40 no-print">
          <Link
            href={upgradeHref}
            onClick={() => handleUpgradeClick("Botão Fixo Pós-Popup Upgrade")}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#059669] bg-[#0D1117] px-5 py-3 text-xs font-extrabold text-white shadow-xl transition hover:scale-[1.02] hover:bg-[#059669] sm:text-sm"
          >
            <Crown size={18} weight="fill" className="text-[#34D399]" />
            <span>Fazer Upgrade e Assinar</span>
            <ArrowRight size={15} weight="bold" />
          </Link>
        </div>
      )}
    </>
  );
}
