import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowSquareOut, MapPin, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { QuickPlateCta } from "@/components/QuickPlateCta";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return BRAZIL_IPVA_RULES.map((st) => ({ uf: st.uf.toLowerCase() }));
}

function findState(ufParam: string) {
  const upper = ufParam.trim().toUpperCase();
  return BRAZIL_IPVA_RULES.find((s) => s.uf === upper);
}

export async function generateMetadata(context: {
  params: Promise<{ uf: string }>;
}): Promise<Metadata> {
  const { uf } = await context.params;
  const st = findState(uf);
  if (!st) return { title: "Estado não encontrado" };

  return {
    title: `IPVA ${st.name} (${st.uf}) 2026: Alíquota ${st.carRatePct}%, Isenção e Consulta Detran`,
    description: `Consulte a tabela oficial de IPVA em ${st.name} (${st.uf}): ${st.carRatePct}% carros, ${st.motoRatePct}% motos, ${st.evRatePct}% elétricos, isenção após ${st.exemptionAgeYears} anos e link oficial do Detran ${st.uf}.`,
    keywords: [
      `ipva ${st.name.toLowerCase()} 2026`,
      `aliquota ipva ${st.uf.toLowerCase()}`,
      `isencao ipva ${st.uf.toLowerCase()}`,
      `consultar placa detran ${st.uf.toLowerCase()}`,
    ],
    alternates: { canonical: `${baseUrl}/ipva/${st.uf.toLowerCase()}` },
    openGraph: {
      title: `IPVA ${st.name} (${st.uf}) 2026: Alíquota ${st.carRatePct}% e Isenção`,
      description: `Tabela completa de IPVA em ${st.name}: carros ${st.carRatePct}%, motos ${st.motoRatePct}%, elétricos ${st.evRatePct}% e isenção após ${st.exemptionAgeYears} anos.`,
      type: "article",
      locale: "pt_BR",
    },
  };
}

