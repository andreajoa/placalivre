"use client";

import { buscas } from "@/data/busca";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Camera,
  FileMagnifyingGlass,
  FileText,
  LinkSimple,
  MagnifyingGlass,
  Scales,
  ShieldCheck,
  WarningOctagon,
  Wrench,
} from "@phosphor-icons/react";
import { InteractiveReportPreview } from "./InteractiveReportPreview";
import { MercosulPlateInput } from "./MercosulPlateInput";
import { MotionGraphicsShowcase } from "./MotionGraphicsShowcase";
import { Vehicle3DScanner } from "./Vehicle3DScanner";
import type { BrazilianVehicleProfile } from "@/data/brazil-models";
import { trackEvent } from "@/lib/client-analytics";

interface HomeClientProps {
  featuredModels: Pick<BrazilianVehicleProfile,"brand"|"model"|"category"|"slug">[];
  totalCatalogCount: number;
  topGuides?: Array<{
    slug: string;
    title: string;
    category: string;
    citableAnswer: string;
  }>;
  faqs?: Array<{ question: string; answer: string }>;
}

export function HomeClient({
  featuredModels,
  totalCatalogCount,
  topGuides = [],
  faqs = [],
}: HomeClientProps) {
  const router = useRouter();
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todos");

  async function handlePlateLookup(targetPlate: string) {
    setLoading(true);
    setError(null);
    trackEvent({
      eventType: "SEARCH",
      label: `Busca Home Placa ${targetPlate}`,
      plate: targetPlate,
      path: "/",
    });
    try {
      const showcase = new Set(["BRA2E19", "LEI4F88", "SIN9X01"]);
      const res = await fetch("/api/vehicle/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: targetPlate,
          tier: showcase.has(targetPlate) ? "COMPLETE" : "FREE_XRAY",
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error || "Não foi possível consultar essa placa.");
        setLoading(false);
        return;
      }
      router.push(`/relatorio/${data.id}`);
    } catch {
      setError("Erro de conexão ao consultar placa.");
      setLoading(false);
    }
  }

  const filteredModels = featuredModels
    .filter((m) => {
      if (selectedCategory !== "Todos" && m.category !== selectedCategory) return false;
      if (!catalogSearch.trim()) return true;
      const q = catalogSearch.toLowerCase();
      return (
        m.brand.toLowerCase().includes(q) ||
        m.model.toLowerCase().includes(q)
      );
    })
    .slice(0, 12);

  const categories = ["Todos", "Hatch", "Sedan", "SUV", "Picape", "Elétrico/Híbrido", "Moto"];
  return (
    <div className="space-y-20 pb-20">
      {/* HERO ASSIMÉTRICO — Placa Mercosul Interativa + Veredito Semáforo */}
      <section className="border-b border-[#E2E6EA] bg-white pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <p className="text-sm font-bold text-emerald-700">Antes de comprar, PlacaLivre.</p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
              Consulte a placa e confira o <span className="text-emerald-700">preço na FIPE</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600">
              Confira se marca, modelo e ano batem com o anúncio. Compare a versão na Tabela FIPE e veja o que verificar antes de fechar a compra.
            </p>
            <nav aria-label="Consultar por veículo" className="flex flex-wrap gap-2">{buscas.map(b=><Link key={b.slug} href={"/consultar/"+b.slug} className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100">{b.nome}</Link>)}</nav>
            <Link href="/blog" className="inline-block text-sm font-bold text-emerald-700 underline">Guia de compra de veículos usados</Link>

            <MercosulPlateInput
              value={plate}
              onChange={setPlate}
              onSubmit={handlePlateLookup}
              loading={loading}
              submitLabel="Puxar Raio-X Grátis"
            />

            {error && (
              <p className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-sm font-medium text-[#B91C1C]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/consultar?aba=anuncio"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3.5 py-2 text-xs font-semibold text-[#0D1117] transition hover:border-[#059669]"
              >
                <LinkSimple size={15} weight="bold" className="text-[#059669]" />
                Colar link OLX / Webmotors
              </Link>
              <Link
                href="/tradutor-laudo"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3.5 py-2 text-xs font-semibold text-[#0D1117] transition hover:border-[#059669]"
              >
                <FileMagnifyingGlass size={15} weight="bold" className="text-[#059669]" />
                Traduzir laudo PDF grátis
              </Link>
              <Link
                href="/copiloto-vistoria"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3.5 py-2 text-xs font-semibold text-[#0D1117] transition hover:border-[#059669]"
              >
                <Camera size={15} weight="bold" className="text-[#059669]" />
                Vistoria presencial com câmera
              </Link>
              <Link href="/leiloes#editais" className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:underline">
                Conferir editais de leilão da PRF
              </Link>
              <Link
                href="/crlv-debitos"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] px-3.5 py-2 text-xs font-semibold text-[#0D1117] transition hover:border-[#059669]"
              >
                <FileText size={15} weight="bold" className="text-[#059669]" />
                Débitos & CRLV Digital grátis
              </Link>
            </div>
          </div>

          {/* SCANNER 3D INTERATIVO EM TEMPO REAL (CARRO 3D & MOTO 3D + RAIO-X LASER) */}
          <div className="lg:col-span-5">
            <Vehicle3DScanner />
          </div>
        </div>
      </section>

      {/* MOTION GRAPHICS 3D: ODÔMETROS CINÉTICOS + PLACA MERCOSUL 3D (CARRO/MOTO) + PILHA ISOMÉTRICA 3D */}
      <MotionGraphicsShowcase />

      {/* FERRAMENTAS EXCLUSIVAS 100% GRÁTIS (QUE NENHUMA CONCORRENTE TEM) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#0D1117]">
            Muito além de puxar placa: 5 ferramentas grátis para não cair em cilada
          </h2>
          <p className="mt-2 text-base text-[#4B5563]">
            Use antes de sair de casa, dentro da loja ou na hora de negociar o desconto com o vendedor.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/consultar?aba=anuncio"
            className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 transition hover:border-[#059669]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
                <LinkSimple size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0D1117]">
                Detector de Cilada em Anúncios
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Cole o link ou texto da OLX, Webmotors ou Mercado Livre. Cruzamos preço pedido vs FIPE, KM suspeita e palavras de risco como &ldquo;repasse&rdquo;.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Analisar anúncio grátis <ArrowRight size={16} weight="bold" />
            </span>
          </Link>

          <Link
            href="/copiloto-vistoria"
            className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 transition hover:border-[#059669]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
                <ShieldCheck size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0D1117]">
                Copiloto Presencial com Câmera
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Organize a visita com uma lista de verificação e registre fotos do painel, pneus e pintura.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Abrir Copiloto de Vistoria <ArrowRight size={16} weight="bold" />
            </span>
          </Link>

          <Link
            href="/tradutor-laudo"
            className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 transition hover:border-[#059669]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]">
                <FileMagnifyingGlass size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0D1117]">
                Tradutor de Laudos + Caçador de Falso Positivo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Já tem um laudo do Detran, Olho no Carro ou cautelar e não entendeu nada? Cole ou mande print e traduzimos tudo avisando falsos alarmes.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Traduzir laudo grátis <ArrowRight size={16} weight="bold" />
            </span>
          </Link>

          <Link
            href="/comparar"
            className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 transition hover:border-[#059669]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706]">
                <Scales size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0D1117]">
                Comparador de veículos
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Confira o valor de referência dos veículos na mesma data e compare as versões.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Comparar veículos <ArrowRight size={16} weight="bold" />
            </span>
          </Link>

          <Link
            href="/consultar?aba=chassi"
            className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-6 transition hover:border-[#059669]"
          >
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706]">
                <Wrench size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#0D1117]">
                Decodificador de Chassi (VIN) & Localizador
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Valide qualquer chassi de 17 dígitos (fábrica, país, ano-modelo real) e veja onde fica gravado o número do chassi e do motor para evitar clonagem.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Decodificar chassi grátis <ArrowRight size={16} weight="bold" />
            </span>
          </Link>

          <div className="flex flex-col justify-between rounded-xl border border-[#0D1117] bg-[#0D1117] p-6 text-white">
            <div>
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#059669]/20 text-[#34D399]">
                <WarningOctagon size={22} weight="bold" />
              </div>
              <h3 className="font-display text-xl font-bold">
                Cobertura das consultas
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                Veja quais dados estão disponíveis e quanto custa cada consulta. A pesquisa básica não comprova a ausência de restrições.
              </p>
            </div>
            <Link
              href="/planos"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#047857]"
            >
              Ver disponibilidade <ArrowRight size={16} weight="bold" />
            </Link>
          </div>
        </div>
      </section>

      {/* MODELO INTERATIVO DE CONSULTA COMPLETA (5 BLOCOS + BUSCA INTERNA) */}
      <InteractiveReportPreview />

      {/* BASE ROBUSTA DIA 1: EXPLORE OS MODELOS MAIS PROCURADOS DO BRASIL */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0D1117]">
              Tabela FIPE para {totalCatalogCount} modelos
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              Escolha a marca, o modelo e o ano para conferir as versões e o preço de referência.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Buscar Onix, Corolla, CG 160..."
              className="w-full rounded-lg border border-[#D1D5DB] bg-white py-2.5 pl-9 pr-3 text-sm text-[#0D1117] focus:border-[#059669] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat
                  ? "bg-[#0D1117] text-white"
                  : "border border-[#E2E6EA] bg-white text-[#374151] hover:border-[#0D1117]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {filteredModels.map((item) => {
            return (
              <Link
                key={item.slug}
                href={`/carro/${item.slug}`}
                className="flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-4 transition hover:border-[#059669]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#6B7280]">{item.brand}</span>
                    <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-semibold text-[#374151]">
                      {item.category}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#0D1117]">
                    {item.model}
                  </h3>
                  <div className="mt-1 text-sm font-semibold text-[#059669]">Ver preço na FIPE oficial →</div>
                </div>

              </Link>
            );
          })}
        </div>
      </section>

      {/* GUIAS DE CAUDA LONGA (SEO + GEO) + PERGUNTAS FREQUENTES */}
      {topGuides.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#0D1117]">
                Guias rápidos: leilão, sinistro, Renajud, gravame e golpes
              </h2>
              <p className="mt-2 text-base text-[#4B5563]">
                Explicações diretas e atualizadas para você entender cada alerta do laudo antes de assinar a transferência.
              </p>
            </div>
            <Link
              href="/guias"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-[#059669] hover:underline"
            >
              Ver todos os guias e IPVA nos 27 estados <ArrowRight size={16} weight="bold" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {topGuides.map((g) => (
              <Link
                key={g.slug}
                href={`/guias/${g.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-5 transition hover:border-[#059669]"
              >
                <div>
                  <span className="rounded bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#047857]">
                    {g.category}
                  </span>
                  <h3 className="mt-2 font-display text-base font-bold leading-snug text-[#0D1117] group-hover:text-[#047857]">
                    {g.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#4B5563]">
                    {g.citableAnswer}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#059669]">
                  Ler resposta completa <ArrowRight size={13} weight="bold" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {faqs.length > 0 && (
        <section className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl font-bold text-[#0D1117]">
              Dúvidas frequentes sobre consultar placa no PlacaLivre
            </h2>
            <div className="mt-4 divide-y divide-[#F3F4F6]">
              {faqs.map((faq) => (
                <div key={faq.question} className="py-4 first:pt-2 last:pb-0">
                  <h3 className="font-display text-base font-bold text-[#0D1117]">{faq.question}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
