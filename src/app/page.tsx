import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";
import { store } from "@/lib/store";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

const HOME_FAQS = [
  {
    question: "O que consigo consultar grátis pela placa no PlacaLivre?",
    answer:
      "Sem cadastrar cartão, você recebe Tabela FIPE com curva de 12 meses, problemas crônicos conhecidos do modelo, cesta real de peças, consumo oficial INMETRO, recalls abertos SENATRAN, cálculo de IPVA e custo mensal nos 27 estados, Detector de Cilada em Anúncios OLX/Webmotors, Tradutor de Laudos PDF e Copiloto Presencial com câmera IA.",
  },
  {
    question: "Como saber se o carro é de leilão, sinistro ou tem Renajud pela placa?",
    answer:
      "Esses dados vêm de birôs oficiais privados (leiloeiros, seguradoras, SNG/B3 e CNJ). No PlacaLivre você destrava a Checagem Jurídica por R$ 24,90, o Clube Caçador por R$ 49,90/mês (1 Dossiê Completo + 1 Jurídica + 2 placas monitoradas) ou o Dossiê Completo avulso por R$ 54,90 no Pix — mais barato que Olho no Carro (R$ 64,90), AnyCar e Carcheck.",
  },
  {
    question: "Qual a diferença entre o PlacaLivre e a Olho no Carro?",
    answer:
      "Todos os grandes sites consultam os mesmos birôs oficiais. O PlacaLivre entrega um Raio-X grátis muito mais completo antes de cobrar, traduz jargões técnicos no Semáforo de Compra (sinalizando falsos positivos como Gravame Baixado) e cobra menos graças ao cache inteligente de 3 camadas.",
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
