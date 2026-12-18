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
      "Esses dados vêm de birôs oficiais privados (leiloeiros, seguradoras, SNG/B3 e CNJ). No PlacaLivre você destrava a Checagem Jurídica por R$ 24,90, o Clube Caçador por R$ 49,90/mês (1 Dossiê Completo + 1 Jurídica + 2 placas monitoradas) ou o Dossiê Completo avulso por R$ 54,90 no Pix. Uma consulta paga só é vendida quando a base oficial dela está ligada; se não estiver, nada é cobrado.",
  },
  {
    question: "O PlacaLivre inventa ou estima algum dado?",
    answer:
      "Não. O PlacaLivre só mostra dado com fonte: o preço vem da Tabela FIPE oficial e as informações de placa vêm das bases oficiais contratadas. Quando uma base não está disponível, a consulta não é oferecida e nada é cobrado.",
  },
  {
    question: "O PlacaLivre mostra CPF, telefone ou endereço do dono do carro?",
    answer:
      "Não. Em conformidade total com a LGPD, não exibimos dados pessoais de proprietários — mostramos apenas quantidade de donos, histórico PF/PJ e alertas técnicos/documentais do veículo.",
  },
];

export default async function HomePage() {
  const settings = await store.getSettings();
  const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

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
          { "@type": "Offer", name: "Checagem Jurídica Avulsa", price: "24.90", priceCurrency: "BRL" },
          { "@type": "Offer", name: "Clube Caçador Mensal", price: "49.90", priceCurrency: "BRL" },
          { "@type": "Offer", name: "Dossiê Completo Avulso", price: "54.90", priceCurrency: "BRL" },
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
