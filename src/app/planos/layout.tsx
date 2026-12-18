import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Quanto custa consultar a placa de um carro?",
  description: "Confira o que a consulta gratuita inclui, o preço da consulta cadastral BIN e quais serviços já estão disponíveis.",
  alternates: { canonical: `${base}/planos` },
  openGraph: {
    title: "Planos e Assinaturas PlacaLivre",
    description: "Confira a cobertura e os preços das consultas disponíveis.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function PlanosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
