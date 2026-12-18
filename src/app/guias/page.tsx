import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpenText, CarProfile, MapPin } from "@phosphor-icons/react/dist/ssr";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";
import { QuickPlateCta } from "@/components/QuickPlateCta";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Guias de Consulta de Placa, Leilão, Sinistro, Renajud, FIPE e IPVA [2026]",
  description:
    "Central completa de guias práticos em português claro para comprar carro usado no Brasil sem cair em golpe: leilão, sinistro, gravame, Renajud, KM voltada, IPVA dos 27 estados e problemas crônicos.",
  alternates: { canonical: `${baseUrl}/guias` },
};

export default function GuiasHubPage() {
  const categories = Array.from(new Set(SEO_GUIDES.map((g) => g.category)));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Guias PlacaLivre — Consulta Veicular e Compra Segura no Brasil",
    url: `${baseUrl}/guias`,
    description: metadata.description,
    hasPart: SEO_GUIDES.map((g) => ({
      "@type": "Article",
      headline: g.title,
      url: `${baseUrl}/guias/${g.slug}`,
      dateModified: g.updatedAt,
    })),
  };

  return (
    <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="max-w-3xl space-y-3">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
          <BookOpenText size={15} weight="bold" />
          BASE DE CONHECIMENTO VERIFICADA · ATUALIZADA 2026
        </span>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          Guias práticos para consultar placa e comprar carro usado sem cair em cilada
        </h1>
        <p className="text-base leading-relaxed text-[#4B5563]">
          Respostas diretas em português simples sobre leilão, sinistro (pequena, média e grande monta), gravame, Renajud, quilometragem voltada, correia banhada a óleo, IPVA nos 27 estados e os carros mais buscados do Brasil.
        </p>
      </header>

      <QuickPlateCta contextLabel="Hub Guias" />

      {categories.map((cat) => {
        const items = SEO_GUIDES.filter((g) => g.category === cat);
        return (
          <section key={cat} className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#0D1117]">{cat}</h2>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {items.map((guide) => (
                <Link
                  key={guide.slug}
                  href={`/guias/${guide.slug}`}
                  className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-5 transition hover:border-[#059669]"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7280]">
                      <span>{guide.category}</span>
                      <span>{guide.readTimeMin} min de leitura</span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold leading-snug text-[#0D1117] group-hover:text-[#047857]">
                      {guide.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#4B5563]">
                      {guide.citableAnswer}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#059669]">
                    Ler guia completo <ArrowRight size={14} weight="bold" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      {/* Diretório de Problemas Crônicos por Modelo */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CarProfile size={22} weight="bold" className="text-[#059669]" />
            <h2 className="font-display text-2xl font-bold text-[#0D1117]">
              Problemas Crônicos, FIPE e Peças ({BRAZIL_MODEL_CATALOG.length} modelos)
            </h2>
          </div>
          <Link href="/consultar?aba=modelo" className="text-xs font-bold text-[#059669] hover:underline">
            Abrir comparador de modelos →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {BRAZIL_MODEL_CATALOG.map((m) => (
            <Link
              key={m.slug}
              href={`/carro/${m.slug}`}
              className="rounded-lg border border-[#E2E6EA] px-3 py-2.5 text-xs font-semibold text-[#0D1117] transition hover:border-[#059669] hover:text-[#047857]"
            >
              {m.brand} {m.model}
              <span className="block font-mono text-[11px] font-normal text-[#6B7280]">
                FIPE ~R$ {(m.avgFipeBrl / 1000).toFixed(0)}k · {m.chronicIssues.length} alerta(s)
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Diretório de IPVA por Estado (27 UFs) */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="flex items-center gap-2">
          <MapPin size={22} weight="bold" className="text-[#059669]" />
          <h2 className="font-display text-2xl font-bold text-[#0D1117]">
            Tabela de IPVA, Isenção por Idade e Detran nos 27 Estados (2026)
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
          {BRAZIL_IPVA_RULES.map((st) => (
            <Link
              key={st.uf}
              href={`/ipva/${st.uf.toLowerCase()}`}
              className="rounded-lg border border-[#E2E6EA] px-3 py-2 text-xs transition hover:border-[#059669]"
            >
              <div className="font-display font-bold text-[#0D1117]">
                {st.uf} · {st.name}
              </div>
              <div className="font-mono text-[11px] text-[#047857]">
                {st.carRatePct}% carro · isento {st.exemptionAgeYears}a
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
