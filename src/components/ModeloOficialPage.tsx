import Link from "next/link";
import { ArrowRight, SealCheck } from "@phosphor-icons/react/dist/ssr";
import type { BrazilianVehicleProfile } from "@/data/brazil-models";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { FipeOficialConsulta } from "@/components/FipeOficialConsulta";
import { OwnerReviewForm, type ReviewDisplayItem } from "@/components/OwnerReviewForm";
import { expandModelYears } from "@/lib/seo-years";

/**
 * Página de modelo (e modelo + ano) só com dado que tem fonte:
 * preço e histórico da Tabela FIPE oficial + avaliações enviadas por donos reais.
 */
export function ModeloOficialPage({
  m,
  year,
  reviews,
}: {
  m: BrazilianVehicleProfile;
  year?: number;
  reviews: ReviewDisplayItem[];
}) {
  const nome = `${m.brand} ${m.model}${year ? ` ${year}` : ""}`;
  const anos = expandModelYears(m.yearsRange);
  const peers = BRAZIL_MODEL_CATALOG.filter((o) => o.slug !== m.slug && o.category === m.category).slice(0, 4);
  const faqs = [
    {
      question: `Qual o preço do ${nome} na Tabela FIPE?`,
      answer: `Escolha a versão e o ano no quadro acima: o preço vem direto da Tabela FIPE oficial do mês, com o código de autenticação da FIPE e o histórico real dos últimos 12 meses.`,
    },
    {
      question: `Como comparar o preço anunciado do ${nome} com a FIPE?`,
      answer: "Confira o ano-modelo no CRLV e selecione a versão e o combustível. Subtraia o valor FIPE do preço pedido. Divida a diferença pelo valor FIPE e multiplique por 100 para saber o percentual acima ou abaixo da referência.",
    },
    {
      question: `Como saber se um ${nome} usado tem leilão, sinistro ou financiamento?`,
      answer:
        "Essas informações estão em bases oficiais (Detran, B3/SNG, Renajud, seguradoras). Peça ao vendedor o documento (CRLV), confira o chassi gravado no carro e consulte a placa no Detran do seu estado antes de pagar.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({
        "@context":"https://schema.org","@type":"BreadcrumbList",
        itemListElement:[["Início","/"],[m.brand+" "+m.model,"/carro/"+m.slug],...(year?[[String(year),"/carro/"+m.slug+"/"+year]]:[])].map(([name,path],i)=>({"@type":"ListItem",position:i+1,name,item:"https://placalivre.click"+path}))
      })}}/>
      <nav className="text-xs text-[#6B7280]">
        <Link href="/" className="hover:underline">
          Início
        </Link>{" "}
        /{" "}
        <Link href={`/carro/${m.slug}`} className="hover:underline">
          {m.brand} {m.model}
        </Link>
        {year ? ` / ${year}` : ""}
      </nav>

      <header>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0D1117] sm:text-4xl">
          {nome}: preço na Tabela FIPE oficial
        </h1>
        <p className="mt-2 text-base text-[#4B5563]">
          Preço do mês e histórico de 12 meses direto da FIPE, sem estimativa. Escolha a versão e o ano.
        </p>
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46]">
          <SealCheck size={15} weight="fill" /> Fonte: Tabela FIPE oficial (veiculos.fipe.org.br)
        </p>
      </header>

      <FipeOficialConsulta
        title={`Tabela FIPE oficial — ${m.brand} ${m.model}`}
        marcaInicial={m.brand}
        modeloInicial={m.model}
        anoInicial={year}
      />

      {anos.length > 1 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#0D1117]">
            {m.brand} {m.model} por ano
          </h2>
          <div className="flex flex-wrap gap-2">
            {anos.map((y) => (
              <Link
                key={y}
                href={`/carro/${m.slug}/${y}`}
                className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                  y === year ? "border-[#0D1117] bg-[#0D1117] text-white" : "border-[#E2E6EA] bg-white text-[#0D1117] hover:border-[#059669]"
                }`}
              >
                {y}
              </Link>
            ))}
          </div>
        </section>
      )}

      <OwnerReviewForm
        modelSlug={m.slug}
        brand={m.brand}
        model={m.model}
        defaultYear={year || anos[anos.length - 1] || 2024}
        initialReviews={reviews}
      />

      <section className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-2xl font-bold text-[#0D1117]">Dúvidas frequentes sobre o {nome}</h2>
        <div className="divide-y divide-[#F3F4F6]">
          {faqs.map((f) => (
            <div key={f.question} className="py-3.5 first:pt-0 last:pb-0">
              <h3 className="font-display text-base font-bold text-[#0D1117]">{f.question}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#4B5563]">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {peers.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#0D1117]">Outros modelos na categoria {m.category}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {peers.map((p) => (
              <Link
                key={p.slug}
                href={`/carro/${p.slug}`}
                className="flex items-center justify-between rounded-xl border border-[#E2E6EA] bg-white p-4 transition hover:border-[#059669]"
              >
                <span>
                  <span className="block text-xs text-[#6B7280]">{p.brand}</span>
                  <span className="font-display text-base font-bold text-[#0D1117]">{p.model}</span>
                </span>
                <ArrowRight size={16} className="text-[#059669]" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({
              "@type": "Question",
              name: f.question,
              acceptedAnswer: { "@type": "Answer", text: f.answer },
            })),
          }),
        }}
      />
    </div>
  );
}
