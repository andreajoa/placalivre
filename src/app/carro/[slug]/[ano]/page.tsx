import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle,
  GasPump,
  ShieldWarning,
  Wrench,
} from "@phosphor-icons/react/dist/ssr";
import { findVehicleProfileBySlug } from "@/data/brazil-models";
import { FreeTrafficMonetizer } from "@/components/FreeTrafficMonetizer";
import { OwnerReviewForm } from "@/components/OwnerReviewForm";
import { QuickPlateCta } from "@/components/QuickPlateCta";
import { calculateMonthlyTco } from "@/lib/ipva-tco";
import {
  estimateFipeForYear,
  expandModelYears,
  getAllProgrammaticModelYearParams,
} from "@/lib/seo-years";
import { store } from "@/lib/store";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return getAllProgrammaticModelYearParams();
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string; ano: string }>;
}): Promise<Metadata> {
  const { slug, ano } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  const yearNum = Number(ano);
  if (!m || !Number.isFinite(yearNum) || !expandModelYears(m.yearsRange).includes(yearNum)) {
    return { title: "Modelo não encontrado" };
  }
  const fipeEst = estimateFipeForYear(m, yearNum);
  const title = `${m.brand} ${m.model} ${yearNum}: Ficha Técnica, FIPE (R$ ${fipeEst.toLocaleString("pt-BR")}), Crônicos e Opinião do Dono`;
  const description = `Vale a pena comprar ${m.brand} ${m.model} ${yearNum} usado? Veja Tabela FIPE estimada, ${m.chronicIssues.length} problemas crônicos, consumo INMETRO, IPVA, opinião de donos e puxe a placa grátis.`;

  return {
    title,
    description,
    keywords: [
      `${m.brand} ${m.model} ${yearNum}`,
      `${m.brand} ${m.model} ${yearNum} ficha tecnica`,
      `${m.brand} ${m.model} ${yearNum} tabela fipe`,
      `${m.brand} ${m.model} ${yearNum} problemas cronicos`,
      `${m.brand} ${m.model} ${yearNum} opiniao do dono`,
      `vale a pena comprar ${m.brand} ${m.model} ${yearNum}`,
    ],
    alternates: { canonical: `${baseUrl}/carro/${m.slug}/${yearNum}` },
  };
}