export default async function IpvaEstadoPage(context: {
  params: Promise<{ uf: string }>;
}) {
  const { uf } = await context.params;
  const st = findState(uf);
  if (!st) notFound();

  const currentYear = 2026;
  const exemptYear = currentYear - st.exemptionAgeYears;
  const simulations = [40000, 65000, 90000, 130000, 180000];

  const faqs = [
    {
      question: `Qual é a alíquota do IPVA em ${st.name} (${st.uf}) em ${currentYear}?`,
      answer: `Em ${st.name} (${st.uf}), a alíquota padrão de IPVA é de ${st.carRatePct}% sobre o valor venal (FIPE) para carros de passeio, ${st.motoRatePct}% para motocicletas e ${st.evRatePct}% para veículos elétricos.`,
    },
    {
      question: `Com quantos anos o carro fica isento de IPVA em ${st.name} (${st.uf})?`,
      answer: `Em ${st.name}, veículos com ${st.exemptionAgeYears} anos ou mais de fabricação (fabricados até ${exemptYear}) ficam isentos do IPVA. ${st.exemptionNote}`,
    },
    {
      question: `Carro elétrico paga IPVA em ${st.name} (${st.uf})?`,
      answer:
        st.evRatePct === 0
          ? `Não — ${st.name} oferece isenção (alíquota 0%) para veículos 100% elétricos elegíveis conforme legislação estadual vigente.`
          : `Sim — em ${st.name} a alíquota aplicada para veículos elétricos é de ${st.evRatePct}% sobre a tabela venal.`,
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
      { "@type": "ListItem", position: 2, name: "Guias & IPVA", item: `${baseUrl}/guias` },
      { "@type": "ListItem", position: 3, name: `IPVA ${st.name} (${st.uf})`, item: `${baseUrl}/ipva/${st.uf.toLowerCase()}` },
    ],
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#6B7280]">
        <Link href="/" className="hover:text-[#0D1117]">Início</Link>
        <span>/</span>
        <Link href="/guias" className="hover:text-[#0D1117]">IPVA por Estado</Link>
        <span>/</span>
        <span className="font-semibold text-[#0D1117]">{st.name} ({st.uf})</span>
      </nav>

      <header className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#047857]">
          <MapPin size={15} weight="bold" />
          TABELA ESTADUAL ATUALIZADA · {st.uf}
        </div>
        <h1 className="font-display text-3xl font-extrabold text-[#0D1117] sm:text-4xl">
          IPVA {st.name} ({st.uf}) {currentYear}: alíquotas, isenção e consulta Detran
        </h1>

        <div className="rounded-xl border-2 border-[#059669] bg-[#ECFDF5] p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-[#047857]">
            <ShieldCheck size={16} weight="fill" />
            RESUMO DIRETO ({st.uf})
          </div>
          <p className="mt-1.5 text-sm leading-relaxed font-medium text-[#064E3B]">
            Em <strong>{st.name} ({st.uf})</strong>, o IPVA é de <strong>{st.carRatePct}%</strong> para carros de passeio, <strong>{st.motoRatePct}%</strong> para motos e <strong>{st.evRatePct}%</strong> para elétricos. Veículos com <strong>{st.exemptionAgeYears} anos ou mais</strong> (fabricados até {exemptYear}) têm isenção. {st.exemptionNote}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-[#F6F7F8] p-3.5">
            <div className="text-xs text-[#6B7280]">Carro de Passeio</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">{st.carRatePct}%</div>
          </div>
          <div className="rounded-lg bg-[#F6F7F8] p-3.5">
            <div className="text-xs text-[#6B7280]">Motocicleta</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">{st.motoRatePct}%</div>
          </div>
          <div className="rounded-lg bg-[#F6F7F8] p-3.5">
            <div className="text-xs text-[#6B7280]">Veículo Elétrico</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#059669]">
              {st.evRatePct === 0 ? "ISENTO (0%)" : `${st.evRatePct}%`}
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F7F8] p-3.5">
            <div className="text-xs text-[#6B7280]">Isenção por Idade</div>
            <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
              {st.exemptionAgeYears} anos
            </div>
            <div className="text-[11px] text-[#6B7280]">até ano {exemptYear}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <a
            href={st.detranUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-bold text-[#0D1117] hover:border-[#059669]"
          >
            Portal Oficial Detran {st.uf} <ArrowSquareOut size={14} weight="bold" />
          </a>
          <a
            href={st.sefazIpvaUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-4 py-2 text-xs font-bold text-[#0D1117] hover:border-[#059669]"
          >
            SEFAZ IPVA {st.uf} <ArrowSquareOut size={14} weight="bold" />
          </a>
        </div>
      </header>

      <QuickPlateCta
        heading={`Calcule o IPVA exato em ${st.name} puxando a placa grátis`}
        subtitle={`Ao digitar a placa, calculamos FIPE + IPVA ${st.uf} (${st.carRatePct}%) + custo mensal real de combustível, seguro e manutenção.`}
        contextLabel={`IPVA ${st.uf}`}
        defaultUf={st.uf}
      />

      {/* Tabela de Simulação Rápida */}
      <section className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-xl font-bold text-[#0D1117]">
          Simulação de IPVA em {st.name} por valor da Tabela FIPE
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6EA] bg-[#F6F7F8]">
                <th className="px-3 py-2.5 font-bold text-[#0D1117]">Valor FIPE do Carro</th>
                <th className="px-3 py-2.5 font-bold text-[#0D1117]">IPVA Anual ({st.carRatePct}%)</th>
                <th className="px-3 py-2.5 font-bold text-[#0D1117]">Custo por Mês (÷12)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {simulations.map((val) => {
                const annual = Math.round((val * st.carRatePct) / 100);
                const monthly = Math.round(annual / 12);
                return (
                  <tr key={val}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0D1117]">
                      R$ {val.toLocaleString("pt-BR")}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-[#059669]">
                      R$ {annual.toLocaleString("pt-BR")}/ano
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[#4B5563]">
                      R$ {monthly.toLocaleString("pt-BR")}/mês
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">Perguntas frequentes sobre IPVA {st.uf}</h2>
        <div className="divide-y divide-[#F3F4F6]">
          {faqs.map((f) => (
            <div key={f.question} className="py-3.5 first:pt-0 last:pb-0">
              <h3 className="font-display text-base font-bold text-[#0D1117]">{f.question}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Navegação entre os 27 estados */}
      <section className="space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-lg font-bold text-[#0D1117]">Ver IPVA em outros estados do Brasil</h2>
        <div className="flex flex-wrap gap-2">
          {BRAZIL_IPVA_RULES.map((other) => (
            <Link
              key={other.uf}
              href={`/ipva/${other.uf.toLowerCase()}`}
              className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
                other.uf === st.uf
                  ? "bg-[#0D1117] text-white"
                  : "border border-[#E2E6EA] text-[#374151] hover:border-[#059669]"
              }`}
            >
              {other.uf} ({other.carRatePct}%)
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
