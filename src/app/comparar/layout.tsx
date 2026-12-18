import type { Metadata } from "next";

const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");

export const metadata: Metadata = {
  title: "Como comparar carros usados pela Tabela FIPE",
  description:
    "Escolha o modelo, o ano e a versão para comparar o preço de referência de carros usados.",
  alternates: { canonical: `${base}/comparar` },
  openGraph: {
    title: "Comparar carros pela FIPE · PlacaLivre",
    description:
      "Compare os preços de referência antes de negociar.",
    type: "website",
    locale: "pt_BR",
  },
};

export default function CompararLayout({ children }: { children: React.ReactNode }) {
  return children;
}