export default async function CarroModeloAnoPage(context: {
  params: Promise<{ slug: string; ano: string }>;
}) {
  const { slug, ano } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  const yearNum = Number(ano);
  if (!m) notFound();
  const validYears = expandModelYears(m.yearsRange);
  if (!validYears.includes(yearNum)) notFound();

  const fipeYear = estimateFipeForYear(m, yearNum);
  const tcoSp = calculateMonthlyTco({
    fipeValueBrl: fipeYear,
    yearModel: yearNum,
    uf: "SP",
    category: m.category,
    fuelType: m.specs.fuelType,
    cityKmL: m.inmetro.cityGasKmL,
    highwayKmL: m.inmetro.highwayGasKmL,
    electricRangeKm: m.inmetro.electricRangeKm,
    depreciation12mPct: m.depreciation12mPct,
    insuranceScore: m.insuranceScore,
  });

  const storedReviews = await store.listReviews(m.slug);
  const reviewsToShow =
    storedReviews.length > 0
      ? storedReviews
      : m.sampleReviews.map((r, i) => ({ ...r, id: `seed_${i}` }));

  const vehicleAge = Math.max(0, new Date().getFullYear() - yearNum);
  const avgRating =
    reviewsToShow.length > 0
      ? Number(
          (reviewsToShow.reduce((a, b) => a + b.rating, 0) / reviewsToShow.length).toFixed(1)
        )
      : 4.5;

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Vehicle",
    name: `${m.brand} ${m.model} ${yearNum}`,
    brand: { "@type": "Brand", name: m.brand },
    model: m.model,
    modelDate: String(yearNum),
    fuelType: m.specs.fuelType,
    vehicleTransmission: m.specs.transmission,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: avgRating,
      reviewCount: Math.max(1, reviewsToShow.length),
    },
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
        <Link href="/" className="hover:text-[#0D1117]">Início</Link>
        <span>/</span>
        <Link href={`/carro/${m.slug}`} className="hover:text-[#0D1117]">
          {m.brand} {m.model}
        </Link>
        <span>/</span>
        <span className="font-semibold text-[#0D1117]">Ano {yearNum}</span>
      </nav>

      {/* HOOK VERMELHO DIRETO PARA QUEM VEIO DO GOOGLE PESQUISANDO O ANO DO CARRO */}
      <div className="hook-red-box rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3.5 sm:px-5">
        <div className="hook-red-blink font-display text-lg font-black uppercase sm:text-2xl">
          Vai comprar um {m.brand} {m.model} {yearNum}? Pesquise a placa aqui e saiba tudo dele!
        </div>
        <p className="mt-1 text-xs font-semibold text-[#991B1B]">
          Antes de dar sinal, descubra se a placa específica tem leilão, sinistro, RENAJUD, gravame ou KM voltada.
        </p>
      </div>

      {/* Cabeçalho + Resposta GEO Citável */}
      <section className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
              {m.category} · Ano-Modelo {yearNum} ({vehicleAge} ano{vehicleAge === 1 ? "" : "s"} de uso) · Cód. FIPE {m.fipeCode}
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0D1117] sm:text-4xl">
              {m.brand} {m.model} {yearNum}: Ficha Técnica, FIPE, Crônicos e Opinião do Dono
            </h1>
          </div>
          <div className="rounded-xl bg-[#F6F7F8] px-4 py-3 text-right">
            <div className="text-xs text-[#6B7280]">FIPE Estimada ({yearNum})</div>
            <div className="font-mono text-2xl font-extrabold text-[#059669]">
              R$ {fipeYear.toLocaleString("pt-BR")}
            </div>
            <div className="text-xs text-[#6B7280]">IPVA SP est.: R$ {tcoSp.ipvaAnnualBrl.toLocaleString("pt-BR")}/ano</div>
          </div>
        </div>

        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <div className="text-xs font-bold uppercase text-[#047857]">
            Resumo Direto para Comprador do {m.brand} {m.model} {yearNum}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed font-medium text-[#064E3B]">
            {m.summaryVerdict} Para o ano-modelo <strong>{yearNum}</strong>, o preço de referência FIPE gira em torno de{" "}
            <strong>R$ {fipeYear.toLocaleString("pt-BR")}</strong>, com custo mensal estimado de{" "}
            <strong>R$ {tcoSp.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês</strong> em SP ({tcoSp.ipvaExemptReason}).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Motor / Câmbio</div>
            <div className="mt-1 text-xs font-bold text-[#0D1117]">{m.specs.engine}</div>
            <div className="text-[11px] text-[#6B7280]">{m.specs.transmission}</div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Consumo INMETRO ({m.inmetro.grade})</div>
            <div className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#059669]">
              <GasPump size={14} weight="bold" />
              {m.inmetro.electricRangeKm
                ? `${m.inmetro.electricRangeKm} km`
                : `${m.inmetro.cityGasKmL} / ${m.inmetro.highwayGasKmL} km/l`}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Liquidez / Seguro</div>
            <div className="mt-1 font-mono text-sm font-bold text-[#0D1117]">
              {m.liquidityScore}/100 · {m.insuranceScore}/100
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Nota dos Donos</div>
            <div className="mt-1 font-mono text-sm font-bold text-[#D97706]">★ {avgRating}/5,0</div>
          </div>
        </div>

        {/* Navegação entre anos do mesmo modelo (linkagem interna SEO) */}
        <div className="border-t border-[#F3F4F6] pt-3">
          <div className="mb-2 text-xs font-bold text-[#6B7280]">
            Outros anos do {m.brand} {m.model}:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {validYears.map((y) => (
              <Link
                key={y}
                href={`/carro/${m.slug}/${y}`}
                className={`rounded-lg px-3 py-1 font-mono text-xs font-bold transition ${
                  y === yearNum
                    ? "bg-[#059669] text-white"
                    : "border border-[#E2E6EA] bg-[#F6F7F8] text-[#374151] hover:border-[#059669]"
                }`}
              >
                {y}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <QuickPlateCta
        heading={`Consultar placa de ${m.brand} ${m.model} ${yearNum} grátis agora`}
        subtitle="Verifique se a unidade que você está olhando tem passagem por leilão, sinistro, bloqueio judicial RENAJUD ou KM adulterada."
        contextLabel={`SEO Ano ${m.slug}-${yearNum}`}
      />

      {/* Monetização dos 95% gratuitos (Seguro, Multas, Financiamento, Vistoria) */}
      <FreeTrafficMonetizer
        model={`${m.brand} ${m.model} ${yearNum}`}
        fipeBrl={fipeYear}
        context={`Modelo Ano ${m.slug}-${yearNum}`}
      />

      {/* Pontos crônicos */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex items-center gap-2">
          <Wrench size={20} weight="bold" className="text-[#059669]" />
          <h2 className="font-display text-2xl font-bold text-[#0D1117]">
            O que checar antes de comprar um {m.brand} {m.model} {yearNum}
          </h2>
        </div>
        <div className="space-y-3">
          {m.chronicIssues.map((c, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 ${
                c.severity === "ALTO"
                  ? "border-[#FECACA] bg-[#FEF2F2]"
                  : "border-[#FDE68A] bg-[#FFFBEB]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D1117]">
                  <ShieldWarning size={16} weight="fill" className="text-[#DC2626]" />
                  [{c.severity}] {c.title}
                </h3>
                <span className="rounded bg-white px-2.5 py-0.5 font-mono text-xs font-bold">
                  Reparo: {c.estimatedRepairBrl}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">{c.plainExplanation}</p>
              <p className="mt-1.5 text-xs font-semibold text-[#047857]">
                Checklist presencial: <span className="font-normal text-[#0D1117]">{c.howToCheck}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Opinião Real de Donos (UGC aberto — gera conteúdo contínuo pro Google!) */}
      <OwnerReviewForm
        modelSlug={m.slug}
        brand={m.brand}
        model={m.model}
        defaultYear={yearNum}
        initialReviews={reviewsToShow}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-white p-5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#065F46]">
          <CheckCircle size={16} weight="fill" className="text-[#059669]" />
          Veja também a ficha consolidada de todos os anos do {m.brand} {m.model}
        </span>
        <Link
          href={`/carro/${m.slug}`}
          className="inline-flex items-center gap-1 font-bold text-[#059669] hover:underline"
        >
          Ver guia geral {m.brand} {m.model} <ArrowRight size={14} weight="bold" />
        </Link>
      </div>
    </div>
  );
}
