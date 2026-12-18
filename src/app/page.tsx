import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";
import { store } from "@/lib/store";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

const HOME_FAQS = [
  {
    question: "O que consigo consultar grátis pela placa no PlacaLivre?",
    answer:
      "Sem cadastrar cartão, você consulta o preço da Tabela FIPE oficial do mês por marca, modelo e ano, com o histórico real dos últimos 12 meses e o código de autenticação da FIPE. Também pode conferir o chassi (VIN), ler um anúncio e traduzir um laudo.",
  },
  {
    question: "Como saber se o carro é de leilão, sinistro ou tem Renajud pela placa?",
    answer:
      "A consulta cadastral não comprova ausência de leilão, sinistro ou restrição judicial. Confira a cobertura em Planos e procure os canais oficiais do Detran do estado do veículo.",
  },
  {
    question: "O PlacaLivre inventa ou estima algum dado?",
    answer:
      "Não. O PlacaLivre só mostra dado com fonte: o preço vem da Tabela FIPE oficial e as informações de placa vêm das bases oficiais contratadas. Quando uma base não está disponível, a consulta não é oferecida e nada é cobrado.",
  },
  {
    question: "O PlacaLivre mostra CPF, telefone ou endereço do dono do carro?",
    answer:
      "Não. A busca por placa mostra informações do veículo e preserva os dados pessoais do proprietário.",
  },
];

export default async function HomePage() {
  const settings = await store.getSettings();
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
        featuredModels={BRAZIL_MODEL_CATALOG}
        totalCatalogCount={BRAZIL_MODEL_CATALOG.length}
        plans={settings.plans}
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
