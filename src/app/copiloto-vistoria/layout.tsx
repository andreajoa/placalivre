import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Copiloto de Vistoria Presencial de Carro Usado com Câmera IA Grátis",
  description:
    "Checklist presencial sob medida para os defeitos crônicos do carro, análise de fotos de painel, pneus e pintura por IA e Carta de Negociação pronta para WhatsApp.",
  alternates: { canonical: `${base}/copiloto-vistoria` },
  openGraph: {
    title: "Copiloto de Vistoria Presencial IA Grátis · PlacaLivre",
    description:
      "Leve no celular na hora de ver o carro usado e gere sua proposta de desconto pronta.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function CopilotoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
