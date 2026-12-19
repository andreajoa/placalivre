"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowsClockwise,
  CarProfile,
  CheckCircle,
  Copy,
  Database,
  FileText,
  GasPump,
  MagnifyingGlass,
  Printer,
  QrCode,
  ShareNetwork,
  ShieldCheck,
  ShieldWarning,
  Star,
  UsersThree,
  WarningOctagon,
  Wrench,
} from "@phosphor-icons/react";
import { EditaisPRF } from "@/components/EditaisPRF";
import { permiteSemaforo, mensagemParcial } from "@/lib/cobertura-relatorio";
import { FreeTrafficMonetizer } from "@/components/FreeTrafficMonetizer";
import { LockedRiskPreviewAndLead } from "@/components/LockedRiskPreviewAndLead";
import { OwnerReviewForm } from "@/components/OwnerReviewForm";
import { SemaforoGauge } from "@/components/SemaforoGauge";
import { UpgradeReportModal } from "@/components/UpgradeReportModal";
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
  const [completaDisponivel, habilitar] = useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    fetch("/api/vehicle/disponibilidade",{signal:ctrl.signal,cache:"no-store"})
      .then(res=>res.ok?res.json():null)
      .then(d=>habilitar(d?.camadas?.COMPLETE===true))
      .catch(()=>{});
    return ()=>ctrl.abort();
  },[]);
  const [refreshing, setRefreshing] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [creatingSeal, setCreatingSeal] = useState(false);
  const [sealUrl, setSealUrl] = useState<string | null>(null);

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

  // Índice instantâneo para a barra "Pesquisar item na consulta"
  const searchableItems = useMemo(() => {
    if (!data) return [];
    const r = data.payload;
    const rows: Array<{ section: string; label: string; value: string; anchor: string }> = [
      {
        section: "Informações Gerais",
        label: "Veículo, Ano, Cor e Cidade",
        value: `${r.basic.brand} ${r.basic.model} ${r.basic.version} ${r.basic.yearFab}/${r.basic.yearModel} · ${r.basic.color} · ${r.basic.city}/${r.basic.uf}`,
        anchor: "#bloco-gerais",
      },
      {
        section: "Informações Gerais",
        label: "Tabela FIPE Atual",
        value: !(r.basic.fipeValueBrl>0) ? "Não informada" : `R$ ${r.basic.fipeValueBrl.toLocaleString("pt-BR")} (Cód. ${r.basic.fipeCode || "N/D"}${typeof r.depreciation12mPct === "number" ? ` · variação real ${r.depreciation12mPct}%` : ""})`,
        anchor: "#bloco-gerais",
      },
      {
        section: "Identificação",
        label: "Chassi (VIN) e Localizador",
        value: `${r.basic.vin || "Sob consulta"} · ${r.locatorGuide}`,
        anchor: "#bloco-identificacao",
      },
    ];

    if (r.inmetro) {
      rows.push({
        section: "Condição Técnica",
        label: `Consumo Oficial INMETRO (Nota ${r.inmetro.grade})`,
        value: r.inmetro.electricRangeKm
          ? `${r.inmetro.electricRangeKm} km autonomia`
          : `${r.inmetro.cityGasKmL} km/l cidade · ${r.inmetro.highwayGasKmL} km/l estrada`,
        anchor: "#bloco-tecnica",
      });
    }

    if (r.short) {
      rows.push(
        {
          section: "Situação Legal",
          label: "Roubo e Furto",
          value: `${r.short.theft.activeAlert == null ? (r.short.theft.historicalAlert ? "Registro encontrado · confirme no Sinesp" : "Alerta atual não verificado") : r.short.theft.activeAlert ? "ALERTA ATIVO" : "Sem alerta na fonte consultada"} — ${r.short.theft.plainNote}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Renajud (Bloqueios Judiciais)",
          value: `${r.short.renajud.hasBlock ? `${r.short.renajud.blocksCount} bloqueio(s)` : "Sem bloqueio informado pela fonte"} — ${r.short.renajud.plainNote}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Débitos, Multas e IPVA Estadual",
          value: typeof r.short.debts.totalDebtsBrl==="number" ? `R$ ${r.short.debts.totalDebtsBrl.toFixed(2).replace(".", ",")} — ${r.short.debts.plainNote}` : "Consulte os débitos no Detran ou na Sefaz",
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Restrições Administrativas Detran",
          value: r.short.adminRestrictions.hasRestriction
            ? r.short.adminRestrictions.items.join(", ")
            : "Restrições administrativas não confirmadas",
          anchor: "#bloco-legal",
        }
      );
    }

    if (r.medium) {
      rows.push(
        {
          section: "Situação Legal",
          label: "Histórico de Leilão e Score",
          value: `${r.medium.auction.hasAuction ? `Sim (${r.medium.auction.category || "Registrado"})` : "Histórico inconclusivo"} — ${r.medium.auction.plainNote}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Indício de Sinistro / Batida / Monta",
          value: `${r.medium.sinistro.hasSinistro ? r.medium.sinistro.severity || "Registrado" : "Sinistro não confirmado"} — ${r.medium.sinistro.plainNote}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Gravame / Financiamento (SNG/B3)",
          value: `${r.medium.gravame.status} — ${r.medium.gravame.plainNote}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Situação Legal",
          label: "Histórico de Proprietários (PF/PJ e UFs)",
          value: !r.medium.owners.totalOwners ? "Não informado" : `${r.medium.owners.totalOwners} dono(s) · ${r.medium.owners.hasCompanyOwner ? "Já teve dono PJ/empresa" : "Apenas PF"} · UFs: ${r.medium.owners.statesHistory.join(", ")}`,
          anchor: "#bloco-legal",
        },
        {
          section: "Condição Técnica",
          label: "Histórico de Quilometragem (KM)",
          value:
            r.medium.kmHistory.length > 0
              ? `${r.medium.kmTamperingAlert ? "ALERTA DE KM VOLTADA · " : ""}${r.medium.kmHistory.map((k) => `${k.date}: ${k.km.toLocaleString("pt-BR")} km`).join(" → ")}`
              : "Sem histórico para comparação",
          anchor: "#bloco-legal",
        }
      );
    }

    for (const c of r.chronicIssues) {
      rows.push({
        section: "Condição Técnica",
        label: `Problema Crônico: ${c.title}`,
        value: `${c.estimatedRepairBrl} — ${c.plainExplanation}`,
        anchor: "#bloco-tecnica",
      });
    }

    for (const rc of r.openRecalls) {
      rows.push({
        section: "Condição Técnica",
        label: `Recall SENATRAN (${rc.year}) — ${rc.component}`,
        value: `${rc.risk} (anos ${rc.affectedYears})`,
        anchor: "#bloco-tecnica",
      });
    }

    for (const p of r.partsBasket) {
      rows.push({
        section: "Condição Técnica",
        label: `Peça: ${p.name}`,
        value: `R$ ${p.avgPriceBrl.toLocaleString("pt-BR")} (${p.intervalNote})`,
        anchor: "#bloco-tecnica",
      });
    }

    return rows;
  }, [data]);

  const searchHits = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return [];
    return searchableItems
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.value.toLowerCase().includes(q) ||
          it.section.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [itemSearch, searchableItems]);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  }

  async function handleRefreshDynamic() {
    if (!data) return;
    setRefreshing(true);
    trackEvent({
      eventType: "CLICK",
      label: "Atualizar Restrições Hoje",
      plate: data.plate,
      path: `/relatorio/${data.id}`,
    });
    try {
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: data.plate,
          tier: "ESSENTIAL",
          forceRefreshShort: true,
        }),
      });
      const json = (await res.json()) as { id?: string; job?:string; requiresPayment?: boolean };
      if(json.job){router.push("/consultar?checkout=success&orderId="+encodeURIComponent(json.job));return}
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
        <Link
          href="/consultar"
          className="mt-6 inline-block rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white"
        >
          Consultar outra placa
        </Link>
      </div>
    );
  }

  const r = data.payload;
  const semaforo = permiteSemaforo(r);
  const maxFipe = Math.max(...r.basic.fipeHistory.map((h) => h.valueBrl), r.basic.fipeValueBrl);

  const hasLegalIssues = Boolean(
    r.short?.theft.activeAlert || r.short?.theft.historicalAlert ||
      r.short?.renajud.hasBlock ||
      r.short?.adminRestrictions.hasRestriction ||
      (r.short?.debts.totalDebtsBrl ?? 0) > 0 ||
      r.medium?.auction.hasAuction ||
      r.medium?.sinistro.hasSinistro ||
      r.medium?.gravame.status === "ATIVO" ||
      r.medium?.kmTamperingAlert
  );

  const hasTechnicalAlerts =
    r.openRecalls.length > 0 ||
    (r.medium?.recallsBureau?.some((rc) => rc.status === "PENDENTE") ?? false) ||
    r.chronicIssues.some((c) => c.severity === "ALTO");

  const ownerReviews = r.ownerReviews || [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Pop-up 15s de Upgrade (fecha sozinho em 15s e deixa apenas o botão fixo para assinar) */}
      {completaDisponivel && !r.cacheMeta.isDemoBureau && !r.medium && !r.short && (
        <UpgradeReportModal
          plate={r.plate}
          plateMercosul={r.plateMercosul}
          vehicleLabel={`${r.basic.brand} ${r.basic.model} ${r.basic.yearModel}`}
          reportId={data.id}
        />
      )}

      {/* Barra Superior de Ações */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-white p-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-plate rounded-lg border-2 border-[#0D1117] bg-white px-3 py-1 text-lg font-extrabold text-[#0D1117]">
            {r.plateMercosul}
          </span>
          <div>
            <h1 className="font-display text-lg font-bold text-[#0D1117]">
              {r.basic.brand} {r.basic.model} {r.basic.yearModel}
            </h1>
            <div className="text-xs text-[#6B7280]">
              {r.basic.version} · {r.basic.color} · {r.basic.city}/{r.basic.uf}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/situacao-e-restricoes" target="_blank" rel="noreferrer" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-900 hover:underline">Conferir restrições na Senatran ↗</Link>
          <button
            type="button"
            disabled={creatingSeal || r.cacheMeta.isDemoBureau}
            onClick={async () => {
              setCreatingSeal(true);
              try {
                const res = await fetch("/api/seal/create", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    reportId: data.id,
                    dealerName: "Anunciante",
                  }),
                });
                const json = (await res.json()) as { publicUrl?: string };
                if (res.ok && json.publicUrl) {
                  setSealUrl(json.publicUrl);
                  trackEvent({
                    eventType: "TOOL_USE",
                    label: `Gerou Selo QR Code ${r.plate}`,
                    plate: r.plate,
                  });
                }
              } finally {
                setCreatingSeal(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#059669] bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#047857] hover:bg-[#059669] hover:text-white"
          >
            <QrCode size={15} weight="bold" />
            {creatingSeal ? "Gerando..." : "Selo QR Anúncio"}
          </button>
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
          {completaDisponivel && <button
            type="button"
            onClick={handleRefreshDynamic}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1117] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1F2937]"
          >
            <ArrowsClockwise size={15} weight="bold" className={refreshing ? "animate-spin" : ""} />
            Atualizar hoje
          </button>}
        </div>
      </div>

      {/* Selo QR Code gerado para anúncio OLX/Webmotors */}
      {sealUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-4 no-print">
          <div className="text-xs text-[#065F46]">
            <strong className="block text-sm text-[#064E3B]">
              QR Code do relatório pronto para seu anúncio
            </strong>
            O QR Code identifica o relatório. Ele não certifica a procedência do veículo.
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={sealUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Abrir Selo + QR Code
            </a>
            <button
              type="button"
              onClick={() => copyText("seal", sealUrl)}
              className="rounded-lg border border-[#065F46] bg-white px-3 py-2 text-xs font-bold text-[#065F46]"
            >
              {copiedKey === "seal" ? "Link copiado!" : "Copiar link do selo"}
            </button>
          </div>
        </div>
      )}

      {r.cacheMeta.isDemoBureau && (
        <div className="rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 text-sm font-semibold text-[#92400E]">
          EXEMPLO FICTÍCIO — esta placa não é de um carro real. O relatório abaixo só mostra como as informações são
          organizadas; nenhum dado é de consulta real.
        </div>
      )}

      {/* Aviso transparente sobre Cache */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E6EA] bg-white px-4 py-2.5 text-xs text-[#4B5563]">
        <span className="inline-flex items-center gap-1.5">
          <Database size={15} weight="bold" className="text-[#059669]" />
          {r.cacheMeta.cachedLayersUsed.length > 0
            ? `Cache inteligente reaproveitado (${r.cacheMeta.cachedLayersUsed.join(", ")}) — entrega instantânea.`
            : "Consulta fresca salva no cache permanente para futuras verificações."}
        </span>

      </div>

      {/* SEMÁFORO HUMANO IA */}
      {semaforo ? <SemaforoGauge
        signal={r.verdict.signal}
        score={r.verdict.score}
        headline={r.verdict.headline}
        summary={r.verdict.plainSummary}
        fairPriceBrl={r.verdict.recommendedFairPriceBrl}
        fipeBrl={r.basic.fipeValueBrl}
      /> : !r.cacheMeta.isDemoBureau && <section className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm">
        <h2 className="text-lg font-bold">Consulta parcial</h2>
        <p>Este relatório não permite confirmar a segurança da compra. Um campo ausente não significa que o veículo esteja livre de pendências.</p>
        {!r.short&&<p>Roubo, furto, bloqueios judiciais e débitos não foram verificados.</p>}
        {!r.medium&&<p>Gravame, histórico de leilão e sinistro não foram verificados.</p>}
        <div className="flex flex-wrap gap-4 font-bold text-emerald-900 underline">
          <Link href="/situacao-e-restricoes">Senatran e Sinesp</Link>
          <Link href="/crlv-debitos">IPVA e multas por estado</Link>
          <Link href="/planos">Consultas disponíveis</Link>
        </div>
      </section>}

      {/* BARRA "PESQUISAR ITEM NA CONSULTA" + ATALHOS DOS 5 BLOCOS */}
      <div className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-4 no-print">
        <div className="relative">
          <MagnifyingGlass
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7280]"
          />
          <input
            type="text"
            value={itemSearch}
            onChange={(e) => setItemSearch(e.target.value)}
            placeholder="Pesquisar item na consulta (ex.: leilão, sinistro, gravame, renajud, recall, km, chassi, IPVA, peça)..."
            className="w-full rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] py-2.5 pl-10 pr-4 text-sm text-[#0D1117] focus:border-[#059669] focus:bg-white focus:outline-none"
          />
        </div>

        {itemSearch.trim() ? (
          <div className="space-y-2 rounded-lg border border-[#E2E6EA] bg-[#FAFAFB] p-3">
            {searchHits.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                Nenhum item encontrado para &ldquo;{itemSearch}&rdquo;.
              </p>
            ) : (
              searchHits.map((hit, idx) => (
                <a
                  key={idx}
                  href={hit.anchor}
                  onClick={() => setItemSearch("")}
                  className="block rounded-lg border border-[#E2E6EA] bg-white px-3 py-2 text-xs transition hover:border-[#059669]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0D1117]">{hit.label}</span>
                    <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                      {hit.section}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#4B5563]">{hit.value}</p>
                </a>
              ))
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { href: "#bloco-gerais", label: "1. Informações Gerais" },
              { href: "#bloco-legal", label: "2. Situação Legal & Restrições" },
              { href: "#bloco-tecnica", label: "3. Condição Técnica & Recalls" },
              { href: "#bloco-mercado", label: "4. Opinião do Mercado & Donos" },
              { href: "#bloco-identificacao", label: "5. Identificação & Negociação" },
            ].map((nav) => (
              <a
                key={nav.href}
                href={nav.href}
                className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3 py-1.5 font-semibold text-[#374151] transition hover:border-[#059669] hover:text-[#047857]"
              >
                {nav.label}
              </a>
            ))}
          </div>
        )}
      </div>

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

      {/* BLOCO 2: SITUAÇÃO LEGAL E RESTRIÇÕES (Leilão, Sinistro, Roubo, Renajud, Gravame, Multas, Proprietários, KM) */}
      <div id="bloco-legal" className="scroll-mt-20">
        {r.medium || r.short ? (
          <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6 print-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <WarningOctagon size={20} weight="bold" className="text-[#059669]" />
                <h2 className="font-display text-xl font-bold text-[#0D1117]">
                  Situação Legal e Restrições (Leilão, Sinistro, Justiça, Débitos e Donos)
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  hasLegalIssues
                    ? "bg-[#FFFBEB] text-[#B45309]"
                    : "bg-[#ECFDF5] text-[#047857]"
                }`}
              >
                {hasLegalIssues ? (
                  <>
                    <ShieldWarning size={14} weight="fill" /> Pontos de atenção encontrados
                  </>
                ) : (
                  <>
                    <CheckCircle size={14} weight="fill" /> Sem alertas nos itens consultados
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {r.short && (
                <>
                  <div
                    className={`rounded-lg border p-4 ${
                      r.short.theft.activeAlert ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">Roubo e Furto</div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.short.theft.activeAlert == null ? (r.short.theft.historicalAlert ? "Registro encontrado · confirme no Sinesp" : "Alerta atual não verificado") : r.short.theft.activeAlert ? "ALERTA ATIVO" : "Sem alerta na fonte consultada"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.short.theft.plainNote}</p>
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      r.short.renajud.hasBlock ? "border-[#DC2626] bg-[#FEF2F2]" : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">Renajud (Justiça)</div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.short.renajud.hasBlock
                        ? `${r.short.renajud.blocksCount} registro(s) de bloqueio`
                        : "Sem bloqueio informado pela fonte"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.short.renajud.plainNote}</p>
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      (r.short.debts.totalDebtsBrl ?? 0) > 0
                        ? "border-[#D97706] bg-[#FFFBEB]"
                        : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">
                      Débitos, Multas & IPVA
                    </div>
                    <div className="mt-1 font-mono text-base font-bold text-[#0D1117]">
                      {typeof r.short.debts.totalDebtsBrl==="number" ? "R$ "+r.short.debts.totalDebtsBrl.toFixed(2).replace(".", ",") : "Confirme no Detran ou na Sefaz"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.short.debts.plainNote}</p>
                    {(r.short.source==="GETBYTE_REAL"||r.short.source==="CREDPRO_REAL") && r.short.debts.finesCount!=null && (
                      <details className="mt-3 text-xs">
                        <summary className="cursor-pointer font-semibold">Registros do Renainf ({r.short.debts.finesCount})</summary>
                        <p className="my-2">Podem incluir multas pagas. Não some estes valores ao saldo em aberto.</p>
                        {r.short.debts.items.map((m,i)=><p key={i} className="border-t py-2">
                          {m.date?.split("-").reverse().join("/")} · {m.description} · {m.amountBrl.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
                        </p>)}
                      </details>
                    )}
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      r.short.adminRestrictions.hasRestriction
                        ? "border-[#D97706] bg-[#FFFBEB]"
                        : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">
                      Restrições Administrativas
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.short.adminRestrictions.hasRestriction ? "Consta Restrição" : "Não confirmado"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">
                      {r.short.adminRestrictions.plainNote}
                    </p>
                  </div>
                </>
              )}

              {r.medium && (
                <>
                  <div
                    className={`rounded-lg border p-4 ${
                      r.medium.auction.hasAuction
                        ? "border-[#D97706] bg-[#FFFBEB]"
                        : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">
                      Histórico de Leilão
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.medium.auction.hasAuction
                        ? `Sim · ${r.medium.auction.category || "Registrado"}`
                        : "Histórico inconclusivo"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.medium.auction.plainNote}</p>
                    {r.medium.auction.auctioneer && (
                      <p className="mt-1 font-mono text-[11px] text-[#6B7280]">
                        {r.medium.auction.auctioneer} · {r.medium.auction.lotNumber} (
                        {r.medium.auction.date})
                      </p>
                    )}
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      r.medium.sinistro.hasSinistro
                        ? "border-[#DC2626] bg-[#FEF2F2]"
                        : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">
                      Indício de Sinistro / Batida
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.medium.sinistro.hasSinistro
                        ? r.medium.sinistro.severity || "Registrado"
                        : "Sinistro não confirmado"}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.medium.sinistro.plainNote}</p>
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      r.medium.gravame.status === "ATIVO"
                        ? "border-[#D97706] bg-[#FFFBEB]"
                        : "border-[#E2E6EA]"
                    }`}
                  >
                    <div className="text-xs font-bold uppercase text-[#6B7280]">
                      Gravame (Financiamento)
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.medium.gravame.status}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">{r.medium.gravame.plainNote}</p>
                  </div>

                  <div className="rounded-lg border border-[#E2E6EA] p-4">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#6B7280]">
                      <UsersThree size={14} weight="bold" className="text-[#059669]" />
                      Histórico de Proprietários (LGPD)
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-[#0D1117]">
                      {r.medium.owners.totalOwners ? r.medium.owners.totalOwners+" proprietário(s) · " : "Não informado"}
                      {Boolean(r.medium.owners.totalOwners) && (r.medium.owners.hasCompanyOwner ? "Teve PJ/Empresa" : "Apenas PF")}
                    </div>
                    <p className="mt-1 text-xs text-[#4B5563]">
                      Estados: {r.medium.owners.statesHistory.join(" → ")} ·{" "}
                      {r.medium.owners.plainNote}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Linha do Tempo de KM */}
            {r.medium && r.medium.kmHistory.length > 0 && (
              <div
                className={`rounded-lg border p-4 ${
                  r.medium.kmTamperingAlert
                    ? "border-[#DC2626] bg-[#FEF2F2]"
                    : "border-[#E2E6EA] bg-[#F6F7F8]"
                }`}
              >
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
                    <div
                      key={i}
                      className="rounded border border-[#E2E6EA] bg-white px-3 py-2 text-xs"
                    >
                      <div className="font-mono font-bold text-[#0D1117]">
                        {k.km.toLocaleString("pt-BR")} km
                      </div>
                      <div className="text-[#6B7280]">
                        {k.date} · {k.source}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : completaDisponivel && !r.cacheMeta.isDemoBureau && (
          /* MOTOR DE CONVERSÃO AGRESSIVA: 6 RISCOS BLOQUEADOS/BORRADOS + CAPTURA DE LEAD CUPOM VOLTA10 + EXIT-INTENT */
          <LockedRiskPreviewAndLead
            plate={r.plate}
            plateMercosul={r.plateMercosul}
            vehicleLabel={`${r.basic.brand} ${r.basic.model} ${r.basic.yearModel}`}
            fipeBrl={r.basic.fipeValueBrl}
          />
        )}
      </div>

      {!r.cacheMeta.isDemoBureau && <EditaisPRF key={data.id} placa={r.plateMercosul} vin={r.basic.vin}/>}
      {/* MONETIZAÇÃO DOS 95% GRATUITOS: SEGURO, PARCELAR MULTAS/IPVA, FINANCIAMENTO E VISTORIA */}
      <FreeTrafficMonetizer
        plate={r.plate}
        model={`${r.basic.brand} ${r.basic.model} ${r.basic.yearModel}`}
        fipeBrl={r.basic.fipeValueBrl}
        uf={r.basic.uf}
        context="Relatorio Placa"
      />

      {/* BLOCO 1: INFORMAÇÕES GERAIS (FIPE + CURVA 12M + TCO MENSAL + FICHA TÉCNICA) */}
      <section id="bloco-gerais" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CarProfile size={20} weight="bold" className="text-[#059669]" />
            <h2 className="font-display text-xl font-bold text-[#0D1117]">
              Informações Gerais do Veículo e Tabela FIPE
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
            <CheckCircle size={13} weight="fill" /> Dados cadastrais
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6 print-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0D1117]">
                Valor de referência FIPE
              </h3>
              <span className="font-mono text-xs text-[#6B7280]">
                Cód. {r.basic.fipeCode || "N/D"}
              </span>
            </div>
            <div className="mt-2 font-mono text-3xl font-extrabold text-[#059669]">
              {r.basic.fipeValueBrl>0 ? "R$ "+r.basic.fipeValueBrl.toLocaleString("pt-BR") : "Não informada"}
            </div>
            {typeof r.depreciation12mPct === "number" && (
              <p className="text-xs text-[#6B7280]">
                Variação real na tabela FIPE em {r.basic.fipeHistory.length} meses: {r.depreciation12mPct}%
              </p>
            )}

            {r.basic.fipeHistory.length > 0 && <div className="mt-5 flex h-36 items-end gap-2 pt-4">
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
                    <span className="text-[10px] font-medium text-[#6B7280]">{pt.month.slice(0, 3)}</span>
                  </div>
                );
              })}
            </div>}
          </div>

          {r.tco && (
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6 print-card">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0D1117]">
                Quanto custa manter por mês ({r.tco!.ufName})
              </h3>
              <Link
                href="/crlv-debitos"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] hover:underline"
              >
                <FileText size={13} weight="bold" /> CRLV & Débitos {r.tco!.uf}
              </Link>
            </div>
            <div className="mt-2 font-mono text-3xl font-extrabold text-[#0D1117]">
              R$ {r.tco!.totalMonthlyCashBrl.toLocaleString("pt-BR")}
              <span className="text-sm font-normal text-[#6B7280]">/mês (1.000 km)</span>
            </div>
            <p className="text-xs text-[#6B7280]">{r.tco!.ipvaExemptReason}</p>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-[#F6F7F8] p-3">
                <div className="text-[#6B7280]">
                  IPVA {r.tco!.uf} ({r.tco!.ipvaRatePct}%)
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  R$ {r.tco!.ipvaMonthlyBrl.toFixed(0)}/mês (R${" "}
                  {r.tco!.ipvaAnnualBrl.toLocaleString("pt-BR")}/ano)
                </div>
              </div>
              <div className="rounded-lg bg-[#F6F7F8] p-3">
                <div className="text-[#6B7280]">Combustível / Energia</div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  R$ {r.tco!.fuelMonthlyBrl.toFixed(0)}/mês
                </div>
              </div>
              <div className="rounded-lg bg-[#F6F7F8] p-3">
                <div className="text-[#6B7280]">Seguro estimado</div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  R$ {r.tco!.insuranceMonthlyBrl.toFixed(0)}/mês
                </div>
              </div>
              <div className="rounded-lg bg-[#F6F7F8] p-3">
                <div className="text-[#6B7280]">Manutenção preventiva</div>
                <div className="mt-0.5 font-mono text-sm font-bold">
                  R$ {r.tco!.maintenanceMonthlyBrl.toFixed(0)}/mês
                </div>
              </div>
            </div>
          </div>
                  )}
        </div>
      </section>

      {/* BLOCO 3: CONDIÇÃO TÉCNICA, RECALLS SENATRAN, CRÔNICOS E PEÇAS */}
      {(r.chronicIssues.length > 0 ||
        r.openRecalls.length > 0 ||
        r.partsBasket.length > 0 ||
        Boolean(r.specs) ||
        Boolean(r.inmetro) ||
        (r.medium?.recallsBureau?.length ?? 0) > 0) && (
      <section id="bloco-tecnica" className="scroll-mt-20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={20} weight="bold" className="text-[#059669]" />
            <h2 className="font-display text-xl font-bold text-[#0D1117]">
              Condição Técnica, Recalls SENATRAN, Crônicos e Peças
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
              hasTechnicalAlerts
                ? "bg-[#FFFBEB] text-[#B45309]"
                : "bg-[#ECFDF5] text-[#047857]"
            }`}
          >
            {hasTechnicalAlerts ? (
              <>
                <ShieldWarning size={13} weight="fill" /> Checar pontos preventivos na vistoria
              </>
            ) : (
              <>
                <CheckCircle size={13} weight="fill" /> Sem alertas crônicos graves
              </>
            )}
          </span>
        </div>

        {/* Recalls SENATRAN + Birô */}
        {(r.openRecalls.length > 0 || (r.medium?.recallsBureau?.length ?? 0) > 0) && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-5 print-card">
            <h3 className="font-display text-base font-bold text-[#92400E]">
              Campanhas de Recall Conhecidas (SENATRAN) — Reparo Gratuito na Concessionária
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {r.openRecalls.map((rc, idx) => (
                <div key={idx} className="rounded-lg border border-[#FDE68A] bg-white p-3 text-xs">
                  <div className="font-bold text-[#0D1117]">
                    Recall {rc.year} (anos {rc.affectedYears}) — {rc.component}
                  </div>
                  <p className="mt-1 text-[#4B5563]">{rc.risk}</p>
                </div>
              ))}
              {r.medium?.recallsBureau?.map((rb, idx) => (
                <div key={`b-${idx}`} className="rounded-lg border border-[#FDE68A] bg-white p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 font-bold text-[#0D1117]">
                    <span>
                      {rb.code} — {rb.component}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] ${
                        rb.status === "PENDENTE"
                          ? "bg-[#FEE2E2] text-[#991B1B]"
                          : "bg-[#ECFDF5] text-[#047857]"
                      }`}
                    >
                      {rb.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#6B7280]">Data da campanha: {rb.date}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7 print-card">
            <div className="flex items-center gap-2">
              <Wrench size={18} weight="bold" className="text-[#059669]" />
              <h3 className="font-display text-lg font-bold text-[#0D1117]">
                Pontos Crônicos Conhecidos do {r.basic.model}
              </h3>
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
                      Como testar na hora:{" "}
                      <span className="font-normal text-[#374151]">{c.howToCheck}</span>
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
                <h3 className="font-display text-lg font-bold text-[#0D1117]">
                  Consumo INMETRO & Ficha Técnica
                </h3>
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                {r.specs && (
                  <>
                    <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                      <dt className="text-[#6B7280]">Motor / Potência</dt>
                      <dd className="font-semibold text-[#0D1117]">
                        {r.specs.engine} ({r.specs.powerHp})
                      </dd>
                    </div>
                    <div className="flex justify-between border-b border-[#F3F4F6] pb-1.5">
                      <dt className="text-[#6B7280]">Câmbio</dt>
                      <dd className="font-semibold text-[#0D1117]">{r.specs.transmission}</dd>
                    </div>
                  </>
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
              </dl>
            </div>

            {r.partsBasket.length > 0 && (
              <div className="border-t border-[#E2E6EA] pt-4">
                <h4 className="mb-2.5 text-sm font-bold text-[#0D1117]">
                  Cesta Real de Peças Principais
                </h4>
                <div className="space-y-1.5 text-xs">
                  {r.partsBasket.slice(0, 6).map((p, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="text-[#4B5563]">{p.name}</span>
                      <span className="shrink-0 font-mono font-bold text-[#0D1117]">
                        R$ {p.avgPriceBrl.toLocaleString("pt-BR")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {/* BLOCO 4: OPINIÃO DO MERCADO E AVALIAÇÕES REAIS DE DONOS */}
      <section
        id="bloco-mercado"
        className="scroll-mt-20 space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6 print-card"
      >
        <div className="flex items-center gap-2">
          <Star size={20} weight="fill" className="text-[#D97706]" />
          <h2 className="font-display text-xl font-bold text-[#0D1117]">Avaliações de donos</h2>
        </div>
        {ownerReviews.length === 0 && (
          <p className="text-sm text-[#4B5563]">
            Ainda não há avaliações de donos verificadas para este modelo. Se você tem ou teve um, conte como foi logo
            abaixo.
          </p>
        )}

        {ownerReviews.length > 0 && (
          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
            {ownerReviews.map((rev, idx) => (
              <div key={idx} className="rounded-lg border border-[#E2E6EA] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0D1117]">
                    {rev.authorName} · {r.basic.model} {rev.year} ({rev.kmDriven.toLocaleString("pt-BR")} km)
                  </span>
                  <span className="rounded bg-[#FFFBEB] px-2 py-0.5 font-mono font-bold text-[#B45309]">
                    ★ {rev.rating.toFixed(1)}
                  </span>
                </div>
                <p className="mt-2 text-[#065F46]">
                  <strong>Pontos positivos:</strong> {rev.pros}
                </p>
                <p className="mt-1 text-[#92400E]">
                  <strong>Pontos de atenção:</strong> {rev.cons}
                </p>
                <div className="mt-2 font-mono text-[11px] text-[#6B7280]">
                  Gasto médio reportado: R$ {rev.maintenanceCostMonthly}/mês em manutenção
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* UGC: Opinião do Dono interativa para este modelo */}
      <OwnerReviewForm
        modelSlug={`${r.basic.brand}-${r.basic.model}`.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
        brand={r.basic.brand}
        model={r.basic.model}
        defaultYear={r.basic.yearModel}
        initialReviews={ownerReviews}
      />

      {/* BLOCO 5: FERRAMENTAS DE IDENTIFICAÇÃO + PERGUNTAS + CARTA DE NEGOCIAÇÃO */}
      <section id="bloco-identificacao" className="scroll-mt-20 space-y-5">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 print-card">
          <h2 className="font-display text-xl font-bold text-[#0D1117]">
            Ferramentas de Identificação (Chassi VIN & Localizador de Gravações)
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-lg bg-[#F6F7F8] p-4">
              <div className="text-[#6B7280]">Chassi (VIN)</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#0D1117]">
                {r.basic.vin || (r.tier === "BIN_ONLY" || r.tier === "COMPLETE" ? "Não informado pela fonte" : "Consulte o BIN ou Dossiê Completo")}
              </div>
              <div className="mt-2 text-[#6B7280]">
                Motor · {r.basic.engineNumber || (r.tier === "BIN_ONLY" || r.tier === "COMPLETE" ? "Não informado pela fonte" : "Consulte o BIN ou Dossiê Completo")}
              </div>
              {r.vinDecoded?.valid && (
                <div className="mt-1 text-[#047857]">
                  {r.vinDecoded.manufacturer} ({r.vinDecoded.country})
                </div>
              )}
            </div>
            <div className="rounded-lg bg-[#F6F7F8] p-4 md:col-span-2">
              <div className="font-bold text-[#0D1117]">
                Onde conferir o número do chassi e motor presencialmente:
              </div>
              <p className="mt-1 leading-relaxed text-[#4B5563]">{r.locatorGuide}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 print-card">
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 lg:col-span-6">
            <h3 className="font-display text-lg font-bold text-[#0D1117]">
              Perguntas prontas para mandar ao vendedor
            </h3>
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
              <h3 className="font-display text-lg font-bold text-[#0D1117]">
                Mensagem pronta de negociação (WhatsApp)
              </h3>
              <div className="mt-3 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-sm leading-relaxed text-[#065F46]">
                {semaforo ? r.verdict.negotiationScript : mensagemParcial}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => copyText("script", semaforo ? r.verdict.negotiationScript : mensagemParcial)}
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
      </section>
    </div>
  );
}
