"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  DeviceMobile,
  FileText,
  MapPin,
  ShieldCheck,
  SpinnerGap,
} from "@phosphor-icons/react";
import { BRAZIL_IPVA_RULES, getStateIpvaRule } from "@/data/brazil-ipva";
import { FreeTrafficMonetizer } from "@/components/FreeTrafficMonetizer";
import { isValidPlate, normalizePlate } from "@/lib/plate";
import { trackEvent } from "@/lib/client-analytics";

export default function CrlvDebitosPage() {
  const router = useRouter();
  const [uf, setUf] = useState("SP");
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stateRule = getStateIpvaRule(uf);

  async function handleQuickPlate(e: React.FormEvent) {
    e.preventDefault();
    const clean = normalizePlate(plate);
    if (!isValidPlate(clean)) {
      setError("Digite uma placa válida (ex.: BRA2E19 ou ABC1234).");
      return;
    }
    setLoading(true);
    setError(null);
    trackEvent({
      eventType: "SEARCH",
      label: `CRLV & Débitos Placa ${clean}`,
      plate: clean,
      path: "/crlv-debitos",
    });
    try {
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate: clean, tier: "FREE_XRAY", ufOverride: uf }),
      });
      const json = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !json.id) {
        setError(json.error || "Não foi possível consultar agora.");
        setLoading(false);
        return;
      }
      router.push(`/relatorio/${json.id}`);
    } catch {
      setError("Erro de conexão ao consultar placa.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
          <FileText size={15} weight="bold" />
          100% GRÁTIS · 27 ESTADOS + SENATRAN
        </span>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Débitos do Veículo e Emissão do CRLV Digital (CRLV-e)
        </h1>
        <p className="text-base leading-relaxed text-[#4B5563]">
          Consulte IPVA, multas e licenciamento direto no órgão oficial do seu estado e emita o CRLV Digital em PDF (com QR Code válido em todo o Brasil) sem pagar taxa extra de despachante.
        </p>
        <Link href="/situacao-e-restricoes" className="inline-flex font-semibold text-emerald-800 underline">Ver situação e restrições na Senatran →</Link>
      </header>

      {/* Seletor de Estado + Acesso Direto Oficial */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MapPin size={20} weight="bold" className="text-[#059669]" />
              <h2 className="font-display text-xl font-bold text-[#0D1117]">
                1. Selecione o Estado do Registro
              </h2>
            </div>
            <select
              value={uf}
              onChange={(e) => setUf(e.target.value)}
              aria-label="Selecionar estado"
              className="rounded-lg border-2 border-[#0D1117] bg-white px-3.5 py-2 text-sm font-bold text-[#0D1117]"
            >
              {BRAZIL_IPVA_RULES.map((st) => (
                <option key={st.uf} value={st.uf}>
                  {st.uf} — {st.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[11px] text-[#6B7280]">IPVA Carro ({stateRule.uf})</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-[#0D1117]">
                {stateRule.carRatePct}%
              </div>
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[11px] text-[#6B7280]">IPVA Moto ({stateRule.uf})</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-[#0D1117]">
                {stateRule.motoRatePct}%
              </div>
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[11px] text-[#6B7280]">Isenção por idade</div>
              <div className="mt-1 font-mono text-xl font-extrabold text-[#059669]">
                {stateRule.exemptionAgeYears} anos
              </div>
            </div>
          </div>

          <p className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
            <strong>Regra em {stateRule.name}:</strong> {stateRule.exemptionNote}
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <a
              href={stateRule.detranUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-between rounded-lg bg-[#0D1117] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#1F2937]"
            >
              <span>Consultar Débitos Detran {stateRule.uf}</span>
              <ArrowSquareOut size={17} weight="bold" />
            </a>
            <a
              href={stateRule.sefazIpvaUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-between rounded-lg border-2 border-[#0D1117] bg-white px-4 py-3 text-sm font-bold text-[#0D1117] transition hover:bg-[#0D1117] hover:text-white"
            >
              <span>Guia IPVA / SEFAZ {stateRule.uf}</span>
              <ArrowSquareOut size={17} weight="bold" />
            </a>
            <a
              href="https://portalservicos.senatran.serpro.gov.br/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-between rounded-lg bg-[#059669] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#047857]"
            >
              <span>Emitir CRLV-e (Portal SENATRAN)</span>
              <ArrowSquareOut size={17} weight="bold" />
            </a>
            <a
              href="https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-Senatran/sistema-de-notificacao-eletronica-sne"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-between rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] px-4 py-3 text-xs font-bold text-[#0D1117] transition hover:border-[#059669]"
            >
              <span>Desconto de 40% em Multas (SNE)</span>
              <ArrowSquareOut size={16} weight="bold" />
            </a>
          </div>
        </div>

        {/* Caixa rápida: Puxar Raio-X + IPVA estimado pela Placa */}
        <div className="flex flex-col justify-between rounded-xl border-2 border-[#0D1117] bg-[#0D1117] p-6 text-white lg:col-span-5">
          <div className="space-y-3">
            <span className="inline-block rounded bg-[#059669]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#34D399]">
              ESTÁ COMPRANDO ESSE CARRO?
            </span>
            <h2 className="font-display text-2xl font-bold">
              Puxe a placa grátis antes de pagar débitos ou dar sinal
            </h2>
            <p className="text-xs leading-relaxed text-[#D1D5DB]">
              O Detran gratuito NÃO mostra leilão de banco, histórico de KM voltada nem problemas crônicos. Digite a placa para ver o Raio-X + cálculo exato de IPVA em {stateRule.name} ({stateRule.uf}) agora.
            </p>
          </div>

          <form onSubmit={handleQuickPlate} className="mt-5 space-y-3">
            <input
              type="text"
              maxLength={8}
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="ABC1D23"
              aria-label="Placa do veículo"
              className="font-plate w-full rounded-lg border-2 border-white/20 bg-white px-4 py-3 text-xl font-extrabold uppercase tracking-widest text-[#0D1117]"
            />
            {error && <p className="text-xs font-semibold text-[#FCA5A5]">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#047857] disabled:opacity-60"
            >
              {loading ? <SpinnerGap size={18} className="animate-spin" /> : <ArrowRight size={18} weight="bold" />}
              Puxar Raio-X + IPVA {stateRule.uf} Grátis
            </button>
            <div className="flex items-center justify-between pt-1 text-[11px] text-[#9CA3AF]">
              <span>Quer puxar débitos + multas só pela placa?</span>
              <Link href="/planos" className="font-bold text-[#34D399] hover:underline">
                Ver Dossiê Completo →
              </Link>
            </div>
          </form>
        </div>
      </section>

      {/* Monetização direta dos visitantes de CRLV/Débitos (Parcelar Multas/IPVA, Seguro, Vistoria) */}
      <FreeTrafficMonetizer plate={plate} uf={uf} context="CRLV e Debitos" />

      {/* Passo a passo de 2 minutos para emitir o CRLV-e */}
      <section className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex items-center gap-2">
          <DeviceMobile size={22} weight="bold" className="text-[#059669]" />
          <h2 className="font-display text-2xl font-bold text-[#0D1117]">
            Como baixar o CRLV Digital (CRLV-e) oficial grátis em 2 minutos
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          {[
            {
              step: "1",
              title: "Confirme quitação do licenciamento",
              desc: `Pague IPVA, taxa de licenciamento anual e eventuais multas vencidas nos canais oficiais da SEFAZ/Detran ${stateRule.uf}.`,
            },
            {
              step: "2",
              title: "Acesse com sua conta Gov.br",
              desc: "Abra o app Carteira Digital de Trânsito (CDT) ou o Portal de Serviços SENATRAN usando seu CPF e senha Gov.br.",
            },
            {
              step: "3",
              title: "Toque em 'Veículos' → CRLV Digital",
              desc: "Informe o RENAVAM e o código de segurança do CRV (ou selecione o veículo já vinculado automaticamente ao seu CPF).",
            },
            {
              step: "4",
              title: "Exporte em PDF ou imprima em A4",
              desc: "O documento digital com QR Code tem a mesma validade jurídica do antigo papel verde em qualquer blitz no país.",
            },
          ].map((item) => (
            <div key={item.step} className="rounded-xl border border-[#E2E6EA] bg-[#F6F7F8] p-4">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#059669] font-mono text-xs font-bold text-white">
                {item.step}
              </span>
              <h3 className="mt-3 font-display text-base font-bold text-[#0D1117]">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3F4F6] pt-4 text-xs text-[#4B5563]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#065F46]">
            <ShieldCheck size={16} weight="fill" className="text-[#059669]" />
            Dica anti-golpe: na compra de carro usado, confira se o CRLV-e tem o mesmo CPF da conta Pix do vendedor antes de transferir.
          </span>
          <Link
            href={`/ipva/${stateRule.uf.toLowerCase()}`}
            className="inline-flex items-center gap-1 font-bold text-[#059669] hover:underline"
          >
            Ver tabela completa de IPVA {stateRule.uf} <CheckCircle size={14} weight="fill" />
          </Link>
        </div>
      </section>
    </div>
  );
}
