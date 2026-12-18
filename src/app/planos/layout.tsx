import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Planos e Preços de Consulta Veicular (Clube R$ 49,90 · Pix Avulso R$ 54,90)",
  description:
    "Consulte leilão, sinistro, Renajud, gravame e histórico de KM mais barato que a Olho no Carro (R$ 64,90). Assinatura mensal R$ 49,90 com 2 consultas ou avulso no Pix.",
  alternates: { canonical: `${base}/planos` },
  openGraph: {
    title: "Planos e Assinaturas PlacaLivre — Mais Barato que a Olho no Carro",
    description:
      "Clube Caçador R$ 49,90/mês, Dossiê Completo avulso R$ 54,90, Checagem Jurídica R$ 24,90 e Lojista Pro B2B.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function PlanosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
