import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { findSeoGuideBySlug, SEO_GUIDES } from "@/data/seo-guides";
import { QuickPlateCta } from "@/components/QuickPlateCta";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return SEO_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await context.params;
  const guide = findSeoGuideBySlug(slug);
  if (!guide) return { title: "Guia não encontrado" };

  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    keywords: [guide.primaryKeyword, ...guide.secondaryKeywords],
    alternates: { canonical: `${baseUrl}/guias/${guide.slug}` },
    openGraph: {
      type: "article",
      title: guide.metaTitle,
      description: guide.metaDescription,
      locale: "pt_BR",
      modifiedTime: guide.updatedAt,
    },
  };
}

export default async function GuiaArticlePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const guide = findSeoGuideBySlug(slug);
  if (!guide) notFound();

  const relatedGuides = (guide.relatedGuideSlugs || [])
    .map((s) => findSeoGuideBySlug(s))
    .filter((g): g is NonNullable<typeof g> => Boolean(g));

  const relatedModels = (guide.relatedModelSlugs || [])
    .map((s) => BRAZIL_MODEL_CATALOG.find((m) => m.slug === s))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.metaDescription,
    datePublished: guide.updatedAt,
    dateModified: guide.updatedAt,
    inLanguage: "pt-BR",
    author: {
      "@type": "Organization",
      name: "Equipe Técnica PlacaLivre — Inteligência Veicular",
      url: baseUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "PlacaLivre",
      url: baseUrl,
    },
    mainEntityOfPage: `${baseUrl}/guias/${guide.slug}`,
  };

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "Guias", item: `${baseUrl}/guias` },
      { "@type": "ListItem", position: 3, name: guide.title, item: `${baseUrl}/guias/${guide.slug}` },
    ],
  };

  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B7280]">
        <Link href="/" className="hover:text-[#0D1117]">Início</Link>
        <span>/</span>
        <Link href="/guias" className="inline-flex items-center gap-1 hover:text-[#0D1117]">
          <ArrowLeft size={12} weight="bold" /> Guias
        </Link>
        <span>/</span>
        <span className="font-semibold text-[#0D1117]">{guide.category}</span>
      </nav>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#6B7280]">
          <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 text-[#047857]">{guide.category}</span>
          <span>Atualizado em {guide.updatedAt}</span>
          <span>· {guide.readTimeMin} min de leitura</span>
          <span>· Equipe Técnica PlacaLivre</span>
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          {guide.title}
        </h1>
      </header>

      {/* GEO CITABLE ANSWER BOX (TL;DR direto para leitores e motores de IA) */}
      <section className="rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#047857]">
          <ShieldCheck size={17} weight="fill" />
          RESPOSTA DIRETA EM PORTUGUÊS CLARO
        </div>
        <p className="mt-2 text-sm leading-relaxed font-medium text-[#064E3B] sm:text-base">
          {guide.citableAnswer}
        </p>
      </section>

      {/* Pontos-chave */}
      <section className="rounded-xl border border-[#E2E6EA] bg-white p-5">
        <h2 className="font-display text-base font-bold text-[#0D1117]">Resumo em 3 pontos práticos</h2>
        <ul className="mt-3 space-y-2 text-sm text-[#374151]">
          {guide.keyTakeaways.map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* CTA Placa imediata dentro do artigo */}
      <QuickPlateCta contextLabel={`Guia ${guide.slug}`} />

      {/* Seções principais */}
      <div className="space-y-8">
        {guide.sections.map((sec) => (
          <section key={sec.heading} className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-6">
            <h2 className="font-display text-xl font-bold text-[#0D1117] sm:text-2xl">{sec.heading}</h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} className="text-sm leading-relaxed text-[#374151] sm:text-base">
                {p}
              </p>
            ))}
            {sec.bullets && sec.bullets.length > 0 && (
              <ul className="space-y-2 pt-1 text-sm text-[#374151]">
                {sec.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#059669]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
            {sec.table && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6EA] bg-[#F6F7F8]">
                      {sec.table.headers.map((h) => (
                        <th key={h} className="px-3 py-2.5 font-bold text-[#0D1117]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {sec.table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2.5 ${cIdx === 0 ? "font-semibold text-[#0D1117]" : "text-[#374151]"}`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Perguntas Frequentes (FAQ Schema) */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">Perguntas frequentes</h2>
        <div className="divide-y divide-[#F3F4F6]">
          {guide.faqs.map((faq) => (
            <div key={faq.question} className="py-4 first:pt-0 last:pb-0">
              <h3 className="font-display text-base font-bold text-[#0D1117]">{faq.question}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Links internos para modelos e guias relacionados */}
      {(relatedModels.length > 0 || relatedGuides.length > 0) && (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {relatedModels.length > 0 && (
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <h3 className="font-display text-base font-bold text-[#0D1117]">Modelos relacionados</h3>
              <div className="mt-3 space-y-2">
                {relatedModels.map((m) => (
                  <Link
                    key={m.slug}
                    href={`/carro/${m.slug}`}
                    className="flex items-center justify-between rounded-lg border border-[#F3F4F6] px-3 py-2 text-sm font-semibold text-[#0D1117] hover:border-[#059669]"
                  >
                    <span>{m.brand} {m.model}</span>
                    <ArrowRight size={14} weight="bold" className="text-[#059669]" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {relatedGuides.length > 0 && (
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
              <h3 className="font-display text-base font-bold text-[#0D1117]">Continue lendo</h3>
              <div className="mt-3 space-y-2">
                {relatedGuides.map((g) => (
                  <Link
                    key={g.slug}
                    href={`/guias/${g.slug}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#F3F4F6] px-3 py-2 text-xs font-semibold text-[#0D1117] hover:border-[#059669]"
                  >
                    <span>{g.title}</span>
                    <ArrowRight size={14} weight="bold" className="shrink-0 text-[#059669]" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </article>
  );
}
