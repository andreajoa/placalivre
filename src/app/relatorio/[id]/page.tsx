"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowsClockwise,
  CheckCircle,
  Copy,
  Database,
  GasPump,
  LockSimple,
  Printer,
  ShareNetwork,
  ShieldWarning,
  WarningOctagon,
  Wrench,
} from "@phosphor-icons/react";
import { SemaforoGauge } from "@/components/SemaforoGauge";
import type { FullVehicleReportPayload } from "@/lib/providers/types";
import { trackEvent } from "@/lib/client-analytics";

interface StoredReportResponse {
  report: {
    id: string;
    shareToken: string;
    plate: string;
    tier: string;
    payload: FullVehicleReportPayload;
    createdAt: string;
  };
}

export default function RelatorioPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<StoredReportResponse["report"] | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/vehicle/report/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: StoredReportResponse | null) => {
        if (active && json?.report) setData(json.report);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  }

  async function handleRefreshDynamic() {
    if (!data) return;
    setRefreshing(true);
    trackEvent({ eventType: "CLICK", label: "Atualizar Restrições Hoje", plate: data.plate, path: `/relatorio/${data.id}` });
    try {
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: data.plate,
          tier: "REFRESH_DYNAMIC",
          forceRefreshShort: true,
        }),
      });
      const json = (await res.json()) as { id?: string; requiresPayment?: boolean };
      if (json.id) {
        router.push(`/relatorio/${json.id}`);
      } else if (json.requiresPayment) {
        router.push(`/planos?destaque=ESSENTIAL_1&placa=${data.plate}`);
      }
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-44 animate-pulse rounded-xl bg-[#E5E7EB]" />
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-36 animate-pulse rounded-xl bg-[#E5E7EB]" />
          <div className="h-36 animate-pulse rounded-xl bg-[#E5E7EB]" />
          <div className="h-36 animate-pulse rounded-xl bg-[#E5E7EB]" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0D1117]">Relatório não encontrado</h1>
        <p className="mt-2 text-sm text-[#4B5563]">Faça uma nova consulta gratuita pela placa.</p>
        <Link href="/consultar" className="mt-6 inline-block rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white">
          Consultar outra placa
        </Link>
      </div>
    );
  }

  const r = data.payload;
  const maxFipe = Math.max(...r.basic.fipeHistory.map((h) => h.valueBrl), r.basic.fipeValueBrl);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Barra Superior de Ações */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-white p-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-plate rounded-lg border-2 border-[#0D1117] bg-white px-3 py-1 text-lg font-extrabold text-[#0D1117]">
            {r.plateMercosul}
          </span>
          <div>
            <div className="font-display text-lg font-bold text-[#0D1117]">
              {r.basic.brand} {r.basic.model} {r.basic.yearModel}
            </div>
            <div className="text-xs text-[#6B7280]">
              {r.basic.version} · {r.basic.color} · {r.basic.city}/{r.basic.uf}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText("share", `${window.location.origin}/relatorio/${data.shareToken}`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#0D1117] hover:border-[#0D1117]"
          >
            <ShareNetwork size={15} weight="bold" />
            {copiedKey === "share" ? "Link copiado!" : "Compartilhar"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#0D1117] hover:border-[#0D1117]"
          >
            <Printer size={15} weight="bold" />
            Imprimir / PDF
          </button>
          <button
            type="button"
            onClick={handleRefreshDynamic}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1117] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
          >
            <ArrowsClockwise size={15} weight="bold" className={refreshing ? "animate-spin" : ""} />
            Atualizar hoje
          </button>
        </div>
      </div>

      {/* Aviso transparente sobre Cache / Modo Demonstração */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E6EA] bg-white px-4 py-2.5 text-xs text-[#4B5563]">
        <span className="inline-flex items-center gap-1.5">
          <Database size={15} weight="bold" className="text-[#059669]" />
          {r.cacheMeta.cachedLayersUsed.length > 0
            ? `Cache inteligente reaproveitado (${r.cacheMeta.cachedLayersUsed.join(", ")}) — entrega instantânea.`
            : "Consulta fresca salva no cache permanente para futuras verificações."}
        </span>
        {r.cacheMeta.isDemoBureau && (
          <span className="rounded bg-[#FFFBEB] px-2 py-0.5 font-semibold text-[#92400E]">
            Modo prévia nos birôs (plugue Direct Data / AnyCar no .env para dados oficiais ao vivo)
          </span>
        )}
      </div>

      {/* SEMÁFORO HUMANO IA */}
      <SemaforoGauge
        signal={r.verdict.signal}
        score={r.verdict.score}
        headline={r.verdict.headline}
        summary={r.verdict.plainSummary}
        fairPriceBrl={r.verdict.recommendedFairPriceBrl}
        fipeBrl={r.basic.fipeValueBrl}
      />

      {/* PRINCIPAIS ALERTAS + CAÇADOR DE FALSOS POSITIVOS */}
      {(r.verdict.topRisks.length > 0 || r.verdict.falsePositiveWarnings.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {r.verdict.topRisks.map((risk, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 print-card ${
                risk.severity === "VERMELHO"
                  ? "border-[#FECACA] bg-[#FEF2F2]"
                  : "border-[#FDE68A] bg-[#FFFBEB]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-[#0D1117]">
                  {risk.severity === "VERMELHO" ? (
                    <WarningOctagon size={18} weight="fill" className="text-[#DC2626]" />
                  ) : (
                    <ShieldWarning size={18} weight="fill" className="text-[#D97706]" />
                  )}
                  {risk.title}
                </div>
                {risk.impactBrl ? (
                  <span className="font-mono text-xs font-bold text-[#991B1B]">
                    -R$ {risk.impactBrl.toLocaleString("pt-BR")}
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">{risk.explanation}</p>
            </div>
          ))}
          {r.verdict.falsePositiveWarnings.map((fp, idx) => (
            <div key={idx} className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 print-card">
              <div className="flex items-center gap-2 text-sm font-bold text-[#065F46]">
                <CheckCircle size={18} weight="fill" className="text-[#059669]" />
                Falso Alarme Desmistificado
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#065F46]">{fp}</p>
            </div>
          ))}
        </div>
      )}

      {/* CAMADA BIRÔ OFICIAL (Leilão, Sinistro, Roubo, Renajud, Gravame, Multas, Proprietários, KM) */}
      {r.medium || r.short ? (
        <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6 print-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#0D1117]">
              Dossiê Oficial Jurídico, Leilão, Sinistro & Débitos
            </h2>
            <span className="rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#047857]">
              {r.tier === "COMPLETE" ? "Dossiê Completo Blindado" : "Checagem Jurídica"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {r.short && (
              <>
                <div className={`rounded-lg border p-4 ${r.short.theft.activeAlert ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Roubo e Furto</div>
                  <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                    {r.short.theft.activeAlert ? "ALERTA ATIVO" : "Nada Consta"}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.short.theft.plainNote}</p>
                </div>

                <div className={`rounded-lg border p-4 ${r.short.renajud.hasBlock ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Renajud (Justiça)</div>
                  <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                    {r.short.renajud.hasBlock ? `${r.short.renajud.blocksCount} Bloqueio(s) Ativo(s)` : "Livre na Justiça"}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.short.renajud.plainNote}</p>
                </div>

                <div className={`rounded-lg border p-4 ${r.short.debts.totalDebtsBrl > 0 ? "border-[#D97706] bg-[#FFFBEB]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Débitos, Multas & IPVA</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#0D1117]">
                    R$ {r.short.debts.totalDebtsBrl.toFixed(2).replace(".", ",")}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.short.debts.plainNote}</p>
                </div>
              </>
            )}

            {r.medium && (
              <>
                <div className={`rounded-lg border p-4 ${r.medium.auction.hasAuction ? "border-[#D97706] bg-[#FFFBEB]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Histórico de Leilão</div>
                  <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                    {r.medium.auction.hasAuction
                      ? `Sim · ${r.medium.auction.category || "Registrado"} (Score ${r.medium.auction.riskScore})`
                      : "Sem Passagem por Leilão"}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.medium.auction.plainNote}</p>
                  {r.medium.auction.auctioneer && (
                    <p className="mt-1 font-mono text-[11px] text-[#6B7280]">
                      {r.medium.auction.auctioneer} · {r.medium.auction.lotNumber} ({r.medium.auction.date})
                    </p>
                  )}
                </div>

                <div className={`rounded-lg border p-4 ${r.medium.sinistro.hasSinistro ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Indício de Sinistro / Batida</div>
                  <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                    {r.medium.sinistro.hasSinistro ? r.medium.sinistro.severity || "Registrado" : "Sem Sinistro"}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.medium.sinistro.plainNote}</p>
                </div>

                <div className={`rounded-lg border p-4 ${r.medium.gravame.status === "ATIVO" ? "border-[#D97706] bg-[#FFFBEB]" : "border-[#E2E6EA]"}`}>
                  <div className="text-xs font-bold uppercase text-[#6B7280]">Gravame (Financiamento)</div>
                  <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                    {r.medium.gravame.status}
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">{r.medium.gravame.plainNote}</p>
                </div>
              </>
            )}
          </div>

          {/* Linha do Tempo de KM */}
          {r.medium && r.medium.kmHistory.length > 0 && (
            <div className={`rounded-lg border p-4 ${r.medium.kmTamperingAlert ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA] bg-[#F6F7F8]"}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-[#0D1117]">
                  Linha do Tempo de Quilometragem (KM)
                </span>
                {r.medium.kmTamperingAlert && (
                  <span className="rounded bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">
                    ALERTA DE KM VOLTADA
                  </span>
                )}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {r.medium.kmHistory.map((k, i) => (
                  <div key={i} className="rounded bg-white px-3 py-2 text-xs border border-[#E2E6EA]">
                    <div className="font-mono font-bold text-[#0D1117]">{k.km.toLocaleString("pt-BR")} km</div>
                    <div className="text-[#6B7280]">{k.date} · {k.source}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        /* PAYWALL TRANSPARENTE PARA DESTRAVAR LEILÃO + SINISTRO + RENAJUD + MULTAS */
        <section className="rounded-xl border-2 border-[#0D1117] bg-[#0D1117] p-6 text-white no-print">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669]/20 px-2.5 py-1 text-xs font-bold text-[#34D399]">
                <LockSimple size={14} weight="bold" />
                CAMADA OFICIAL DE BIRÔS (LEILÃO, SINISTRO, RENAJUD, GRAVAME E MULTAS)
              </div>
              <h2 className="font-display text-2xl font-bold">
                Quer saber se a placa {r.plateMercosul} já foi de leilão, bateu ou está bloqueada?
              </h2>
              <p className="text-sm text-[#D1D5DB]">
                Todo o Raio-X abaixo (FIPE, crônicos, peças, TCO, consumo e perguntas) já é 100% grátis. Para puxar os birôs oficiais de Leilão + Sinistro + Renajud + Multas, assine o Clube Caçador por <strong>R$ 44,90/mês</strong> (R$ 20 mais barato que a Olho no Carro!) ou faça avulso no Pix.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <Link
                href={`/planos?destaque=SUB_CACADOR_MENSAL&placa=${r.plate}`}
                className="rounded-lg bg-[#059669] px-5 py-3 text-center text-sm font-bold text-white hover:bg-[#047857]"
              >
                Destravar por R$ 44,90/mês
              </Link>
              <Link
                href={`/planos?destaque=ESSENTIAL_1&placa=${r.plate}`}
                className="rounded-lg border border-white/25 px-5 py-2.5 text-center text-xs font-semibold text-white hover:bg-white/10"
              >
                Só Jurídico (Roubo/Gravame/Renajud) · R$ 19,90
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* FIPE + CURVA 12 MESES + TCO MENSAL */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6 print-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">Tabela FIPE & Curva 12 Meses</h2>
            <span className="font-mono text-xs text-[#6B7280]">Cód. {r.basic.fipeCode || "N/D"}</span>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-[#059669]">
            R$ {r.basic.fipeValueBrl.toLocaleString("pt-BR")}
          </div>
          <p className="text-xs text-[#6B7280]">
            Variação estimada em 12 meses: {r.depreciation12mPct}% · Liquidez: {r.liquidityScore}/100 · Seguro: {r.insuranceScore}/100
          </p>

          <div className="mt-5 flex items-end gap-2 h-36 pt-4">
            {r.basic.fipeHistory.map((pt, idx) => {
              const heightPct = Math.max(25, Math.round((pt.valueBrl / maxFipe) * 100));
              const isLast = idx === r.basic.fipeHistory.length - 1;
              return (
                <div key={pt.month} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="font-mono text-[10px] text-[#4B5563]">
                    {(pt.valueBrl / 1000).toFixed(1)}k
                  </span>
                  <div
                    className={`w-full rounded-t-md ${isLast ? "bg-[#059669]" : "bg-[#CBD5E1]"}`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[10px] font-medium text-[#6B7280]">{pt.month}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6 print-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Quanto custa manter por mês ({r.tco.ufName})
            </h2>
            <a
              href={r.tco.detranUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-semibold text-[#059669] hover:underline"
            >
              Detran {r.tco.uf} ↗
            </a>
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-[#0D1117]">
            R$ {r.tco.totalMonthlyCashBrl.toLocaleString("pt-BR")}
            <span className="text-sm font-normal text-[#6B7280]">/mês (1.000 km)</span>
          </div>
          <p className="text-xs text-[#6B7280]">{r.tco.ipvaExemptReason}</p>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[#6B7280]">IPVA {r.tco.uf} ({r.tco.ipvaRatePct}%)</div>
              <div className="mt-0.5 font-mono text-sm font-bold">
                R$ {r.tco.ipvaMonthlyBrl.toFixed(0)}/mês (R$ {r.tco.ipvaAnnualBrl.toLocaleString("pt-BR")}/ano)
              </div>
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[#6B7280]">Combustível / Energia</div>
              <div className="mt-0.5 font-mono text-sm font-bold">R$ {r.tco.fuelMonthlyBrl.toFixed(0)}/mês</div>
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[#6B7280]">Seguro estimado</div>
              <div className="mt-0.5 font-mono text-sm font-bold">R$ {r.tco.insuranceMonthlyBrl.toFixed(0)}/mês</div>
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-3">
              <div className="text-[#6B7280]">Manutenção preventiva</div>
              <div className="mt-0.5 font-mono text-sm font-bold">R$ {r.tco.maintenanceMonthlyBrl.toFixed(0)}/mês</div>
            </div>
          </div>
        </div>
      </div>

      {/* PROBLEMAS CRÔNICOS + CESTA DE PEÇAS + INMETRO + CHASSI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7 print-card">
          <div className="flex items-center gap-2">
            <Wrench size={20} weight="bold" className="text-[#059669]" />
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Pontos Crônicos Conhecidos do {r.basic.model}
            </h2>
          </div>
          {r.chronicIssues.length === 0 ? (
            <p className="text-sm text-[#4B5563]">
              Nenhum problema crônico grave catalogado para este modelo — siga a revisão preventiva normal.
            </p>
          ) : (
            <div className="space-y-3">
              {r.chronicIssues.map((c, i) => (
                <div key={i} className="rounded-lg border border-[#E2E6EA] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#0D1117]">{c.title}</span>
                    <span className="rounded bg-[#F3F4F6] px-2 py-0.5 font-mono text-[11px] font-semibold">
                      {c.estimatedRepairBrl}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#4B5563]">{c.plainExplanation}</p>
                  <p className="mt-1.5 text-xs font-semibold text-[#047857]">
                    Como testar na hora: <span className="font-normal text-[#374151]">{c.howToCheck}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-5 print-card">
          <div>
            <div className="flex items-center gap-2">
              <GasPump size={18} weight="bold" className="text-[#059669]" />
              <h2 className="font-display text-lg font-bold text-[#0D1117]">Ficha, Consumo & Chassi</h2>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                <dt className="text-[#6B7280]">Chassi (VIN)</dt>
                <dd className="font-mono font-bold text-[#0D1117]">{r.basic.vin || "Disponível no Dossiê"}</dd>
              </div>
              {r.vinDecoded?.valid && (
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Fábrica / Origem</dt>
                  <dd className="font-semibold text-[#0D1117]">{r.vinDecoded.manufacturer}</dd>
                </div>
              )}
              {r.inmetro && (
                <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                  <dt className="text-[#6B7280]">Consumo INMETRO (Nota {r.inmetro.grade})</dt>
                  <dd className="font-mono font-bold text-[#059669]">
                    {r.inmetro.electricRangeKm
                      ? `${r.inmetro.electricRangeKm} km autonomia`
                      : `${r.inmetro.cityGasKmL} cid / ${r.inmetro.highwayGasKmL} est`}
                  </dd>
                </div>
              )}
              <div className="pt-1">
                <dt className="font-semibold text-[#0D1117]">Onde conferir o chassi e motor:</dt>
                <dd className="mt-0.5 text-[#4B5563]">{r.locatorGuide}</dd>
              </div>
            </dl>
          </div>

          {r.partsBasket.length > 0 && (
            <div className="border-t border-[#E2E6EA] pt-4">
              <h3 className="mb-2.5 text-sm font-bold text-[#0D1117]">Cesta de Peças Principais</h3>
              <div className="space-y-1.5 text-xs">
                {r.partsBasket.slice(0, 5).map((p, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="text-[#4B5563]">{p.name}</span>
                    <span className="font-mono font-bold text-[#0D1117]">R$ {p.avgPriceBrl.toLocaleString("pt-BR")}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PERGUNTAS AO VENDEDOR + CARTA DE NEGOCIAÇÃO WHATSAPP */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print-card">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#0D1117]">
            Perguntas prontas para mandar ao vendedor
          </h2>
          <ul className="mt-3 space-y-2.5 text-sm text-[#374151]">
            {r.verdict.questionsForSeller.map((q, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] font-mono text-xs font-bold text-[#047857]">
                  {idx + 1}
                </span>
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0D1117]">
              Mensagem pronta de negociação (WhatsApp)
            </h2>
            <div className="mt-3 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm leading-relaxed text-[#065F46]">
              {r.verdict.negotiationScript}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={() => copyText("script", r.verdict.negotiationScript)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#047857]"
            >
              <Copy size={15} weight="bold" />
              {copiedKey === "script" ? "Mensagem copiada!" : "Copiar mensagem de negociação"}
            </button>
            <Link
              href={`/copiloto-vistoria?placa=${r.plate}`}
              className="inline-flex items-center gap-2 rounded-lg border border-[#0D1117] px-4 py-2.5 text-xs font-bold text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
            >
              Ir para Vistoria Presencial
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
