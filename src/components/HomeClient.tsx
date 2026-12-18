"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle,
  FileMagnifyingGlass,
  FileText,
  GasPump,
  LinkSimple,
  MagnifyingGlass,
  Scales,
  ShieldCheck,
  ShieldWarning,
  WarningOctagon,
  Wrench,
} from "@phosphor-icons/react";
import { InteractiveReportPreview } from "./InteractiveReportPreview";
import { MercosulPlateInput } from "./MercosulPlateInput";
import type { BrazilianVehicleProfile } from "@/data/brazil-models";
import type { ProductPlanSpec } from "@/data/plans-pricing";
import { trackEvent } from "@/lib/client-analytics";

interface HomeClientProps {
  featuredModels: BrazilianVehicleProfile[];
  totalCatalogCount: number;
  plans: ProductPlanSpec[];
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
  plans,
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
        m.model.toLowerCase().includes(q) ||
        m.specs.engine.toLowerCase().includes(q)
      );
    })
    .slice(0, 12);

  const categories = ["Todos", "Hatch", "Sedan", "SUV", "Picape", "Elétrico/Híbrido", "Moto"];
  const subscriptionPlans = plans.filter((p) => p.billingType === "SUBSCRIPTION");
  const comboPlans = plans.filter((p) => p.group === "COMBO");
  const singlePlans = plans.filter((p) => p.group === "SINGLE");

  return (
    <div className="space-y-20 pb-20">
      {/* HERO ASSIMÉTRICO — Placa Mercosul Interativa + Veredito Semáforo */}
      <section className="border-b border-[#E2E6EA] bg-white pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="hook-red-box rounded-xl border-2 border-[#DC2626] bg-[#FEF2F2] px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="hook-red-blink font-display text-2xl font-black uppercase leading-tight tracking-tight sm:text-3xl lg:text-[34px]">
                Vai comprar carro? Pesquise a placa aqui e saiba tudo dele!
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#991B1B] sm:text-sm">
                Resultado grátis na hora (FIPE, crônicos, consumo e IPVA) + alertas de Leilão, Sinistro, Renajud e Multas antes de dar qualquer sinal.
              </p>
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
              Puxe a placa grátis e descubra a verdade em{" "}
              <span className="text-[#059669]">português claro</span>.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#4B5563] sm:text-base">
              Sem jargão de despachante e sem pagar R$ 65 no escuro. Digite a placa abaixo e receba o Semáforo de Compra em segundos.
            </p>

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
                Vistoria presencial com câmera IA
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

          {/* PAINEL LIVE DE COMPARAÇÃO: Jargão técnico vs Linguagem PlacaLivre */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-[#D1D5DB] bg-[#0D1117] p-5 text-white shadow-sm">
              <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
                <div>
                  <span className="font-mono text-xs text-[#9CA3AF]">EXEMPLO REAL · VEREDITO SEMÁFORO</span>
                  <div className="mt-0.5 font-display text-lg font-bold">
                    Jeep Renegade 2019 · <span className="font-mono text-[#FBBF24]">LEI4F88</span>
                  </div>
                </div>
                <span className="rounded-lg bg-[#D97706] px-2.5 py-1 font-mono text-xs font-bold text-white">
                  54/100
                </span>
              </div>

              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FBBF24]">
                    <ShieldWarning size={16} weight="fill" />
                    O QUE A CONCORRÊNCIA ESCREVE:
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#9CA3AF]">
                    &ldquo;RESTR. ALIEN. FIDUC. ATIVA / COMITENTE BCO / OFERTA HASTA PUBLICA&rdquo;
                  </p>
                </div>

                <div className="rounded-lg border border-[#059669]/50 bg-[#059669]/15 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#34D399]">
                    <CheckCircle size={16} weight="fill" />
                    COMO O PLACALIVRE EXPLICA PRA VOCÊ:
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-white">
                    Leilão de banco (não foi batida), mas desvaloriza <strong>15% na revenda</strong>. Ainda há financiamento ativo no BV e R$ 892 em multas.{" "}
                    <span className="text-[#34D399]">Preço justo: R$ 69.500 (FIPE R$ 82.900).</span>
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs text-[#9CA3AF]">
                  <span>+ Alerta crônico do trocador de calor 1.8 AT6</span>
                  <Link
                    href="/placa/LEI4F88"
                    className="inline-flex items-center gap-1 font-semibold text-[#34D399] hover:underline"
                  >
                    Abrir exemplo <ArrowRight size={14} weight="bold" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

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
                Copiloto Presencial com Câmera IA
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Checklist específico para os defeitos crônicos daquele modelo + análise de fotos de painel, pneus e pintura + Carta de Negociação pronta para WhatsApp.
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
                Comparador + Custo Real Mensal (27 UFs)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Compare até 3 carros lado a lado com IPVA exato do seu estado (incluindo isenção por idade), seguro, consumo INMETRO e cesta real de peças.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#059669] group-hover:gap-2.5 transition-all">
              Calcular TCO e comparar <ArrowRight size={16} weight="bold" />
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
                Dossiê Oficial Completo (Leilão + Sinistro + Multas)
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#D1D5DB]">
                Quando achar o carro certo, puxe Leilão, Sinistro, Renajud, Gravame, Roubo/Furto e Histórico de KM por até R$ 15 a menos que a Olho no Carro.
              </p>
            </div>
            <Link
              href="/planos"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#047857]"
            >
              Ver assinaturas e Pix <ArrowRight size={16} weight="bold" />
            </Link>
          </div>
        </div>
      </section>

      {/* MODELO INTERATIVO DE CONSULTA COMPLETA (5 BLOCOS + BUSCA INTERNA) */}
      <InteractiveReportPreview />

      {/* COMBOS SEM ASSINATURA (NUNCA EXPIRAM) + OUTRAS CONSULTAS ESPECÍFICAS */}
      {comboPlans.length > 0 && (
        <section className="mx-auto max-w-7xl space-y-12 px-4 sm:px-6">
          <div>
            <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="inline-block rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-bold text-[#047857]">
                  PAGAMENTO ÚNICO · SEM ASSINATURA · CRÉDITOS NUNCA EXPIRAM
                </span>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0D1117]">
                  Comparando carros para comprar? Combos completos abaixo da Olho no Carro
                </h2>
              </div>
              <Link
                href="/planos"
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-[#059669] hover:underline"
              >
                Ver todos os pacotes e assinaturas <ArrowRight size={16} weight="bold" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {[
                comboPlans.find((c) => c.code === "COMBO_2"),
                comboPlans.find((c) => c.code === "COMBO_3"),
                comboPlans.find((c) => c.code === "COMPLETE_1"),
              ]
                .filter((p): p is ProductPlanSpec => Boolean(p))
                .map((plan) => {
                  const perQuery =
                    plan.includedCompleteQueries > 1
                      ? plan.priceBrl / plan.includedCompleteQueries
                      : plan.priceBrl;
                  return (
                    <div
                      key={plan.code}
                      className={`flex flex-col justify-between rounded-xl border p-6 ${
                        plan.highlighted
                          ? "border-2 border-[#059669] bg-white shadow-sm"
                          : "border-[#E2E6EA] bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xl font-bold text-[#0D1117]">
                            {plan.name}
                          </span>
                          {plan.badge && (
                            <span
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                                plan.highlighted
                                  ? "bg-[#ECFDF5] text-[#047857]"
                                  : "bg-[#F3F4F6] text-[#374151]"
                              }`}
                            >
                              {plan.badge.split("·")[0].trim()}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs text-[#4B5563]">{plan.tagline}</p>
                        <div className="mt-4 flex items-baseline gap-1.5">
                          <span className="font-mono text-3xl font-extrabold text-[#059669]">
                            R$ {perQuery.toFixed(2).replace(".", ",")}
                          </span>
                          <span className="text-xs text-[#6B7280]">/consulta</span>
                        </div>
                        {plan.includedCompleteQueries > 1 && (
                          <div className="mt-0.5 font-mono text-xs font-bold text-[#0D1117]">
                            Pacote: R$ {plan.priceBrl.toFixed(2).replace(".", ",")} (sem assinatura)
                          </div>
                        )}
                        <div className="mt-1 text-xs font-medium text-[#047857]">
                          {plan.competitorLabel}
                        </div>
                      </div>

                      <Link
                        href={`/planos?destaque=${plan.code}`}
                        className={`mt-5 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                          plan.highlighted
                            ? "bg-[#059669] text-white hover:bg-[#047857]"
                            : "border-2 border-[#0D1117] bg-white text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
                        }`}
                      >
                        Comprar {plan.includedCompleteQueries} consulta
                        {plan.includedCompleteQueries > 1 ? "s" : ""}{" "}
                        <ArrowRight size={15} weight="bold" />
                      </Link>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Consultas específicas baratinhas + Débitos e CRLV Digital Grátis */}
          <div>
            <h3 className="mb-4 font-display text-2xl font-bold text-[#0D1117]">
              Outras consultas específicas (e CRLV Digital grátis)
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {singlePlans.map((plan) => (
                <Link
                  key={plan.code}
                  href={`/planos?destaque=${plan.code}`}
                  className="flex flex-col justify-between rounded-xl border border-[#E2E6EA] bg-white p-4 transition hover:border-[#059669]"
                >
                  <div>
                    <div className="font-display text-sm font-bold text-[#0D1117]">{plan.name}</div>
                    <div className="mt-2 font-mono text-2xl font-extrabold text-[#059669]">
                      R$ {plan.priceBrl.toFixed(2).replace(".", ",")}
                    </div>
                    <div className="mt-1 text-[11px] font-medium text-[#6B7280]">
                      {plan.competitorLabel}
                    </div>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0D1117]">
                    Consultar <ArrowRight size={13} weight="bold" />
                  </span>
                </Link>
              ))}

              <Link
                href="/crlv-debitos"
                className="flex flex-col justify-between rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-4 transition hover:bg-[#D1FAE5]"
              >
                <div>
                  <span className="rounded bg-[#059669] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    GRÁTIS · 27 UFs
                  </span>
                  <div className="mt-2 font-display text-sm font-bold text-[#064E3B]">
                    Débitos & Emissão do CRLV Digital
                  </div>
                  <p className="mt-1 text-[11px] text-[#065F46]">
                    Detran, SEFAZ, SNE (-40% multas) e PDF do CRLV-e grátis.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                  Consultar grátis <ArrowRight size={13} weight="bold" />
                </span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* BASE ROBUSTA DIA 1: EXPLORE OS MODELOS MAIS PROCURADOS DO BRASIL */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0D1117]">
              Base robusta pronta hoje: {totalCatalogCount}+ carros e motos mais buscados do Brasil
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              Problemas crônicos reais, cesta de peças, consumo oficial INMETRO, recalls e liquidez — tudo aberto e gratuito.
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
            const highRiskCount = item.chronicIssues.filter((c) => c.severity === "ALTO").length;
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
                  <div className="mt-1 font-mono text-sm font-bold text-[#059669]">
                    FIPE média R$ {item.avgFipeBrl.toLocaleString("pt-BR")}
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4B5563]">
                    {item.summaryVerdict}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#F3F4F6] pt-3 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-[#374151]">
                    <GasPump size={13} className="text-[#059669]" />
                    {item.inmetro.electricRangeKm
                      ? `${item.inmetro.electricRangeKm} km`
                      : `${item.inmetro.cityGasKmL} km/l`}
                  </span>
                  <span
                    className={`font-semibold ${
                      highRiskCount > 0 ? "text-[#B45309]" : "text-[#047857]"
                    }`}
                  >
                    {highRiskCount > 0 ? `${highRiskCount} ponto(s) crítico(s)` : "Mecânica confiável"}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ASSINATURAS QUE SUPERAM A OLHO NO CARRO */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0D1117]">
              Mais barato que uma consulta avulsa da concorrência — com benefícios o mês inteiro
            </h2>
            <p className="mt-2 text-base text-[#4B5563]">
              A Olho no Carro cobra R$ 64,90 por uma única consulta. No Clube Caçador você paga R$ 49,90/mês e leva dossiê completo + checagem jurídica + monitoramento da garagem.
            </p>
          </div>
          <Link
            href="/planos"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-bold text-[#059669] hover:underline"
          >
            Ver tabela completa e avulsos <ArrowRight size={16} weight="bold" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {subscriptionPlans.map((plan) => (
            <div
              key={plan.code}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                plan.highlighted
                  ? "border-2 border-[#059669] bg-white shadow-sm"
                  : "border-[#E2E6EA] bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl font-bold text-[#0D1117]">{plan.name}</span>
                  {plan.badge && (
                    <span
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        plan.highlighted
                          ? "bg-[#ECFDF5] text-[#047857]"
                          : "bg-[#F3F4F6] text-[#374151]"
                      }`}
                    >
                      {plan.badge.split("·")[0].trim()}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-[#4B5563]">{plan.tagline}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-extrabold text-[#0D1117]">
                    R$ {plan.priceBrl.toFixed(2).replace(".", ",")}
                  </span>
                  <span className="text-sm text-[#6B7280]">
                    /{plan.interval === "year" ? "ano" : "mês"}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-[#047857]">
                  {plan.competitorLabel}
                </div>

                <ul className="mt-5 space-y-2.5 text-sm text-[#374151]">
                  {plan.features.slice(0, 5).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle size={17} weight="fill" className="mt-0.5 shrink-0 text-[#059669]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={`/planos?destaque=${plan.code}`}
                className={`mt-6 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold transition ${
                  plan.highlighted
                    ? "bg-[#059669] text-white hover:bg-[#047857]"
                    : "border border-[#0D1117] bg-white text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
                }`}
              >
                Assinar {plan.name} <ArrowRight size={16} weight="bold" />
              </Link>
            </div>
          ))}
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
