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
import { BRAZIL_MODEL_CATALOG, findVehicleProfileBySlug } from "@/data/brazil-models";
import { FreeTrafficMonetizer } from "@/components/FreeTrafficMonetizer";
import { OwnerReviewForm } from "@/components/OwnerReviewForm";
import { calculateMonthlyTco } from "@/lib/ipva-tco";
import { expandModelYears } from "@/lib/seo-years";
import { store } from "@/lib/store";
import { QuickPlateCta } from "@/components/QuickPlateCta";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return BRAZIL_MODEL_CATALOG.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const model = findVehicleProfileBySlug(slug);
  if (!model) return { title: "Modelo não encontrado" };

  const title = `${model.brand} ${model.model} Usado: Problemas Crônicos, FIPE, Consumo e Manutenção [2026]`;
  const description = `Vale a pena comprar ${model.brand} ${model.model} (${model.yearsRange}) usado? Veja os ${model.chronicIssues.length} pontos crônicos reais, cesta de peças, FIPE média R$ ${model.avgFipeBrl.toLocaleString("pt-BR")}, consumo INMETRO e consulte a placa grátis.`;

  return {
    title,
    description,
    keywords: [
      `${model.brand} ${model.model} problemas cronicos`,
      `vale a pena comprar ${model.brand} ${model.model} usado`,
      `manutencao ${model.brand} ${model.model}`,
      `consumo ${model.brand} ${model.model} inmetro`,
      `tabela fipe ${model.brand} ${model.model}`,
    ],
    alternates: { canonical: `${baseUrl}/carro/${model.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      locale: "pt_BR",
    },
  };
}

export default async function CarroModeloSeoPage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  if (!m) notFound();

  const tcoSp = calculateMonthlyTco({
    fipeValueBrl: m.avgFipeBrl,
    yearModel: 2022,
    uf: "SP",
    category: m.category,
    fuelType: m.specs.fuelType,
    cityKmL: m.inmetro.cityGasKmL,
    highwayKmL: m.inmetro.highwayGasKmL,
    electricRangeKm: m.inmetro.electricRangeKm,
    depreciation12mPct: m.depreciation12mPct,
    insuranceScore: m.insuranceScore,
  });

  const peers = BRAZIL_MODEL_CATALOG.filter(
    (other) => other.slug !== m.slug && other.category === m.category
  ).slice(0, 4);
  const modelYears = expandModelYears(m.yearsRange);
  const storedReviews = await store.listReviews(m.slug);
  const reviewsToShow =
    storedReviews.length > 0
      ? storedReviews
      : m.sampleReviews.map((r, i) => ({ ...r, id: `seed_${i}` }));

  const faqs = [
    {
      question: `Vale a pena comprar um ${m.brand} ${m.model} usado?`,
      answer: `${m.summaryVerdict} A FIPE média gira em torno de R$ ${m.avgFipeBrl.toLocaleString("pt-BR")}, com desvalorização estimada de ${m.depreciation12mPct}% em 12 meses e nota de liquidez ${m.liquidityScore}/100.`,
    },
    {
      question: `Quais são os principais problemas crônicos do ${m.brand} ${m.model}?`,
      answer:
        m.chronicIssues.length > 0
          ? m.chronicIssues.map((c) => `${c.title} (reparo estimado ${c.estimatedRepairBrl}): ${c.plainExplanation}`).join(" ")
          : `O ${m.brand} ${m.model} apresenta histórico mecânico confiável quando segue o plano preventivo.`,
    },
    {
      question: `Quanto custa manter um ${m.brand} ${m.model} por mês?`,
      answer: `Considerando 1.000 km/mês em São Paulo (IPVA 4%), o custo mensal estimado (combustível/energia, IPVA, seguro médio e manutenção preventiva) é de aproximadamente R$ ${tcoSp.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês.`,
    },
    {
      question: `Onde fica o número do chassi e motor do ${m.brand} ${m.model}?`,
      answer: m.locatorGuide,
    },
  ];

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "Guias & Modelos", item: `${baseUrl}/guias` },
      { "@type": "ListItem", position: 3, name: `${m.brand} ${m.model}`, item: `${baseUrl}/carro/${m.slug}` },
    ],
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B7280]">
        <Link href="/" className="hover:text-[#0D1117]">Início</Link>
        <span>/</span>
        <Link href="/guias" className="hover:text-[#0D1117]">Modelos</Link>
        <span>/</span>
        <span className="font-semibold text-[#0D1117]">{m.brand} {m.model}</span>
      </nav>

      {/* Cabeçalho + Resposta GEO Citável */}
      <section className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
              {m.category} · {m.yearsRange} · Cód. FIPE {m.fipeCode}
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold text-[#0D1117] sm:text-4xl">
              {m.brand} {m.model} usado: problemas crônicos, FIPE e manutenção
            </h1>
          </div>
          <div className="rounded-xl bg-[#F6F7F8] px-4 py-3 text-right">
            <div className="text-xs text-[#6B7280]">FIPE Média Atual</div>
            <div className="font-mono text-2xl font-extrabold text-[#059669]">
              R$ {m.avgFipeBrl.toLocaleString("pt-BR")}
            </div>
            <div className="text-xs text-[#6B7280]">Desvalorização 12m: {m.depreciation12mPct}%</div>
          </div>
        </div>

        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
          <div className="text-xs font-bold uppercase text-[#047857]">Veredito Rápido PlacaLivre (2026)</div>
          <p className="mt-1.5 text-sm leading-relaxed font-medium text-[#064E3B]">
            {m.summaryVerdict} Custo mensal estimado em SP: <strong>R$ {tcoSp.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês</strong> · Liquidez de revenda: <strong>{m.liquidityScore}/100</strong> · Aceitação em seguro: <strong>{m.insuranceScore}/100</strong>.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Motor / Câmbio</div>
            <div className="mt-1 text-xs font-bold text-[#0D1117]">{m.specs.engine}</div>
            <div className="text-[11px] text-[#6B7280]">{m.specs.transmission}</div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Consumo INMETRO (Nota {m.inmetro.grade})</div>
            <div className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-bold text-[#059669]">
              <GasPump size={14} weight="bold" />
              {m.inmetro.electricRangeKm
                ? `${m.inmetro.electricRangeKm} km`
                : `${m.inmetro.cityGasKmL} / ${m.inmetro.highwayGasKmL} km/l`}
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Custo Mensal Est. (SP)</div>
            <div className="mt-1 font-mono text-sm font-bold text-[#0D1117]">
              R$ {tcoSp.totalMonthlyCashBrl.toLocaleString("pt-BR")}/mês
            </div>
          </div>
          <div className="rounded-lg border border-[#E2E6EA] p-3">
            <div className="text-[11px] text-[#6B7280]">Potência / 0–100</div>
            <div className="mt-1 font-mono text-xs font-bold text-[#0D1117]">
              {m.specs.powerHp} · {m.specs.zeroToHundredSec}s
            </div>
          </div>
        </div>

        {/* Links programáticos por ano-modelo (multiplica indexação Google) */}
        <div className="border-t border-[#F3F4F6] pt-3">
          <div className="mb-2 text-xs font-bold text-[#6B7280]">
            Ver Ficha Técnica, FIPE e Opinião do Dono por ano do {m.brand} {m.model}:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {modelYears.map((y) => (
              <Link
                key={y}
                href={`/carro/${m.slug}/${y}`}
                className="rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3 py-1 font-mono text-xs font-bold text-[#0D1117] transition hover:border-[#059669] hover:text-[#047857]"
              >
                {m.model} {y}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <QuickPlateCta
        heading={`Vai comprar um ${m.brand} ${m.model}? Puxe a placa grátis antes de visitar`}
        subtitle="Cruze a placa específica com FIPE, recalls abertos e destrave Leilão, Sinistro, Renajud e Histórico de KM em segundos."
        contextLabel={`Pagina Modelo ${m.slug}`}
      />

      <FreeTrafficMonetizer
        model={`${m.brand} ${m.model}`}
        fipeBrl={m.avgFipeBrl}
        context={`Pagina Modelo ${m.slug}`}
      />

      {/* Problemas Crônicos */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex items-center gap-2">
          <Wrench size={20} weight="bold" className="text-[#059669]" />
          <h2 className="font-display text-2xl font-bold text-[#0D1117]">
            Problemas crônicos conhecidos do {m.brand} {m.model} ({m.chronicIssues.length})
          </h2>
        </div>
        <div className="space-y-3">
          {m.chronicIssues.map((c, idx) => (
            <div
              key={idx}
              className={`rounded-xl border p-4 ${
                c.severity === "ALTO"
                  ? "border-[#FECACA] bg-[#FEF2F2]"
                  : c.severity === "MEDIO"
                    ? "border-[#FDE68A] bg-[#FFFBEB]"
                    : "border-[#E2E6EA] bg-[#F6F7F8]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0D1117]">
                  <ShieldWarning
                    size={17}
                    weight="fill"
                    className={c.severity === "ALTO" ? "text-[#DC2626]" : "text-[#D97706]"}
                  />
                  [{c.severity}] {c.title}
                </h3>
                <span className="rounded bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#0D1117]">
                  Reparo: {c.estimatedRepairBrl}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#374151] sm:text-sm">{c.plainExplanation}</p>
              <p className="mt-2 text-xs font-semibold text-[#047857]">
                Como checar antes de pagar: <span className="font-normal text-[#0D1117]">{c.howToCheck}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Cesta Real de Peças + Localizador */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <h2 className="font-display text-xl font-bold text-[#0D1117]">Cesta real de peças e revisões</h2>
          <div className="divide-y divide-[#F3F4F6]">
            {m.partsBasket.map((p, idx) => (
              <div key={idx} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <div className="font-semibold text-[#0D1117]">{p.name}</div>
                  <div className="text-xs text-[#6B7280]">{p.intervalNote}</div>
                </div>
                <span className="font-mono font-bold text-[#059669]">
                  R$ {p.avgPriceBrl.toLocaleString("pt-BR")}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
          <div className="space-y-3">
            <h2 className="font-display text-xl font-bold text-[#0D1117]">Recalls e Localizador de Chassi</h2>
            <div className="rounded-lg bg-[#F6F7F8] p-3.5 text-xs leading-relaxed text-[#374151]">
              <strong className="block text-[#0D1117]">Onde conferir chassi e motor:</strong>
              {m.locatorGuide}
            </div>
            {m.recalls.length > 0 ? (
              <div className="space-y-2">
                {m.recalls.map((rc, idx) => (
                  <div key={`${rc.year}-${idx}`} className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs">
                    <div className="font-bold text-[#92400E]">
                      Recall {rc.year} (anos {rc.affectedYears}) — {rc.component}
                    </div>
                    <p className="mt-1 text-[#78350F]">{rc.risk}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                <CheckCircle size={15} weight="fill" />
                Sempre confirme recalls específicos pelo chassi no portal SENATRAN.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/copiloto-vistoria?modelo=${m.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#047857]"
            >
              Checklist Presencial deste Modelo <ArrowRight size={14} weight="bold" />
            </Link>
            <Link
              href={`/comparar`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1117] px-4 py-2.5 text-xs font-bold text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
            >
              Comparar com concorrentes
            </Link>
          </div>
        </section>
      </div>

      {/* Opinião do Dono (UGC aberto) */}
      <OwnerReviewForm
        modelSlug={m.slug}
        brand={m.brand}
        model={m.model}
        defaultYear={modelYears[modelYears.length - 1] || 2022}
        initialReviews={reviewsToShow}
      />

      {/* FAQ */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">
          Dúvidas frequentes sobre o {m.brand} {m.model}
        </h2>
        <div className="divide-y divide-[#F3F4F6]">
          {faqs.map((f) => (
            <div key={f.question} className="py-3.5 first:pt-0 last:pb-0">
              <h3 className="font-display text-base font-bold text-[#0D1117]">{f.question}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Outros modelos da mesma categoria */}
      {peers.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#0D1117]">
            Outros modelos na categoria {m.category}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {peers.map((p) => (
              <Link
                key={p.slug}
                href={`/carro/${p.slug}`}
                className="rounded-xl border border-[#E2E6EA] bg-white p-4 transition hover:border-[#059669]"
              >
                <div className="text-xs text-[#6B7280]">{p.brand}</div>
                <div className="font-display text-base font-bold text-[#0D1117]">{p.model}</div>
                <div className="mt-1 font-mono text-xs font-bold text-[#059669]">
                  FIPE ~R$ {p.avgFipeBrl.toLocaleString("pt-BR")}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
