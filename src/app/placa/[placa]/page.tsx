import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle, ShieldWarning } from "@phosphor-icons/react/dist/ssr";
import { isValidPlate, normalizePlate, toMercosulPlate } from "@/lib/plate";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ placa: string }>;
}): Promise<Metadata> {
  const { placa } = await context.params;
  const clean = normalizePlate(placa);
  const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");
  return {
    title: `Consultar Placa ${clean} Grátis — FIPE, Leilão, Sinistro e Problemas Crônicos`,
    description: `Puxe a placa ${clean} grátis no PlacaLivre: tabela FIPE, histórico de desvalorização, consumo INMETRO, problemas crônicos, IPVA e dossiê completo de leilão e sinistro.`,
    alternates: { canonical: `${base}/placa/${clean}` },
    openGraph: {
      title: `Consulta da Placa ${clean} · PlacaLivre`,
      description: `Veja FIPE, custo mensal real, problemas crônicos e Semáforo de Compra para a placa ${clean}.`,
      type: "website",
      locale: "pt_BR",
    },
  };
}

export default async function PlacaSeoPage(context: {
  params: Promise<{ placa: string }>;
}) {
  const { placa } = await context.params;
  const clean = normalizePlate(placa);
  const mercosul = toMercosulPlate(clean);

  if (!isValidPlate(clean)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#0D1117]">Placa inválida: {placa}</h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          Use o formato Mercosul (ABC1D23) ou antigo (ABC1234).
        </p>
        <Link href="/consultar" className="mt-6 inline-block rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white">
          Consultar outra placa
        </Link>
      </div>
    );
  }

  const isShowcase = new Set(["BRA2E19", "LEI4F88", "SIN9X01"]).has(clean);
  const saved = await runVehicleConsultation({
    plate: clean,
    tier: isShowcase ? "COMPLETE" : "FREE_XRAY",
    allowDemo: isShowcase,
  });
  const r = saved.payload;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold uppercase text-[#059669]">
              CONSULTA DE PLACA · LGPD SAFE
            </span>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-[#0D1117]">
              Placa <span className="font-mono">{mercosul}</span> · {r.basic.brand} {r.basic.model} {r.basic.yearModel}
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              {r.basic.version} · {r.basic.color} · {r.basic.city}/{r.basic.uf}
            </p>
          </div>
          <Link
            href={`/relatorio/${saved.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-bold text-white hover:bg-[#047857]"
          >
            Abrir Relatório Completo <ArrowRight size={16} weight="bold" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg bg-[#F6F7F8] p-4">
            <div className="text-xs text-[#6B7280]">Tabela FIPE Atual</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#059669]">
              R$ {r.basic.fipeValueBrl.toLocaleString("pt-BR")}
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F7F8] p-4">
            <div className="text-xs text-[#6B7280]">Custo Mensal Real ({r.tco.uf})</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
              R$ {r.tco.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F7F8] p-4">
            <div className="text-xs text-[#6B7280]">Nota Semáforo PlacaLivre</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
              {r.verdict.score}/100 ({r.verdict.signal})
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-3 rounded-lg border border-[#E2E6EA] p-4 text-sm text-[#374151]">
          {r.verdict.signal === "VERDE" ? (
            <CheckCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
          ) : (
            <ShieldWarning size={20} weight="fill" className="mt-0.5 shrink-0 text-[#D97706]" />
          )}
          <p>{r.verdict.plainSummary}</p>
        </div>
      </div>
    </div>
  );
}
