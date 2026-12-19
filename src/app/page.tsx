import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";

import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

const HOME_FAQS = [
  {
    question: "O que consigo consultar grátis pela placa no PlacaLivre?",
    answer:
      "Digite a placa para conferir os dados básicos disponíveis, como marca, modelo e ano. Para comparar o preço, selecione a versão e o ano-modelo na pesquisa gratuita da FIPE. A consulta cadastral BIN é vendida à parte.",
  },
  {
    question: "Como saber se o carro é de leilão, sinistro ou tem Renajud pela placa?",
    answer:
      "A consulta cadastral não comprova ausência de leilão, sinistro ou restrição judicial. Confira a cobertura em Planos e procure os canais oficiais do Detran do estado do veículo.",
  },
  {
    question: "De onde vêm os dados do PlacaLivre?",
    answer:
      "O cadastro vem de fornecedores de dados veiculares. Para comparar preços, confira a versão e o ano-modelo na Tabela FIPE. Custos de reparo são estimativas e precisam de orçamento na oficina.",
  },
  {
    question: "O PlacaLivre mostra CPF, telefone ou endereço do dono do carro?",
    answer:
      "Não. A busca por placa mostra informações do veículo e preserva os dados pessoais do proprietário.",
  },
];

export default async function HomePage() {

  const baseUrl = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");

  const homeLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: "PlacaLivre — Consulta Veicular e Raio-X pela Placa",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Web",
        url: baseUrl,
        offers: [
          { "@type": "Offer", name: "Raio-X Livre", price: "0.00", priceCurrency: "BRL" },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: HOME_FAQS.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeLd) }}
      />
      <HomeClient
        featuredModels={BRAZIL_MODEL_CATALOG.map(({brand,model,category,slug})=>({brand,model,category,slug}))}
        totalCatalogCount={BRAZIL_MODEL_CATALOG.length}

        topGuides={SEO_GUIDES.slice(0, 6).map((g) => ({
          slug: g.slug,
          title: g.title,
          category: g.category,
          citableAnswer: g.citableAnswer,
        }))}
        faqs={HOME_FAQS}
      />
    </>
  );
}
