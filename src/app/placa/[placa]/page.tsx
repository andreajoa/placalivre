import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info } from "@phosphor-icons/react/dist/ssr";
import { FipeOficialConsulta } from "@/components/FipeOficialConsulta";
import { isValidPlate, normalizePlate, toMercosulPlate } from "@/lib/plate";
import { runVehicleConsultation } from "@/lib/providers/orchestrator";
import { SHOWCASE_PLATES } from "@/lib/providers/paid-readiness";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ placa: string }>;
}): Promise<Metadata> {
  const { placa } = await context.params;
  const clean = normalizePlate(placa);
  const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");
  const showcase = SHOWCASE_PLATES.has(clean);
  return {
    title: showcase ? `Exemplo de relatório (placa fictícia ${clean}) · PlacaLivre` : `Placa ${clean} · PlacaLivre`,
    description: showcase
      ? `Exemplo ilustrativo de relatório do PlacaLivre com a placa fictícia ${clean}.`
      : "Consulte o preço oficial da Tabela FIPE por marca, modelo e ano, com histórico real de 12 meses.",
    alternates: { canonical: `${base}/placa/${clean}` },
    // Placas comuns não têm conteúdo próprio verificado: não indexar.
    robots: showcase ? undefined : { index: false, follow: true },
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
        <p className="mt-2 text-sm text-[#4B5563]">Use o formato Mercosul (ABC1D23) ou antigo (ABC1234).</p>
        <Link href="/consultar" className="mt-6 inline-block rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-bold text-white">
          Consultar outra placa
        </Link>
      </div>
    );
  }

  if (!SHOWCASE_PLATES.has(clean)) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
          <span className="font-mono text-xs font-bold uppercase text-[#059669]">Placa {mercosul}</span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0D1117]">
            A consulta por placa ainda não está disponível
          </h1>
          <p className="mt-2 text-sm text-[#4B5563]">
            O PlacaLivre só mostra dado com fonte oficial. Enquanto a consulta de placa não está ligada, você pode ver o
            preço oficial do carro na Tabela FIPE escolhendo marca, modelo e ano.
          </p>
        </div>
        <FipeOficialConsulta />
      </div>
    );
  }

  const saved = await runVehicleConsultation({ plate: clean, tier: "COMPLETE", allowDemo: true });
  const r = saved.payload;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex items-start gap-3 rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 text-sm text-[#92400E]">
        <Info size={20} weight="fill" className="mt-0.5 shrink-0" />
        <p>
          <strong>EXEMPLO FICTÍCIO.</strong> A placa {mercosul} não é de um carro real: esta página só mostra como um
          relatório é organizado. Nenhum dado abaixo é de consulta real.
        </p>
      </div>
      <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold uppercase text-[#92400E]">Exemplo de relatório</span>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-[#0D1117]">
              Placa fictícia <span className="font-mono">{mercosul}</span> · {r.basic.brand} {r.basic.model}{" "}
              {r.basic.yearModel}
            </h1>
          </div>
          <Link
            href={`/relatorio/${saved.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-bold text-white hover:bg-[#047857]"
          >
            Ver o exemplo completo <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>
    </div>
  );
}
