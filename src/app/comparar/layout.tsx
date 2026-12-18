import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Comparador de Carros Usados e Custo Real Mensal (TCO + IPVA 27 Estados)",
  description:
    "Compare até 3 carros lado a lado com Tabela FIPE, IPVA exato do seu estado (27 UFs), consumo oficial INMETRO, seguro, cesta de peças e problemas crônicos.",
  alternates: { canonical: `${base}/comparar` },
  openGraph: {
    title: "Comparador de Carros e Calculadora TCO 27 UFs · PlacaLivre",
    description:
      "Descubra quanto cada carro realmente custa por mês no seu estado antes de comprar.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function CompararLayout({ children }: { children: React.ReactNode }) {
  return children;
}
